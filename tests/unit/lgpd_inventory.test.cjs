const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const cache = {}
function load(file) {
  if (cache[file]) return cache[file]
  const compiled = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../../app/Services/Lgpd', `${file}.ts`), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText
  const module = { exports: {} }
  new Function('require', 'module', 'exports', compiled)(name => name.startsWith('./') ? load(name.slice(2)) : { default: class BadRequest extends Error {} }, module, module.exports)
  cache[file] = module.exports
  return module.exports
}
const service = load('LgpdInventoryService').default
const fields = load('LgpdInventoryFields')
function activity() {
  const details = {}
  for (const section of fields.activitySections) for (const field of section.fields) {
    if (field.type === 'boolean') details[field.key] = false
    else if (field.type === 'multiple') details[field.key] = field.required ? [field.options[0]] : []
    else details[field.key] = field.options ? field.options[0] : field.required ? 'Informação substantiva documentada' : null
  }
  return { name: 'Certidão', purpose: 'Atender pedido de segunda via', status: 'COMPLETE', legal_basis: 'LEGAL_OBLIGATION', department_id: 1, responsible_id: 2, category: 'Atendimento', details }
}
test('atividade completa exige informações além das seleções', () => {
  assert.equal(service.activity({ name: 'Certidão' }).status, 'DRAFT')
  assert.throws(() => service.activity({ name: 'Certidão', status: 'COMPLETE' }))
  const body = activity()
  assert.equal(service.activity(body).status, 'COMPLETE')
  body.details.collection_description = ' '
  assert.throws(() => service.activity(body), /Como os dados/)
})
test('dados sensíveis e transferência exigem informações condicionais', () => {
  const body = activity()
  body.details.sensitive_data = ['Dados de saúde']; body.details.sensitive_justification = null
  assert.throws(() => service.activity(body), /Hipótese legal/)
  body.details.sensitive_justification = 'Necessário para obrigação documentada'
  assert.throws(() => service.activity(body), /base legal para dados sensíveis/)
  body.sensitive_legal_basis = 'LEGAL_OBLIGATION'
  assert.equal(service.activity(body).sensitive_legal_basis, 'LEGAL_OBLIGATION')
  body.international_transfer = true; body.details.destination_country = null
  assert.throws(() => service.activity(body), /País/)
})
test('bases legais não são aceitas como categorias sensíveis', () => {
  const body = activity(); body.details.sensitive_data = ['Consentimento']
  assert.throws(() => service.activity(body), /Opção inválida/)
  assert.throws(() => service.activity({ ...activity(), details: { password: 'x' } }), /desconhecido/)
})
test('ação exige responsável e prazo válido', () => {
  const body = { title: 'Providência', details: { description: 'Revisar acessos' } }
  assert.throws(() => service.record('ACTION', body), /responsável/)
  body.responsible_id = 1
  assert.throws(() => service.record('ACTION', body), /prazo/)
  body.due_date = '2026-02-30'
  assert.throws(() => service.record('ACTION', body), /Data inválida/)
  body.due_date = '2026-12-20'
  assert.equal(service.record('ACTION', body).due_date, body.due_date)
  assert.throws(() => service.ids([1, '2'], 'participantes'), /Identificador/)
})
test('eliminação exige análise de conservação antes da conclusão', () => {
  const body = { title: 'Pedido', status: 'COMPLETED', responsible_id: 1, due_date: '2026-12-20', details: { received_at: '2026-12-17', requester: 'Titular', channel: 'E-mail', request_type: 'Eliminação', identity_verification: 'Identidade validada', response: 'Resposta fundamentada', conclusion: 'Concluído' } }
  assert.throws(() => service.record('REQUEST', body), /conservação/)
  body.details.preservation_analysis = 'Conservação legal avaliada'
  assert.equal(service.record('REQUEST', body).status, 'COMPLETED')
})
