// Executar: node --test tests/unit/spedy_history.test.cjs
// Testa as regras reais sem acessar banco, credenciais ou a API fiscal.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const { DateTime } = require('luxon')

function loadTypeScript(file, dependencies) {
  const source = fs.readFileSync(path.join(__dirname, '../..', file), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, experimentalDecorators: true, esModuleInterop: true },
  }).outputText
  const module = { exports: {} }
  new Function('require', 'module', 'exports', compiled)((name) => {
    if (name in dependencies) return dependencies[name]
    if (['luxon', 'util'].includes(name)) return require(name)
    throw new Error(`Dependência não simulada: ${name}`)
  }, module, module.exports)
  return module.exports.default
}

const decorator = () => () => {}
const Invoice = loadTypeScript('app/Models/SpedyServiceInvoice.ts', {
  '@ioc:Adonis/Lucid/Database': {},
  '@ioc:Adonis/Lucid/Orm': {
    BaseModel: class { merge(values) { Object.assign(this, values); return this } },
    column: Object.assign(decorator, { dateTime: decorator }),
    belongsTo: decorator,
  },
  './Company': class {},
  './Receipt': class {},
  './FinAccount': class {},
})

function oldInvoice() {
  const invoice = new Invoice()
  invoice.$isPersisted = true
  invoice.updatedAt = DateTime.fromISO('2026-09-28T08:58:00-03:00')
  invoice.status = 'rejected'
  invoice.processingDetail = { on: '2026-09-28T08:58:00', code: 'SPD999', message: 'Erro de comunicação' }
  return invoice
}

test('preserva rejeição legada quando a consulta retorna autorização', () => {
  const invoice = oldInvoice()
  invoice.applyWithHistory({ status: 'authorized', number: '686', processingDetail: { message: 'Autorizada', on: '2026-09-28T09:01:00' } }, 'sync')
  assert.deepEqual(invoice.processingHistory.map((entry) => entry.status), ['rejected', 'authorized'])
  assert.equal(invoice.processingHistory[0].source, 'previous')
  assert.equal(invoice.processingHistory[0].processingDetail.code, 'SPD999')
  assert.equal(invoice.number, '686')
})

test('sincronização idêntica não duplica histórico mesmo com JSON reordenado', () => {
  const invoice = oldInvoice()
  invoice.applyWithHistory({ processingDetail: { message: 'Erro de comunicação', code: 'SPD999', on: '2026-09-28T08:58:00' } }, 'sync')
  invoice.applyWithHistory({ status: 'rejected' }, 'sync')
  assert.equal(invoice.processingHistory.length, 1)
})

test('novo detalhe no mesmo status e ações explícitas são preservados', () => {
  const invoice = oldInvoice()
  invoice.applyWithHistory({ processingDetail: { code: 'E1', message: 'Outra rejeição' } }, 'sync')
  invoice.applyWithHistory({}, 'reissue')
  assert.equal(invoice.processingHistory.length, 3)
  assert.equal(invoice.processingHistory[2].source, 'reissue')
})

test('nova emissão registra só o retorno conhecido, sem inventar eventos anteriores', () => {
  const invoice = new Invoice()
  invoice.applyWithHistory({ status: 'enqueued', processingDetail: { message: 'Em fila' } }, 'emission')
  assert.equal(invoice.processingHistory.length, 1)
  assert.equal(invoice.processingHistory[0].status, 'enqueued')
})

test('histórico legado pode ser exibido sem escrita ao consultar detalhes', () => {
  const invoice = oldInvoice()
  assert.equal(invoice.getProcessingHistory()[0].status, 'rejected')
  assert.equal(invoice.processingHistory, undefined)
})

function queryFor(row) {
  return { where() { return this }, whereNotNull() { return this }, first: async () => row }
}

function controller(entity = null) {
  const saved = []
  const Controller = loadTypeScript('app/Controllers/Http/Spedy/ServiceInvoicesController.ts', {
    'fs/promises': {},
    'App/Models/Entity': { query: () => queryFor(entity) },
    'App/Models/FinAccount': { query: () => queryFor({ entity_id: 9 }) },
    'App/Models/SpedyNfseExportJob': class {},
    'App/Services/Spedy/SpedyNfseExportService': {},
    'App/Models/CompanySpedyIntegration': class {},
    'App/Models/SpedyServiceInvoice': { query: () => queryFor(null), saveWithHistory: async (...args) => { saved.push(args); return args[0] } },
    'App/Services/Spedy/SpedyCompaniesService': class {},
    'App/Exceptions/BadRequestException': Error,
    'App/Validators/Spedy/SpedyServiceInvoiceDefaultsValidator': class {},
    'App/Validators/Spedy/SpedyServiceInvoiceValidator': class {},
    'App/Services/util': { verifyPermission: () => true },
  })
  const instance = new Controller()
  instance.authenticateWithPermission = async () => ({ companies_id: 1 })
  instance.getDownloadContext = async () => ({ local: { id: 112, spedyInvoiceId: 'remote-id' }, integration: {} })
  return { instance, saved }
}

test('sincronização do lote ignora nota que já está autorizada no backend', async () => {
  const { instance, saved } = controller()
  instance.getLocalInvoice = async () => ({ status: 'authorized' })
  instance.spedy.getServiceInvoice = () => assert.fail('Não deve consultar a Spedy')
  await instance.sync({ params: { id: 112 }, request: { input: () => true } })
  assert.equal(saved.length, 0)
})

test('sincronização salva status, número, detalhe e ID local corretos', async () => {
  const { instance, saved } = controller()
  instance.getLocalInvoice = async () => ({ status: 'rejected' })
  instance.spedy.getServiceInvoice = async (_integration, id) => {
    assert.equal(id, 'remote-id')
    return { id, status: 'authorized', number: 687, processingDetail: { message: 'Autorizada' } }
  }
  await instance.sync({ params: { id: 112 }, request: { input: () => true } })
  assert.equal(saved[0][0].status, 'authorized')
  assert.equal(saved[0][0].number, '687')
  assert.deepEqual(saved[0].slice(1), ['sync', 112])
})

test('falha na API não substitui o registro nem o histórico', async () => {
  const { instance, saved } = controller()
  instance.spedy.getServiceInvoice = async () => { throw new Error('Timeout') }
  await assert.rejects(instance.sync({ params: { id: 112 }, request: { input: () => false } }), /Timeout/)
  assert.equal(saved.length, 0)
})

test('a emissão usa a preferência atual da entidade e registra o mesmo documento enviado', async () => {
  const entity = { cpf: '01234567890', cnpj: '01234567000189', invoice_document_type: 'cpf' }
  const { instance } = controller(entity)
  instance.getCompanyIntegration = async () => ({})
  const sent = []
  instance.spedy.createServiceInvoice = async (_, payload) => { sent.push(payload); return {} }
  const issue = (payload) => instance.store({ request: {
    validate: async () => payload, input: (_, fallback) => fallback,
  } })

  const first = await issue({ finAccountId: 1, receiver: { name: 'Entidade' } })
  assert.equal(first.finEntityId, 9)
  assert.equal(first.receiverFederalTaxNumber, entity.cpf)
  assert.equal(sent[0].receiver.federalTaxNumber, entity.cpf)

  entity.invoice_document_type = 'cnpj'
  await assert.rejects(issue({ finEntityId: 9, receiver: { federalTaxNumber: entity.cpf } }), /documento da entidade mudou/)
  const next = await issue({ finEntityId: 9 })
  assert.equal(sent[1].receiver.federalTaxNumber, entity.cnpj)
  assert.equal(next.receiverFederalTaxNumber, entity.cnpj)

  entity.cnpj = null
  await assert.rejects(issue({ finEntityId: 9 }), /Defina o documento/)
  const manual = await issue({ receiver: { federalTaxNumber: entity.cpf } })
  assert.equal(manual.receiverFederalTaxNumber, entity.cpf)
  assert.equal(sent.length, 3)
})

test('cadastro preserva os dois documentos ao trocar a preferência e aceita clientes antigos', async () => {
  const { schema } = require('@adonisjs/validator/build/src/Schema')
  const { rules } = require('@adonisjs/validator/build/src/Rules')
  const { validator } = require('@adonisjs/validator/build/src/Validator')
  const Controller = loadTypeScript('app/Controllers/Http/FinEntitiesController.ts', {
    'App/Models/Entity': class {}, 'App/Models/FinEntityDocumentEmail': class {},
    '@ioc:Adonis/Lucid/Database': {}, '@ioc:Adonis/Addons/Mail': {}, '@ioc:Adonis/Core/Env': {},
    '@ioc:Adonis/Core/Validator': { schema, rules }, 'App/Services/util': {},
    'App/Exceptions/BadRequestException': Error,
  })
  const controller = new Controller()
  const entity = { $original: {} }
  const update = async (input) => {
    const payload = await validator.validate({
      schema: schema.create(controller.documentSchema), data: controller.normalizeInput(input),
    })
    entity.$original = { ...entity }
    Object.assign(entity, payload)
    controller.setInvoiceDocument(entity, payload)
  }
  await update({ cpf_cnpj: '012.345.678-90' })
  assert.equal(entity.invoice_document_type, 'cpf')
  await update({ cnpj: '01.234.567/0001-89', invoice_document_type: 'cnpj' })
  assert.equal(entity.cpf, '01234567890')
  assert.equal(entity.cpf_cnpj, '01234567000189')
  await update({ invoice_document_type: 'cpf' })
  assert.equal(entity.cnpj, '01234567000189')
  assert.equal(entity.cpf_cnpj, '01234567890')
  await update({ cpf: null, cnpj: null, invoice_document_type: null })
  assert.equal(entity.cpf_cnpj, null)
  await assert.rejects(update({ invoice_document_type: 'cnpj' }), /Preencha o documento/)
  await assert.rejects(update({ cpf: '1234' }))
})
