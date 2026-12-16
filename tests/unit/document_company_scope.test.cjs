// Executar: node --test tests/unit/document_company_scope.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../../app/Controllers/Http/DocumentsController.ts'), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText

function setup({ company = 1, typebook = 10, id = 1, payload = {}, authenticated = true } = {}) {
  const rows = [
    { id: 1, companies_id: 1, typebooks_id: 10, obs: 'Documento permitido' },
    { id: 2, companies_id: 2, typebooks_id: 10, obs: 'Outra empresa' },
    { id: 3, companies_id: 1, typebooks_id: 11, obs: 'Outro tipo de livro' },
  ]
  const audit = []
  const links = []
  let saves = 0
  let queries = 0
  const Document = {
    fillable: ['id', 'companies_id', 'typebooks_id', 'obs', 'order_certificate_id'],
    query() {
      queries++
      const filters = []
      const matches = () => rows.filter((row) => filters.every(([key, value]) => String(row[key]) === String(value)))
      return {
        where(key, value) { filters.push([key, value]); return this },
        andWhere(key, value) { return this.where(key, value) },
        then(resolve, reject) { return Promise.resolve(matches()).then(resolve, reject) },
        async first() {
          const row = matches()[0]
          if (!row) return null
          return {
            ...row,
            serialize: () => ({ ...row }),
            fill(body) {
              return { async save() { saves++; Object.assign(row, body) } }
            },
          }
        },
      }
    },
  }
  const loaded = { exports: {} }
  new Function('require', 'module', 'exports', compiled)((name) => {
    if (name === 'App/Models/Document') return Document
    if (name === 'App/Services/Audit/AuditLogger') return { updated: async (_ctx, entry) => audit.push(entry) }
    if (name === 'App/Exceptions/BadRequestException') return Error
    if (name.startsWith('App/') || name.startsWith('@ioc:') || name.includes('fileRename')) return {}
    throw new Error(`Dependência não simulada: ${name}`)
  }, loaded, loaded.exports)
  const controller = new loaded.exports.default()
  controller.validateOrderCertificateLink = async (...args) => links.push(args)
  const result = {}
  const ctx = {
    auth: { use: () => ({ authenticate: async () => {
      if (!authenticated) throw new Error('Não autenticado')
      return { id: 7, companies_id: company, name: 'Operador' }
    } }) },
    params: { id: String(id), typebooks_id: String(typebook) },
    request: { only: (fields) => Object.fromEntries(Object.entries(payload).filter(([key]) => fields.includes(key))) },
    response: {
      status(status) { result.status = status; return this },
      send(body) { result.body = body; return result },
      notFound(body) { return this.status(404).send(body) },
    },
  }
  return { controller, ctx, rows, audit, links, result, saves: () => saves, queries: () => queries }
}

test('listagem retorna somente documentos da empresa e do tipo de livro da rota', async () => {
  const s = setup()
  await s.controller.index(s.ctx)
  assert.equal(s.result.status, 200)
  assert.deepEqual(s.result.body.map((row) => row.id), [1])
  const other = setup({ company: 2 })
  await other.controller.index(other.ctx)
  assert.deepEqual(other.result.body.map((row) => row.id), [2])
})

test('edição autorizada preserva identidade, empresa, tipo de livro e auditoria', async () => {
  const s = setup({ payload: { id: 2, companies_id: 2, typebooks_id: 11, obs: 'Alterado', order_certificate_id: 8 } })
  await s.controller.update(s.ctx)
  assert.equal(s.result.status, 201)
  assert.equal(s.rows[0].id, '1')
  assert.equal(s.rows[0].companies_id, 1)
  assert.equal(s.rows[0].typebooks_id, 10)
  assert.equal(s.rows[0].obs, 'Alterado')
  assert.equal(s.rows[1].obs, 'Outra empresa')
  assert.equal(s.saves(), 1)
  assert.deepEqual(s.links, [[8, 1, 1]])
  assert.equal(s.audit.length, 1)
  assert.equal(s.audit[0].beforeData.obs, 'Documento permitido')
})

test('IDs de outra empresa, outro tipo de livro e inexistentes retornam 404 sem gravação', async () => {
  for (const options of [{ id: 2 }, { id: 3 }, { id: 999 }, { id: 1, typebook: 11 }]) {
    const s = setup({ ...options, payload: { obs: 'Alteração indevida' } })
    const before = JSON.stringify(s.rows)
    await s.controller.update(s.ctx)
    assert.equal(s.result.status, 404)
    assert.equal(JSON.stringify(s.rows), before)
    assert.equal(s.saves(), 0)
    assert.equal(s.links.length, 0)
    assert.equal(s.audit.length, 0)
  }
})

test('sem autenticação não consulta nem altera documentos', async () => {
  for (const action of ['index', 'update']) {
    const s = setup({ authenticated: false })
    await assert.rejects(s.controller[action](s.ctx), /Não autenticado/)
    assert.equal(s.queries(), 0)
    assert.equal(s.saves(), 0)
  }
})
