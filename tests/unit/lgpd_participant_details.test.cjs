// Executar: node tests/unit/lgpd_participant_details.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
function load(file, deps) {
  const compiled = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../../', file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText
  const module = { exports: {} }
  new Function('require', 'module', 'exports', compiled)(name => deps[name] || {}, module, module.exports)
  return module.exports.default
}
function setup() {
  const queries = []
  const data = {
    LgpdParticipantActivity: [{ id: 10, company_id: 1, participant: { company_id: 1, job_role_id: 20, department_id: 30 } }, { id: 11, company_id: 2, participant: { company_id: 2, job_role_id: 21, department_id: 31 } }, { id: 12, company_id: 1, participant: { company_id: 1, job_role_id: null, department_id: null } }],
    JobRole: [{ id: 20, company_id: 1, name: 'Gerente' }, { id: 21, company_id: 2, name: 'Outro cargo' }],
    Department: [{ id: 30, company_id: 1, name: 'Administrativo' }, { id: 31, company_id: 2, name: 'Outro setor' }],
  }
  const deps = Object.fromEntries(Object.entries(data).map(([name, records]) => [`App/Models/${name}`, { query() {
    queries.push(name)
    const filters = []
    return {
      where(key, value) { filters.push(item => item[key] === value); return this },
      whereIn(key, values) { filters.push(item => values.includes(item[key])); return this },
      preload(_name, callback) { callback({ where: () => {} }); return this },
      then(resolve, reject) { return Promise.resolve(records.filter(item => filters.every(filter => filter(item)))).then(resolve, reject) },
    }
  } }]))
  return { service: load('app/Services/Lgpd/LgpdPeriodService.ts', deps), data, queries }
}
test('preenche os campos usando cargo e setor do operador e acompanha alteração posterior', async () => {
  const s = setup(); const entries = [{ participant_activity_id: 10, job_role_name: null, department_name: null }]
  await s.service.fillParticipantDetails(entries, 1)
  assert.equal(entries[0].job_role_name, 'Gerente'); assert.equal(entries[0].department_name, 'Administrativo')
  s.data.JobRole[0].name = 'Diretor'
  await s.service.fillParticipantDetails(entries, 1)
  assert.equal(entries[0].job_role_name, 'Diretor')
})
test('não usa vínculos, cargos ou setores de outra empresa', async () => {
  const s = setup(); const other = { participant_activity_id: 11 }
  await s.service.fillParticipantDetails([other], 1)
  assert.equal(other.job_role_name, undefined)
  const own = { participant_activity_id: 10 }
  s.data.LgpdParticipantActivity[0].participant.job_role_id = 21
  s.data.LgpdParticipantActivity[0].participant.department_id = 31
  await s.service.fillParticipantDetails([own], 1)
  assert.equal(own.job_role_name, null); assert.equal(own.department_name, null)
})
test('dados ausentes permanecem nulos e a página usa consultas em lote', async () => {
  const s = setup(); const entries = [{ participant_activity_id: 10 }, { participant_activity_id: 12, job_role_name: 'Antigo', department_name: 'Antigo' }]
  await s.service.fillParticipantDetails(entries, 1)
  assert.equal(entries[1].job_role_name, null); assert.equal(entries[1].department_name, null)
  assert.deepEqual(s.queries, ['LgpdParticipantActivity', 'JobRole', 'Department'])
})
for (const status of ['OPEN', 'CLOSED']) test(`listagem ${status} respeita dados atuais ou histórico fechado`, async () => {
  const entries = [{ job_role_name: 'Histórico' }]; let fills = 0
  const query = { where() { return this }, preload() { return this }, orderBy() { return this }, async paginate() { return { all: () => entries, serialize: () => ({ data: entries }) } } }
  const Controller = load('app/Controllers/Http/LgpdPeriodsController.ts', {
    'App/Models/LgpdEntry': { query: () => query },
    'App/Services/Lgpd/LgpdPeriodService': { async fillParticipantDetails(rows, companyId) { assert.equal(companyId, 1); fills++; rows[0].job_role_name = 'Atual' } },
  })
  const controller = new Controller()
  controller.context = async () => ({ company: { id: 1 } })
  controller.period = async () => ({ id: 1, status })
  const result = await controller.entries({ auth: {}, params: { id: 1 }, request: { input: () => 1 }, response: { ok: data => data } })
  assert.equal(fills, status === 'OPEN' ? 1 : 0)
  assert.equal(result.entries.data[0].job_role_name, status === 'OPEN' ? 'Atual' : 'Histórico')
})
