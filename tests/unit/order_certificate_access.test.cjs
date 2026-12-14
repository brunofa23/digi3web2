// Executar: node --test tests/unit/order_certificate_access.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { DateTime } = require('luxon')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../../app/Middleware/OrderCertificateAccess.ts'), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText

async function check({ access = DateTime.now().plus({ hours: 1 }), cookie = 'device-cookie',
  companyId = 1, deviceCompanyId = 1, deviceCookie = 'device-cookie',
  expiry = DateTime.now().plus({ hours: 1 }), authenticationError = false } = {}) {
  let continued = false
  let forbidden = false
  let queried = false
  let rejectionCode
  const loaded = { exports: {} }
  new Function('require', 'module', 'exports', compiled)((name) => {
    if (name === 'luxon') return { DateTime }
    if (name === 'crypto') return crypto
    if (name === 'App/Models/Tokentoimage') return {
      query() {
        queried = true
        const filters = {}
        return {
          where(key, value) { filters[key] = value; return this },
          andWhere(key, value) { filters[key] = value; return this },
          async first() {
            return filters.companies_id === deviceCompanyId
              && filters.token === crypto.createHash('sha256').update(deviceCookie).digest('hex')
              ? { expires_at: expiry } : null
          },
        }
      },
    }
    throw new Error(`Dependência não simulada: ${name}`)
  }, loaded, loaded.exports)
  await new loaded.exports.default().handle({
    auth: { use: () => ({ authenticate: async () => {
      if (authenticationError) throw new Error('Não autenticado')
      return { companies_id: companyId, access_image: access }
    } }) },
    request: { plainCookie: () => cookie },
    response: { forbidden(body) { forbidden = true; rejectionCode = body.code } },
  }, async () => { continued = true })
  return { continued, forbidden, queried, rejectionCode }
}

test('permite usuário liberado com cookie válido da mesma empresa', async () => {
  for (const access of [DateTime.now().plus({ hours: 1 }), DateTime.now().plus({ hours: 1 }).toSQL(), DateTime.now().plus({ hours: 1 }).toISO(), new Date(Date.now() + 3600000)]) {
    assert.deepEqual(await check({ access }), { continued: true, forbidden: false, queried: true, rejectionCode: undefined })
  }
})

test('bloqueia liberação ausente, inválida ou expirada antes de consultar dispositivo', async () => {
  for (const access of [null, '', 'invalid', DateTime.now().minus({ hours: 1 })]) {
    assert.deepEqual(await check({ access }), { continued: false, forbidden: true, queried: false, rejectionCode: 'order_certificate_access_expired' })
  }
})

test('bloqueia cookie ausente, desconhecido ou pertencente a outra empresa', async () => {
  for (const options of [{ cookie: null }, { cookie: 'unknown' }, { deviceCompanyId: 2 }]) {
    const result = await check(options)
    assert.equal(result.continued, false)
    assert.equal(result.forbidden, true)
    assert.equal(result.rejectionCode, 'order_certificate_device_required')
  }
})

test('bloqueia dispositivo expirado ou sem validade', async () => {
  for (const expiry of [null, DateTime.now().minus({ hours: 1 })]) {
    assert.equal((await check({ expiry })).continued, false)
  }
})

test('não permite continuar sem autenticação', async () => {
  await assert.rejects(check({ authenticationError: true }), /Não autenticado/)
})
