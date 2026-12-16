const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

const source = fs.readFileSync(`${__dirname}/../../app/Controllers/Http/UsersController.ts`, 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText
const rows = []
const model = {
  query() {
    const filters = []
    return {
      where(key, value) { filters.push([key, value]); return this },
      async first() { return rows.find(row => filters.every(([key, value]) => row[key] === value)) },
    }
  },
  async firstOrCreate(row) {
    if (!rows.some(existing => Object.keys(row).every(key => existing[key] === row[key]))) rows.push(row)
  },
}
const moduleMock = { exports: {} }
new Function('require', 'module', 'exports', compiled)(name => {
  if (name === 'App/Models/AnnouncementDismissal') return model
  return {}
}, moduleMock, moduleMock.exports)
const controller = new moduleMock.exports.default()
function context(id, companies_id, key = 'nfse_announcement_v1') {
  return {
    auth: { use: () => ({ authenticate: async () => ({ id, companies_id }) }) },
    params: { announcementKey: key },
    request: { body: () => ({ user_id: 99, companies_id: 99 }) },
    response: { badRequest: body => ({ status: 400, ...body }) },
  }
}

test('isola usuário, empresa e anúncio e aceita confirmação repetida', async () => {
  assert.deepEqual(await controller.announcementStatus(context(1, 10)), { dismissed: false })
  await controller.dismissAnnouncement(context(1, 10))
  await controller.dismissAnnouncement(context(1, 10))
  assert.equal(rows.length, 1)
  assert.deepEqual(rows[0], { user_id: 1, companies_id: 10, announcement_key: 'nfse_announcement_v1' })
  assert.deepEqual(await controller.announcementStatus(context(1, 10)), { dismissed: true })
  for (const ctx of [context(2, 10), context(1, 20), context(1, 10, 'new_announcement_v1')]) {
    assert.deepEqual(await controller.announcementStatus(ctx), { dismissed: false })
  }
})

test('rejeita chave inválida e exige autenticação', async () => {
  for (const method of ['announcementStatus', 'dismissAnnouncement']) {
    assert.equal((await controller[method](context(1, 10, 'invalid/key'))).status, 400)
    const ctx = context(1, 10)
    ctx.auth.use = () => ({ authenticate: async () => { throw new Error('Unauthorized') } })
    await assert.rejects(() => controller[method](ctx), /Unauthorized/)
  }
})

test('ignora somente erro de duplicidade em confirmações concorrentes', async () => {
  const original = model.firstOrCreate
  try {
    model.firstOrCreate = async () => { throw Object.assign(new Error('Duplicate'), { code: 'ER_DUP_ENTRY' }) }
    assert.deepEqual(await controller.dismissAnnouncement(context(1, 10)), { dismissed: true })
    model.firstOrCreate = async () => { throw new Error('Database unavailable') }
    await assert.rejects(() => controller.dismissAnnouncement(context(1, 10)), /Database unavailable/)
  } finally {
    model.firstOrCreate = original
  }
})
