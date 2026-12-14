// Executar: node --test tests/unit/order_certificate_text.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const person = {
  id: 17, name: 'Nome existente', address: 'Endereço existente',
  useTransaction() {},
  merge(payload) { Object.assign(this, payload) },
  async save() {},
}
const source = fs.readFileSync(path.join(__dirname, '../../app/Controllers/Http/OrderCertificatesController.ts'), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText
const loaded = { exports: {} }
new Function('require', 'module', 'exports', compiled)((name) => {
  if (name === 'luxon') return require(name)
  if (name === 'App/Models/Person') return {
    query() {
      const filters = {}
      return {
        where(field, value) { filters[field] = value; return this },
        async first() { return person },
        async firstOrFail() {
          if (filters.id !== person.id || filters.companies_id !== 1) {
            const error = new Error('Pessoa não encontrada')
            error.code = 'E_ROW_NOT_FOUND'
            throw error
          }
          return person
        },
      }
    },
  }
  if (name.startsWith('App/') || name.startsWith('@ioc:')) return {}
  throw new Error(`Dependência não simulada: ${name}`)
}, loaded, loaded.exports)
const controller = new loaded.exports.default()
const response = { badRequest() { throw new Error('JSON inválido') } }

test('permite editar pessoa por ID da própria empresa', async () => {
  const before = { ...person }
  try {
    const result = await controller.upsertPerson({ id: person.id, name: 'Pessoa atualizada' }, 1, {})
    assert.equal(result, person)
    assert.equal(person.name, 'Pessoa atualizada')
    assert.equal(person.companiesId, 1)
  } finally {
    for (const field of Object.keys(person)) delete person[field]
    Object.assign(person, before)
  }
})

test('rejeita ID de pessoa de outra empresa sem alterar o cadastro', async () => {
  const before = { ...person }
  await assert.rejects(
    controller.upsertPerson({ id: person.id, name: 'Alteração indevida' }, 2, {}),
    { code: 'E_ROW_NOT_FOUND' }
  )
  assert.deepEqual(person, before)
})

test('rejeita ID inexistente sem criar ou alterar pessoa', async () => {
  const before = { ...person }
  await assert.rejects(
    controller.upsertPerson({ id: 999, name: 'Pessoa inexistente' }, 1, {}),
    { code: 'E_ROW_NOT_FOUND' }
  )
  assert.deepEqual(person, before)
})

test('normaliza JSON multipart e objetos, preservando tipos, espaços internos e dados técnicos', () => {
  for (const serialize of [value => value, JSON.stringify]) {
    const result = controller.parseJsonFieldOrFail(response, serialize({
      groom: { name: '  João  da Silva  \t', email: 'joao@example.com\u00a0', dateBirth: '2000-01-01', deceased: false, occupationId: 4, phone: null, password: 'senha  ' },
      obs: 'Primeira linha\nSegunda linha  ',
      churchName: 12,
      churchCity: null,
      attachments: { name: 'arquivo  ' },
      statusForm: 'draft',
    }), 'marriedCertificate')
    assert.equal(result.groom.name, '  João  da Silva')
    assert.equal(result.groom.email, 'joao@example.com')
    assert.equal(result.groom.password, 'senha  ')
    assert.equal(result.groom.dateBirth, '2000-01-01')
    assert.equal(result.groom.deceased, false)
    assert.equal(result.groom.occupationId, 4)
    assert.equal(result.groom.phone, null)
    assert.equal(result.obs, 'Primeira linha\nSegunda linha')
    assert.equal(result.churchName, 12)
    assert.equal(result.churchCity, null)
    assert.equal(result.attachments.name, 'arquivo  ')
    assert.equal(Object.hasOwn(result.groom, 'father'), false)
  }
})

test('cobre os demais formulários e nomes dos filhos sem alterar campos desconhecidos', () => {
  const cases = [
    ['bornCertificate', { occurrenceAddress: 'Rua  ', registered: { name: 'Nome  ' } }, 'occurrenceAddress', 'Rua'],
    ['deathCertificate', { burialPlace: 'Local  ', deathChildren: [{ name: 'Filho  ', age: 12 }] }, 'burialPlace', 'Local'],
    ['secondcopyCertificate', { city1: 'Cidade  ', applicantPerson: { name: 'Nome  ' } }, 'city1', 'Cidade'],
    ['mandateCertificate', { registeredData: 'Nome  ' }, 'registeredData', 'Nome'],
    ['communicationCertificate', { destinationOffice: 'Cartório  ' }, 'destinationOffice', 'Cartório'],
  ]
  for (const [context, data, field, expected] of cases) {
    const result = controller.parseJsonFieldOrFail(response, data, context)
    assert.equal(result[field], expected)
    if (result.registered) assert.equal(result.registered.name, 'Nome')
    if (result.applicantPerson) assert.equal(result.applicantPerson.name, 'Nome')
    if (result.deathChildren) assert.deepEqual(result.deathChildren, [{ name: 'Filho', age: 12 }])
  }
  const unknown = { name: 'Preservado  ' }
  assert.deepEqual(controller.normalizeCertificateText(unknown, 'outroContexto'), { name: 'Preservado  ' })
  assert.equal(controller.normalizeCertificateText(null, 'bornCertificate'), null)
  assert.equal(controller.normalizeCertificateText({ obs: 'Texto\n' }, 'bornCertificate').obs, 'Texto\n')
})

test('texto composto apenas por espaços não apaga dados da pessoa localizada pelo CPF', async () => {
  const parsed = controller.parseJsonFieldOrFail(response, {
    groom: { cpf: '12345678901', name: '   ', address: '\t  ' },
  }, 'marriedCertificate')
  const saved = await controller.upsertPerson(parsed.groom, 1, {})
  assert.equal(saved.id, 17)
  assert.equal(saved.name, 'Nome existente')
  assert.equal(saved.address, 'Endereço existente')
})
