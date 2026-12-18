// Integração com MySQL: todos os dados de teste são revertidos em finally.
// Executar após migrations: node tests/integration/lgpd_inventory.cjs
require('reflect-metadata')
require('@adonisjs/assembler/build/src/requireHook').default(process.cwd())
const { Ignitor } = require('@adonisjs/core/build/standalone')
const assert = require('node:assert/strict')
const { rm, mkdir, writeFile, readFile } = require('node:fs/promises')
const { randomUUID } = require('node:crypto')
;(async () => {
  const kernel = new Ignitor(process.cwd()).kernel('web')
  await kernel.boot(); await kernel.start()
  const db = kernel.application.container.use('Adonis/Lucid/Database')
  const Controller = require('../../app/Controllers/Http/LgpdInventoryController').default
  const Model = name => require(`../../app/Models/${name}`).default
  const { activitySections } = require('../../app/Services/Lgpd/LgpdInventoryFields')
  let physicalFile
  let driveFileId
  let driveCloud
  const drive = require('../../app/Services/googleDrive/googledrive')
  const liveDrive = process.argv.includes('--live-drive')
  const fakeDrive = new Map()
  if (!liveDrive) {
    drive.sendCreateFolder = async name => name
    drive.sendUploadFiles = async (_folder, directory, filename) => { const id = randomUUID(); fakeDrive.set(id, await readFile(`${directory}/${filename}`)); return { data: { id } } }
    drive.sendDownloadFileBuffer = async id => fakeDrive.get(id)
    drive.sendDeleteFile = async id => fakeDrive.delete(id)
  }
  let testActivityId
  const testRecordIds = []
  await db.beginGlobalTransaction()
  try {
    const company = await Model('Company').query().where('module_lgpd', true).firstOrFail()
    driveCloud = company.cloud
    const user = await Model('User').query().where('companies_id', company.id).firstOrFail()
    const actor = { id: user.id, name: user.name, companies_id: company.id, superuser: true }
    const controller = new Controller()
    const ctx = (body = {}, params = {}, inputs = {}) => ({
      params,
      auth: { use: () => ({ authenticate: async () => actor, token: { meta: { payload: { permissions: [] } } } }) },
      request: { all: () => body, input: (key, fallback) => inputs[key] ?? fallback },
      response: { ok: value => value, created: value => value, header() {}, send: value => value, attachment: (path, name) => ({ path, name }) },
    })
    const existing = await Model('LgpdParticipant').query().where('company_id', company.id).where('active', true).limit(3)
    while (existing.length < 3) {
      const employee = await Model('Employee').create({ company_id: company.id, name: `Fixture revertida ${existing.length}`, active: true })
      existing.push(await Model('LgpdParticipant').create({ company_id: company.id, employee_id: employee.id, type: 'INTERNAL', active: true }))
    }
    let department = await Model('Department').query().where('company_id', company.id).first()
    if (!department) department = await Model('Department').create({ company_id: company.id, name: `Fixture ${randomUUID()}`, active: true })
    const details = {}
    for (const section of activitySections) for (const field of section.fields) {
      if (field.type === 'boolean') details[field.key] = false
      else if (field.type === 'multiple') details[field.key] = field.required ? [field.options[0]] : []
      else details[field.key] = field.options ? field.options[0] : field.required ? 'Informação substantiva da atividade' : null
    }
    details.collection_frequency = 'Semanal'
    details.environments = ['Sistema Digi3', 'Arquivo físico', 'Servidor próprio', 'Hospedagem em nuvem']
    const activity = await controller.saveActivity(ctx({ name: `Certidão · teste revertido ${randomUUID()}`, purpose: 'Emissão de segunda via de certidão', legal_basis: 'LEGAL_OBLIGATION', category: 'Atendimento', status: 'COMPLETE', department_id: department.id, responsible_id: existing[0].id, participant_ids: existing.map(row => row.id), details }))
    testActivityId = activity.id
    assert.equal(activity.participant_ids.length, 3)
    const listing = await controller.index(ctx({}, {}, { search: activity.name }))
    assert.equal(listing.data[0].details.collection_frequency, 'Semanal')
    assert.deepEqual(listing.data[0].details.environments, details.environments)
    assert.equal(listing.data[0].participant_ids.length, 3)
    assert.equal(listing.data[0].international_transfer, false)
    assert.equal(listing.data[0].active, true)
    const reviewed = await controller.saveActivity(ctx({ ...listing.data[0], status: 'REVIEWED' }, { id: activity.id }))
    assert.equal(reviewed.status, 'REVIEWED')
    assert.ok(reviewed.reviewed_at)
    const history = await controller.history(ctx({}, { entity: 'activities', id: activity.id }))
    assert.equal(history.length, 2)
    const request = await controller.saveRecord(ctx({ kind: 'REQUEST', title: 'Solicitação de titular', activity_id: activity.id, responsible_id: existing[0].id, due_date: '2026-12-30', details: { received_at: '2026-12-17', requester: 'Fixture revertida', channel: 'E-mail', request_type: 'Eliminação', identity_verification: 'Verificada', preservation_analysis: 'Conservação obrigatória avaliada', response: 'Resposta fundamentada', conclusion: 'Atendimento concluído' } }))
    assert.equal(request.registered_by, user.id)
    await assert.rejects(() => controller.saveRecord(ctx({ ...request, status: 'COMPLETED' }, { id: request.id })), /evidência/)
    const application = kernel.application
    const fileId = randomUUID()
    physicalFile = application.makePath('storage', 'lgpd', String(company.id), `${fileId}.txt`)
    const uploadContext = ctx({}, {}, { entity: 'records', entity_id: request.id, description: 'Resposta documentada' })
    uploadContext.request.file = () => ({ isValid: true, extname: 'txt', clientName: 'evidencia.txt', type: 'text', subtype: 'plain', size: 18, state: 'consumed', async move(directory, options) { await mkdir(directory, { recursive: true }); physicalFile = `${directory}/${options.name}`; await writeFile(physicalFile, 'Resposta registrada'); this.state = 'moved' } })
    const upload = await controller.upload(uploadContext)
    const uploadedDocument = await Model('LgpdDocument').findOrFail(upload.id)
    driveFileId = uploadedDocument.drive_file_id
    const download = await controller.download(ctx({}, { id: upload.id }))
    assert.equal(Buffer.isBuffer(download) ? download.toString('utf8') : await readFile(download.path, 'utf8'), 'Resposta registrada')
    const completed = await controller.saveRecord(ctx({ ...request, status: 'COMPLETED' }, { id: request.id }))
    assert.equal(completed.status, 'COMPLETED')
    assert.ok(completed.completed_at)
    const incident = await controller.saveRecord(ctx({ kind: 'INCIDENT', title: 'Incidente em avaliação', activity_id: activity.id, responsible_id: existing[0].id, due_date: '2026-12-20', details: { known_at: '2026-12-17T09:00', incident_type: 'Envio equivocado', description: 'Ocorrência em análise', affected_activities: [activity.id], notify_anpd: 'Em avaliação', notify_subjects: 'Em avaliação' } }))
    await controller.linkDocument(ctx({ entity: 'records', entity_id: incident.id }, { id: upload.id }))
    const resolvedIncident = await controller.saveRecord(ctx({ ...incident, status: 'COMPLETED', details: { ...incident.details, risk_assessment: 'Risco avaliado e medidas documentadas', assessment_responsible: existing[0].id, notify_anpd: 'Dispensada com justificativa', notify_subjects: 'Dispensada com justificativa', deadline_basis: 'Ocorrência avaliada sem risco relevante; comunicação dispensada com fundamento registrado', conclusion: 'Incidente encerrado' } }, { id: incident.id }))
    assert.equal(resolvedIncident.status, 'COMPLETED')
    const action = await controller.saveRecord(ctx({ kind: 'ACTION', title: 'Providência vinculada', activity_id: activity.id, origin_id: incident.id, responsible_id: existing[1].id, due_date: '2026-12-20', details: { description: 'Avaliar medidas e revisar permissões' } }))
    assert.equal(action.origin_id, incident.id)
    const training = await controller.saveRecord(ctx({ kind: 'TRAINING', title: 'Treinamento', responsible_id: existing[0].id, details: { training_date: '2026-12-17', instructor: 'Instrutor de teste', participants: existing.map(row => row.id), department_id: department.id, attendance: 'Lista de presença registrada' } }))
    assert.equal(training.details.participants.length, 3)
    testRecordIds.push(request.id, incident.id, action.id, training.id)
    const savedRecords = await controller.records(ctx({}, {}, { kind: 'REQUEST' }))
    assert.ok(savedRecords.data.some(row => row.id === completed.id && row.status === 'COMPLETED'))
    const dashboard = await controller.overview(ctx())
    assert.ok(dashboard.total > 0)
    const report = await controller.export(ctx({}, {}, { search: activity.name }))
    assert.equal(report.records.length, 1)
    assert.equal(report.organization.id, company.id)
    assert.equal(report.records[0].participant_ids.length, 3)
    const csv = await controller.export(ctx({}, {}, { search: activity.name, format: 'csv' }))
    assert.ok(csv.includes('Organização'))
    assert.ok(csv.includes(activity.name))
    const foreign = await Model('LgpdParticipant').query().whereNot('company_id', company.id).first()
    if (foreign) await assert.rejects(() => controller.saveActivity(ctx({ ...activity, participant_ids: [foreign.id] }, { id: activity.id })), /organização/)
    const denied = ctx()
    denied.auth.use = () => ({ authenticate: async () => ({ ...actor, superuser: false }), token: { meta: { payload: { permissions: [] } } } })
    await assert.rejects(() => controller.index(denied), /permissão/)
    const periods = new (require('../../app/Controllers/Http/LgpdPeriodsController').default)()
    const entry = await Model('LgpdEntry').query().whereHas('period', q => q.where('company_id', company.id).whereNot('status', 'CLOSED')).first()
    if (entry) {
      const update = ctx({}, { id: entry.id })
      update.request.validate = async () => ({ document_locations: ['ARQUIVO', 'DIGITAL', 'EXTERNO', 'FÍSICO', 'NUVEM', 'SERVIDOR'], collection_frequency: 'B-SEMANAL', collection_notes: 'Origem e forma de coleta documentadas', retention_type: 'PERMANENT' })
      const result = await periods.updateEntry(update)
      assert.equal(JSON.parse(result.document_locations).length, 6)
      assert.equal(result.collection_frequency, 'B-SEMANAL')
      const reloaded = await Model('LgpdEntry').findOrFail(entry.id)
      assert.equal(reloaded.collection_frequency, 'B-SEMANAL')
      assert.equal(JSON.parse(reloaded.document_locations).length, 6)
    }
    console.log(`Drive: ${liveDrive ? 'upload e download reais' : 'contrato simulado'}`)
    console.log('PASS: inventário, três participantes, revisão, histórico, solicitação, evidência física, conclusão, incidente, ação, painel, exportação, permissão e isolamento; transação será revertida.')
  } finally {
    await db.rollbackGlobalTransaction()
    if (testActivityId) assert.equal(await Model('LgpdActivity').find(testActivityId), null)
    if (testRecordIds.length) assert.equal((await Model('LgpdRecord').query().whereIn('id', testRecordIds)).length, 0)
    if (driveFileId) await drive.sendDeleteFile(driveFileId, driveCloud)
    if (physicalFile) await rm(physicalFile, { force: true })
    await kernel.application.shutdown()
  }
})().catch(error => { console.error(error.stack); process.exitCode = 1 })
