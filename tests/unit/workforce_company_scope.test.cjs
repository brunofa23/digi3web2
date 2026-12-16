const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const path = require('node:path')
function load(file, dependencies) {
  const compiled = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../../', file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText
  const module = { exports: {} }
  new Function('require', 'module', 'exports', compiled)(name => { if (!(name in dependencies)) throw new Error(name); return dependencies[name] }, module, module.exports)
  return new module.exports.default()
}
function setup(resource = 'employees', permission = true) {
  const rows = {}; const models = {}; const audit = []
  for (const name of ['Employee', 'JobRole', 'Department', 'User', 'LgpdParameter', 'LgpdParticipant', 'LgpdParticipantActivity', 'LgpdActivity', 'LgpdDpo', 'LgpdSetting']) {
    rows[name] = [{ id: 1, company_id: 1, active: true }, { id: 2, company_id: 2, active: true }, { id: 3, company_id: 1, active: false }]
    models[name] = { table: name, query() {
      const filters = []; const matches = () => rows[name].filter(row => filters.every(fn => fn(row)))
      const wrap = row => row && { ...row, $attributes: row, merge(data) { Object.assign(row, data) }, async save() {} }
      return {
        where(key, value) { filters.push(row => row[key] === value); return this },
        whereNot(key, value) { filters.push(row => row[key] !== value); return this },
        orderBy() { return this }, async first() { return wrap(matches()[0]) },
        async firstOrFail() { if (!matches()[0]) throw new Error('404'); return wrap(matches()[0]) },
        then(resolve, reject) { return Promise.resolve(matches()).then(resolve, reject) },
      }
    }, async create(data) { const row = { id: rows[name].length + 1, ...data }; rows[name].push(row); return row } }
  }
  const scalar = () => ({}); scalar.nullableAndOptional = scalar; scalar.optional = scalar
  const dependencies = {
    ...Object.fromEntries(Object.entries(models).map(([name, model]) => [`App/Models/${name}`, model])),
    '@ioc:Adonis/Core/Validator': { schema: { create: value => value, string: scalar, boolean: scalar }, rules: { maxLength: scalar, unique: scalar, email: scalar } },
    'App/Exceptions/BadRequestException': Error, 'App/Services/util': { verifyPermission: () => permission },
    'App/Services/Audit/AuditLogger': { record: async (_ctx, entry) => audit.push(entry) }, 'App/Models/Company': {},
  }
  const state = { company: 1, payload: {} }
  const ctx = { auth: { use: () => ({ authenticate: async () => ({ id: 9, companies_id: state.company }) }) }, params: { resource, id: 1 },
    request: { validate: async ({ schema }) => Object.fromEntries(Object.entries(state.payload).filter(([key]) => key in schema)) },
    response: { ok: data => data, created: data => data } }
  return { ctx, state, rows, audit, controller: load('app/Controllers/Http/WorkforceController.ts', dependencies), lgpd: load('app/Controllers/Http/LgpdController.ts', dependencies) }
}
for (const resource of ['employees', 'job-roles', 'departments']) {
  test(`${resource}: isolamento de listagem, edição e criação`, async () => {
    const s = setup(resource)
    assert.deepEqual((await s.controller.index(s.ctx)).map(row => row.id), [1, 3])
    s.ctx.params.id = 2
    await assert.rejects(() => s.controller.update(s.ctx), /404/)
    s.state.payload = { name: 'Novo', company_id: 2, id: 999 }
    const created = await s.controller.store(s.ctx)
    assert.equal(created.company_id, 1); assert.notEqual(created.id, 999)
    assert.equal(s.audit[0].companiesId, 1)
    s.state.company = 2
    assert.deepEqual((await s.controller.index(s.ctx)).map(row => row.id), [2])
  })
}
test('CPF normalizado e único por empresa; atualização própria permitida; CPF inválido rejeitado', async () => {
  const s = setup(); s.state.payload = { name: 'Pessoa', cpf: '529.982.247-25' }
  assert.equal((await s.controller.store(s.ctx)).cpf, '52998224725')
  await assert.rejects(() => s.controller.store(s.ctx), /CPF já cadastrado/)
  s.ctx.params.id = 4
  await s.controller.update(s.ctx)
  s.state.payload.cpf = '11111111111'
  await assert.rejects(() => s.controller.store(s.ctx), /CPF inválido/)
  s.state.payload.cpf = '529.982.247-25'; s.state.company = 2
  assert.equal((await s.controller.store(s.ctx)).company_id, 2)
})
test('permissão obrigatória e rejeição de recursos desconhecidos', async () => {
  const denied = setup('employees', false)
  await assert.rejects(() => denied.controller.index(denied.ctx), /Sem permissão/)
  for (const resource of ['unknown', 'constructor', '__proto__']) {
    const s = setup(resource); await assert.rejects(() => s.controller.store(s.ctx), /Cadastro inválido/)
  }
})
for (const field of ['employee_id', 'job_role_id', 'department_id']) {
  test(`operador: ${field} exige mesma empresa e cadastro ativo; preserva vínculo histórico inativado`, async () => {
    const s = setup()
    await s.lgpd.checkLinks('participants', { [field]: 1 }, 1)
    await assert.rejects(() => s.lgpd.checkLinks('participants', { [field]: 2 }, 1), /empresa/)
    await assert.rejects(() => s.lgpd.checkLinks('participants', { [field]: 3 }, 1), /inativo/)
    await s.lgpd.checkLinks('participants', { [field]: 3 }, 1, { [field]: 3 })
  })
}
