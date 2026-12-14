// Executar: node --test tests/unit/marriage_certificate_link.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../../app/Controllers/Http/OrderCertificatesController.ts'), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText

function setup({ birth = false, death = false, bookId = death ? 4 : birth ? 3 : 2, certificateId = 10 } = {}) {
  const order = { id: 1, companiesId: 1, bookId, certificateId, inactive: false }
  const certificates = [
    { id: 10, companiesId: 1, obs: 'Original' },
    { id: 11, companiesId: 1, obs: 'Outro pedido' },
    { id: 20, companiesId: 2, obs: 'Outra empresa' },
  ]
  let peopleCalls = 0
  const model = (row, save) => ({
    ...row, useTransaction() {},
    merge(values) { Object.assign(this, values); return this },
    async save() {
      const values = Object.fromEntries(Object.entries(this).filter(([, value]) => typeof value !== 'function'))
      save(values)
    },
    async load() {},
  })
  const orderModel = () => model(order, (values) => Object.assign(order, values))
  const query = (rows, wrap) => {
    const filters = []
    return {
      where(key, value) { filters.push([key === 'companies_id' ? 'companiesId' : key, value]); return this },
      forUpdate() { return this },
      async first() {
        const row = rows.find((row) => filters.every(([key, value]) => row[key] === value))
        return row ? wrap(row) : null
      },
      async firstOrFail() { const row = await this.first(); if (!row) throw new Error('Não encontrado'); return row },
    }
  }
  class MarriedCertificate {
    constructor() { return model({ id: 30 }, (values) => certificates.push(values)) }
    static query() { return query(certificates, (row) => model(row, (values) => Object.assign(row, values))) }
  }
  class BadRequest extends Error {
    constructor(message, status, code) { super(message); this.status = status; this.code = code }
  }
  const loaded = { exports: {} }
  new Function('require', 'module', 'exports', compiled)((name) => {
    if (name === 'luxon') return require(name)
    if (name === 'App/Models/MarriedCertificate') return MarriedCertificate
    if (name === 'App/Models/BornCertificate') return MarriedCertificate
    if (name === 'App/Models/DeathCertificate') return MarriedCertificate
    if (name === '@ioc:Adonis/Core/Validator') return {
      schema: { create: (value) => value, string: () => ({}), object: () => ({ members: (value) => value }) },
      validator: { validate: async () => {} },
    }
    if (name === 'App/Models/OrderCertificate') return { find: async () => orderModel(), query: () => query([order], orderModel) }
    if (name === 'App/Models/SecondcopyCertificate') return { find: async () => null }
    if (name === 'App/Exceptions/BadRequestException') return BadRequest
    if (name === '@ioc:Adonis/Lucid/Database') return {
      async transaction(callback) {
        const beforeOrder = { ...order }
        const beforeCertificates = certificates.map((row) => ({ ...row }))
        try { return await callback({}) } catch (error) {
          Object.assign(order, beforeOrder)
          certificates.splice(0, certificates.length, ...beforeCertificates)
          throw error
        }
      },
    }
    if (name.startsWith('App/') || name.startsWith('@ioc:')) return {}
    throw new Error(`Dependência não simulada: ${name}`)
  }, loaded, loaded.exports)
  const controller = new loaded.exports.default()
  controller.upsertPerson = async (person) => { peopleCalls++; return person ? { id: person.id ?? 100 } : null }
  const payload = { bookId: 2, certificateId: 10, marriedCertificate: { id: 10, groom: { name: 'Noivo' }, bride: { name: 'Noiva' }, obs: 'Atualizado' } }
  if (birth) {
    payload.bookId = 3
    delete payload.marriedCertificate
    payload.bornCertificate = { id: 10, registered: { name: 'Registrado' }, obs: 'Atualizado' }
  }
  if (death) {
    payload.bookId = 4
    delete payload.marriedCertificate
    payload.deathCertificate = { id: 10, deceased: { name: 'Falecido', cpf: '' }, obs: 'Atualizado' }
  }
  const ctx = {
    auth: { use: () => ({ authenticate: async () => ({ id: 7, companies_id: 1 }) }) },
    params: { id: 1 },
    request: { body: () => payload, file: () => undefined },
    response: { notFound() { throw new Error('404') }, status() { return this }, send(value) { return value } },
  }
  return { controller, ctx, payload, order, certificates, peopleCalls: () => peopleCalls }
}

test('edita somente a certidão vinculada, aceitando IDs corretos ou omitidos', async () => {
  for (const omitIds of [false, true]) {
    const s = setup()
    if (omitIds) { delete s.payload.certificateId; delete s.payload.marriedCertificate.id }
    await s.controller.update(s.ctx)
    assert.equal(s.order.certificateId, 10)
    assert.equal(s.certificates[0].obs, 'Atualizado')
    assert.equal(s.certificates[1].obs, 'Outro pedido')
    assert.equal(s.certificates[2].obs, 'Outra empresa')
  }
})

test('rejeita IDs de outra certidão sem alterar pedido ou certidões', async () => {
  for (const id of [11, 20, 999]) {
    for (const field of ['certificateId', 'nestedId']) {
      const s = setup()
      const before = JSON.stringify([s.order, s.certificates])
      if (field === 'certificateId') s.payload.certificateId = id
      else s.payload.marriedCertificate.id = id
      await assert.rejects(s.controller.update(s.ctx), { status: 422, code: 'marriage_certificate_link_invalid' })
      assert.equal(JSON.stringify([s.order, s.certificates]), before)
      assert.equal(s.peopleCalls(), 0)
    }
  }
})

test('impede trocar o tipo para entrar ou sair de casamento', async () => {
  for (const originalBook of [2, 3]) {
    const s = setup({ bookId: originalBook })
    s.payload.bookId = originalBook === 2 ? 3 : 2
    await assert.rejects(s.controller.update(s.ctx), { status: 422 })
    assert.equal(s.order.bookId, originalBook)
  }
})

test('bloqueia vínculo antigo com certidão de outra empresa ou inexistente', async () => {
  for (const certificateId of [20, 999]) {
    const s = setup({ certificateId })
    delete s.payload.certificateId
    delete s.payload.marriedCertificate.id
    await assert.rejects(s.controller.update(s.ctx), { status: 422 })
    assert.equal(s.peopleCalls(), 0)
    assert.equal(s.certificates[2].companiesId, 2)
  }
})

test('salvamento sem ID continua criando um novo casamento', async () => {
  const s = setup()
  const id = await s.controller.saveMarriage({ groom: { name: 'Noivo' }, bride: { name: 'Noiva' } }, 1, 7, {})
  assert.equal(id, 30)
  assert.equal(s.certificates.length, 4)
  assert.equal(s.certificates[3].companiesId, 1)
})

test('nascimento: edita a certidão vinculada com IDs corretos ou omitidos', async () => {
  for (const omitIds of [false, true]) {
    const s = setup({ birth: true })
    if (omitIds) { delete s.payload.certificateId; delete s.payload.bornCertificate.id }
    await s.controller.update(s.ctx)
    assert.equal(s.order.certificateId, 10)
    assert.equal(s.certificates[0].obs, 'Atualizado')
    assert.equal(s.certificates[1].obs, 'Outro pedido')
    assert.equal(s.certificates[2].obs, 'Outra empresa')
  }
})

test('nascimento: rejeita IDs divergentes e desfaz as alterações', async () => {
  for (const id of [11, 20, 999]) {
    for (const field of ['certificateId', 'nestedId']) {
      const s = setup({ birth: true })
      const before = JSON.stringify([s.order, s.certificates])
      if (field === 'certificateId') s.payload.certificateId = id
      else s.payload.bornCertificate.id = id
      await assert.rejects(s.controller.update(s.ctx), { status: 422, code: 'birth_certificate_link_invalid' })
      assert.equal(JSON.stringify([s.order, s.certificates]), before)
      assert.equal(s.peopleCalls(), 0)
    }
  }
})

test('nascimento: bloqueia vínculo ausente, de outra empresa ou inexistente', async () => {
  for (const certificateId of [null, 20, 999]) {
    const s = setup({ birth: true, certificateId })
    delete s.payload.certificateId
    delete s.payload.bornCertificate.id
    await assert.rejects(s.controller.update(s.ctx), { status: 422, code: 'birth_certificate_link_invalid' })
    assert.equal(s.peopleCalls(), 0)
    assert.equal(s.certificates[2].companiesId, 2)
  }
})

test('nascimento: impede trocar o tipo para entrar ou sair de nascimento', async () => {
  for (const originalBook of [3, 4]) {
    const s = setup({ birth: true, bookId: originalBook })
    s.payload.bookId = originalBook === 3 ? 4 : 3
    await assert.rejects(s.controller.update(s.ctx), { status: 422, code: 'birth_certificate_link_invalid' })
    assert.equal(s.order.bookId, originalBook)
  }
})

test('nascimento: cadastro interno e público continuam criando nova certidão', async () => {
  for (const publicSubmission of [false, true]) {
    const s = setup({ birth: true })
    const data = { registered: { name: 'Registrado' } }
    if (publicSubmission) data.id = 20
    const id = await s.controller.saveBorn(data, 1, publicSubmission ? null : 7, {}, publicSubmission)
    assert.equal(id, 30)
    assert.equal(s.certificates.length, 4)
    assert.equal(s.certificates[3].companiesId, 1)
    assert.equal(s.certificates[2].obs, 'Outra empresa')
  }
})

test('óbito: edita a certidão vinculada sem exigir CPF, com IDs corretos ou omitidos', async () => {
  for (const omitIds of [false, true]) {
    const s = setup({ death: true })
    if (omitIds) { delete s.payload.certificateId; delete s.payload.deathCertificate.id }
    await s.controller.update(s.ctx)
    assert.equal(s.order.certificateId, 10)
    assert.equal(s.certificates[0].obs, 'Atualizado')
    assert.equal(s.certificates[0].deceasedPersonId, 100)
    assert.equal(s.certificates[1].obs, 'Outro pedido')
    assert.equal(s.certificates[2].obs, 'Outra empresa')
  }
})

test('óbito: rejeita IDs divergentes e desfaz as alterações', async () => {
  for (const id of [11, 20, 999]) {
    for (const field of ['certificateId', 'nestedId']) {
      const s = setup({ death: true })
      const before = JSON.stringify([s.order, s.certificates])
      if (field === 'certificateId') s.payload.certificateId = id
      else s.payload.deathCertificate.id = id
      await assert.rejects(s.controller.update(s.ctx), { status: 422, code: 'death_certificate_link_invalid' })
      assert.equal(JSON.stringify([s.order, s.certificates]), before)
      assert.equal(s.peopleCalls(), 0)
    }
  }
})

test('óbito: bloqueia vínculo ausente, de outra empresa ou inexistente', async () => {
  for (const certificateId of [null, 20, 999]) {
    const s = setup({ death: true, certificateId })
    delete s.payload.certificateId
    delete s.payload.deathCertificate.id
    await assert.rejects(s.controller.update(s.ctx), { status: 422, code: 'death_certificate_link_invalid' })
    assert.equal(s.peopleCalls(), 0)
    assert.equal(s.certificates[2].companiesId, 2)
  }
})

test('óbito: impede trocar o tipo para entrar ou sair de óbito', async () => {
  for (const originalBook of [4, 21]) {
    const s = setup({ death: true, bookId: originalBook })
    s.payload.bookId = originalBook === 4 ? 21 : 4
    await assert.rejects(s.controller.update(s.ctx), { status: 422, code: 'death_certificate_link_invalid' })
    assert.equal(s.order.bookId, originalBook)
  }
})

test('óbito: edição de falecido desconhecido não exige cadastro de pessoa', async () => {
  const s = setup({ death: true })
  s.payload.deathCertificate.deceasedUnknown = true
  s.payload.deathCertificate.deceased = null
  await s.controller.update(s.ctx)
  assert.equal(s.certificates[0].deceasedUnknown, true)
  assert.equal(s.certificates[0].deceasedPersonId, null)
  assert.equal(s.order.certificateId, 10)
})

test('óbito: criação interna e pública preservam falecido desconhecido e ausência de CPF', async () => {
  for (const publicSubmission of [false, true]) {
    for (const deceasedUnknown of [false, true]) {
      const s = setup({ death: true })
      const data = { deceasedUnknown, deceased: deceasedUnknown ? null : { name: 'Falecido' } }
      if (publicSubmission) data.id = 20
      const id = await s.controller.saveDeath(data, 1, publicSubmission ? null : 7, {}, publicSubmission)
      assert.equal(id, 30)
      assert.equal(s.certificates.length, 4)
      assert.equal(s.certificates[3].companiesId, 1)
      assert.equal(s.certificates[3].deceasedUnknown, deceasedUnknown)
      assert.equal(s.certificates[3].deceasedPersonId, deceasedUnknown ? null : 100)
      assert.equal(s.certificates[2].obs, 'Outra empresa')
    }
  }
})
