import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Database from '@ioc:Adonis/Lucid/Database'
import Application from '@ioc:Adonis/Core/Application'
import { randomUUID } from 'crypto'
import { unlink } from 'fs/promises'
import { sendCreateFolder, sendUploadFiles, sendDeleteFile, sendDownloadFileBuffer } from 'App/Services/googleDrive/googledrive'
import { DateTime } from 'luxon'
import Company from 'App/Models/Company'
import LgpdActivity from 'App/Models/LgpdActivity'
import LgpdParticipant from 'App/Models/LgpdParticipant'
import LgpdParticipantActivity from 'App/Models/LgpdParticipantActivity'
import LgpdRecord from 'App/Models/LgpdRecord'
import LgpdChange from 'App/Models/LgpdChange'
import LgpdDocument from 'App/Models/LgpdDocument'
import LgpdSetting from 'App/Models/LgpdSetting'
import LgpdDpo from 'App/Models/LgpdDpo'
import Department from 'App/Models/Department'
import JobRole from 'App/Models/JobRole'
import Employee from 'App/Models/Employee'
import { verifyPermission } from 'App/Services/util'
import BadRequest from 'App/Exceptions/BadRequestException'
import Inventory from 'App/Services/Lgpd/LgpdInventoryService'
import { activitySections, recordFields, legalBases, sensitiveBases, templates } from 'App/Services/Lgpd/LgpdInventoryFields'

export default class LgpdInventoryController {
  private async context(ctx: HttpContextContract) {
    const user = await ctx.auth.use('api').authenticate()
    if (!verifyPermission(Boolean(user.superuser), ctx.auth.use('api').token?.meta.payload.permissions || [], 57)) throw new BadRequest('Sem permissão para LGPD.', 403, 'lgpd_forbidden')
    const company = await Company.findOrFail(user.companies_id)
    if (!company.module_lgpd) throw new BadRequest('Módulo LGPD desabilitado.', 403, 'lgpd_disabled')
    return { user, company }
  }
  private async reference(model: any, id: number | null | undefined, companyId: number, trx?: any) {
    if (id && !(await model.query({ client: trx }).where('id', id).where('company_id', companyId).first())) throw new BadRequest('Vínculo não pertence à organização.', 422, 'lgpd_link_company')
  }
  private async references(model: any, ids: number[], companyId: number, trx: any) {
    if (!ids.length) return
    const rows = await model.query({ client: trx }).where('company_id', companyId).whereIn('id', ids).select('id')
    if (rows.length !== ids.length) throw new BadRequest('Vínculo não pertence à organização.', 422, 'lgpd_link_company')
  }
  private async change(entity: string, item: any, before: any, user: any, trx: any) {
    const after = item.serialize()
    const fields = Object.keys(after).filter(key => !['created_at', 'updated_at', 'createdAt', 'updatedAt'].includes(key) && JSON.stringify(before?.[key]) !== JSON.stringify(after[key]))
    if (fields.length) await LgpdChange.create({ company_id: user.companies_id, entity, entity_id: item.id, author_id: user.id, author_name: user.name || user.username || String(user.id), before_data: before ? JSON.stringify(before) : null, after_data: JSON.stringify(after), changed_fields: JSON.stringify(fields) }, { client: trx })
  }
  private serialize(item: any) {
    const plain = item.serialize()
    return { ...plain, details: Inventory.object(plain.details) }
  }
  public async bootstrap(ctx: HttpContextContract) {
    const { company } = await this.context(ctx)
    const [participants, departments, jobs, employees, settings, dpos] = await Promise.all([
      LgpdParticipant.query().where('company_id', company.id).preload('user', q => q.select('id', 'name')).preload('employee', q => q.select('id', 'name')),
      Department.query().where('company_id', company.id), JobRole.query().where('company_id', company.id),
      Employee.query().where('company_id', company.id).select('id', 'name', 'active'), LgpdSetting.query().where('company_id', company.id).first(), LgpdDpo.query().where('company_id', company.id),
    ])
    return ctx.response.ok({ company: { id: company.id, name: company.name }, participants: participants.map(p => ({ id: p.id, name: p.name || p.user?.name || p.employee?.name, type: p.type, active: p.active, employee_id: p.employee_id, job_role_id: p.job_role_id, department_id: p.department_id, third_party_details: Inventory.object(p.third_party_details) })), departments, jobs, employees, settings: settings?.serialize() || { profile: 'COMPANY', notes: '', eligibility_notes: '' }, dpos, activitySections, recordFields, legalBases, sensitiveBases, templates })
  }
  private activityQuery(companyId: number, request: HttpContextContract['request']) {
    const query = LgpdActivity.query().where('company_id', companyId)
    for (const key of ['department_id', 'responsible_id', 'category']) if (request.input(key)) query.where(key, request.input(key))
    if (['DRAFT', 'COMPLETE', 'REVIEWED'].includes(request.input('status'))) query.where('status', request.input('status'))
    const search = String(request.input('search', '') || '').trim().slice(0, 180)
    if (search) query.where('name', 'like', `%${search}%`)
    if (request.input('from')) query.where('updated_at', '>=', Inventory.date(request.input('from'), 'início')!)
    if (request.input('to')) query.where('updated_at', '<', DateTime.fromISO(Inventory.date(request.input('to'), 'fim')!).plus({ days: 1 }).toSQL({ includeOffset: false })!)
    return query
  }
  public async index(ctx: HttpContextContract) {
    const { company } = await this.context(ctx)
    const page = Math.max(1, Math.floor(Number(ctx.request.input('page', 1))) || 1)
    const rows = await this.activityQuery(company.id, ctx.request).orderBy('id', 'desc').paginate(page, 25)
    const links = rows.length ? await LgpdParticipantActivity.query().where('company_id', company.id).whereIn('activity_id', rows.all().map(row => row.id)).where('active', true) : []
    return ctx.response.ok({ meta: rows.getMeta(), data: rows.all().map(row => ({ ...this.serialize(row), participant_ids: links.filter(link => link.activity_id === row.id).map(link => link.participant_id) })) })
  }
  public async saveActivity(ctx: HttpContextContract) {
    const { company, user } = await this.context(ctx)
    const body = ctx.request.all()
    const result = await Database.transaction(async trx => {
      await Company.query({ client: trx }).where('id', company.id).forUpdate().firstOrFail()
      const item = ctx.params.id ? await LgpdActivity.query({ client: trx }).where('company_id', company.id).where('id', ctx.params.id).forUpdate().firstOrFail() : new LgpdActivity()
      item.useTransaction(trx)
      const before = item.$isPersisted ? item.serialize() : null
      const data = Inventory.activity({ ...(before || {}), ...body, ...(!body.status && before?.status === 'REVIEWED' ? { status: 'COMPLETE' } : {}) })
      await this.reference(Department, data.department_id, company.id, trx)
      await this.reference(LgpdParticipant, data.responsible_id, company.id, trx)
      const duplicate = await LgpdActivity.query({ client: trx }).where('company_id', company.id).where('name', data.name).whereNot('id', item.id || 0).first()
      if (duplicate) throw new BadRequest('Já existe atividade com esse nome.', 422, 'lgpd_duplicate_name')
      const participantIds = body.participant_ids === undefined ? undefined : Inventory.ids(body.participant_ids, 'participantes')
      const oldLinks = item.id ? await LgpdParticipantActivity.query({ client: trx }).where('company_id', company.id).where('activity_id', item.id) : []
      const effectiveIds = participantIds ?? oldLinks.filter(link => link.active).map(link => link.participant_id)
      await this.references(LgpdParticipant, effectiveIds, company.id, trx)
      if (data.status !== 'DRAFT' && (!data.responsible_id || !effectiveIds.includes(data.responsible_id))) throw new BadRequest('Vincule o responsável entre os participantes da atividade.', 422, 'lgpd_responsible_link')
      const beforeWithLinks = before ? { ...before, participant_ids: oldLinks.filter(link => link.active).map(link => link.participant_id) } : null
      item.merge({ ...data, company_id: company.id, reviewed_at: data.status === 'REVIEWED' ? DateTime.now().toSQL({ includeOffset: false }) : null, reviewed_by: data.status === 'REVIEWED' ? user.id : null })
      await item.save()
      if (participantIds !== undefined) {
        for (const link of oldLinks) { link.active = participantIds.includes(link.participant_id); await link.save() }
        for (const id of participantIds) if (!oldLinks.some(link => link.participant_id === id)) await LgpdParticipantActivity.create({ company_id: company.id, activity_id: item.id, participant_id: id, active: true }, { client: trx })
      }
      const after = { ...item.serialize(), participant_ids: effectiveIds }
      await this.change('activities', { id: item.id, serialize: () => after }, beforeWithLinks, user, trx)
      return { ...this.serialize(item), participant_ids: effectiveIds }
    })
    return ctx.response.ok(result)
  }
  public async records(ctx: HttpContextContract) {
    const { company } = await this.context(ctx)
    const query = LgpdRecord.query().where('company_id', company.id)
    if (['department_id', 'search', 'category'].some(key => ctx.request.input(key))) {
      const activities = await this.activityQuery(company.id, ctx.request)
      query.whereIn('activity_id', activities.map(row => row.id))
    }
    for (const key of ['kind', 'activity_id', 'origin_id', 'status', 'responsible_id']) if (ctx.request.input(key)) query.where(key, ctx.request.input(key))
    if (ctx.request.input('from')) query.where('created_at', '>=', Inventory.date(ctx.request.input('from'), 'início')!)
    if (ctx.request.input('to')) query.where('created_at', '<', DateTime.fromISO(Inventory.date(ctx.request.input('to'), 'fim')!).plus({ days: 1 }).toSQL({ includeOffset: false })!)
    const page = Math.max(1, Math.floor(Number(ctx.request.input('page', 1))) || 1)
    const rows = await query.orderBy('id', 'desc').paginate(page, 25)
    return ctx.response.ok({ meta: rows.getMeta(), data: rows.all().map(row => this.serialize(row)) })
  }
  public async saveRecord(ctx: HttpContextContract) {
    const { company, user } = await this.context(ctx)
    const body = ctx.request.all()
    const result = await Database.transaction(async trx => {
      const item = ctx.params.id ? await LgpdRecord.query({ client: trx }).where('company_id', company.id).where('id', ctx.params.id).forUpdate().firstOrFail() : new LgpdRecord()
      item.useTransaction(trx)
      const before = item.$isPersisted ? item.serialize() : null
      if (before && body.kind && body.kind !== item.kind) throw new BadRequest('Não é possível alterar o tipo do registro.', 422, 'lgpd_record_kind')
      const data = Inventory.record(item.kind || body.kind, { ...(before || {}), ...body })
      await this.reference(LgpdParticipant, data.responsible_id, company.id, trx)
      await this.reference(LgpdActivity, data.activity_id, company.id, trx)
      await this.reference(LgpdRecord, data.origin_id, company.id, trx)
      if (data.origin_id) {
        const origin = await LgpdRecord.query({ client: trx }).where('company_id', company.id).where('id', data.origin_id).firstOrFail()
        if (data.kind !== 'ACTION' || !['REQUEST', 'INCIDENT'].includes(origin.kind)) throw new BadRequest('Origem de pendência inválida.', 422, 'lgpd_action_origin')
      }
      const details = Inventory.object(data.details)
      await this.reference(LgpdParticipant, details.assessment_responsible, company.id, trx)
      await this.reference(Department, details.department_id, company.id, trx)
      await this.references(LgpdParticipant, details.participants || [], company.id, trx)
      await this.references(LgpdActivity, details.affected_activities || [], company.id, trx)
      if (data.status === 'COMPLETED') {
        const evidence = item.id ? await LgpdDocument.query({ client: trx }).where('company_id', company.id).where('entity', 'records').where('entity_id', item.id).first() : null
        if (!evidence) throw new BadRequest('Salve o registro, anexe uma evidência e depois conclua.', 422, 'lgpd_evidence_required')
      }
      item.merge({ ...data, company_id: company.id, registered_by: item.registered_by || user.id, completed_at: data.status === 'COMPLETED' ? item.completed_at || DateTime.now().toSQL({ includeOffset: false }) : null })
      await item.save()
      await this.change('records', item, before, user, trx)
      return this.serialize(item)
    })
    return ctx.response.ok(result)
  }
  private async entity(entity: string, id: number, companyId: number) {
    const models = { activities: LgpdActivity, records: LgpdRecord, participants: LgpdParticipant, dpos: LgpdDpo }
    if (!Object.prototype.hasOwnProperty.call(models, entity)) throw new BadRequest('Registro inválido.', 422, 'lgpd_entity')
    return models[entity].query().where('id', id).where('company_id', companyId).firstOrFail()
  }
  public async history(ctx: HttpContextContract) {
    const { company } = await this.context(ctx)
    await this.entity(ctx.params.entity, Number(ctx.params.id), company.id)
    const rows = await LgpdChange.query().where('company_id', company.id).where('entity', ctx.params.entity).where('entity_id', ctx.params.id).orderBy('id', 'desc').paginate(Math.max(1, Number(ctx.request.input('page', 1)) || 1), 25)
    return ctx.response.ok(rows)
  }
  public async documents(ctx: HttpContextContract) {
    const { company } = await this.context(ctx)
    const query = LgpdDocument.query().where('company_id', company.id)
    if (ctx.request.input('entity')) {
      await this.entity(ctx.request.input('entity'), Number(ctx.request.input('entity_id')), company.id)
      query.where('entity', ctx.request.input('entity')).where('entity_id', ctx.request.input('entity_id'))
    }
    const rows = await query.orderBy('id', 'desc').paginate(Math.max(1, Number(ctx.request.input('page', 1)) || 1), 25)
    return ctx.response.ok({ meta: rows.getMeta(), data: rows.all().map(row => { const { stored_name, drive_file_id, drive_folder_id, ...safe } = row.serialize(); return safe }) })
  }
  public async upload(ctx: HttpContextContract) {
    const { company, user } = await this.context(ctx)
    const entity = ctx.request.input('entity')
    const entityId = Inventory.id(Number(ctx.request.input('entity_id')), 'registro', true)!
    await this.entity(entity, entityId, company.id)
    const description = Inventory.text(ctx.request.input('description'), 'descrição', true, 255)!
    const file = ctx.request.file('file', { size: '10mb', extnames: ['pdf', 'png', 'jpg', 'jpeg', 'txt', 'csv', 'docx', 'xlsx'] })
    if (!file || !file.isValid) throw new BadRequest('Arquivo inválido. Limite de 10 MB.', 422, 'lgpd_file')
    const stored = `${randomUUID()}.${file.extname}`
    const directory = Application.tmpPath('lgpd', String(company.id))
    await file.move(directory, { name: stored })
    if (file.state !== 'moved') throw new BadRequest('Não foi possível preparar o arquivo.', 422, 'lgpd_file_move')
    let driveFileId: string | undefined
    try {
      const parent = await sendCreateFolder('Digi3', company.cloud)
      const lgpdFolder = await sendCreateFolder('LGPD', company.cloud, parent)
      const folder = await sendCreateFolder(String(company.id), company.cloud, lgpdFolder)
      const mime = `${file.type || 'application'}/${file.subtype || 'octet-stream'}`
      const uploaded = await sendUploadFiles(folder, directory, stored, company.cloud, mime)
      driveFileId = uploaded?.data?.id
      if (!driveFileId) throw new BadRequest('O armazenamento não confirmou o envio do arquivo.', 422, 'lgpd_drive_upload')
      const result = await LgpdDocument.create({ company_id: company.id, entity, entity_id: entityId, description, original_name: file.clientName, stored_name: stored, drive_file_id: driveFileId, drive_folder_id: folder, mime_type: mime, size: file.size, uploaded_by: user.id })
      return ctx.response.created({ id: result.id, description: result.description })
    } catch (error) {
      if (driveFileId) await sendDeleteFile(driveFileId, company.cloud).catch(() => {})
      throw error
    } finally { await unlink(`${directory}/${stored}`).catch(() => {}) }
  }
  public async linkDocument(ctx: HttpContextContract) {
    const { company, user } = await this.context(ctx)
    const source = await LgpdDocument.query().where('company_id', company.id).where('id', ctx.params.id).firstOrFail()
    const body = ctx.request.all()
    const targetId = Inventory.id(body.entity_id, 'registro de destino', true)!
    await this.entity(body.entity, targetId, company.id)
    const item = await LgpdDocument.create({ company_id: company.id, entity: body.entity, entity_id: targetId, description: Inventory.text(body.description || source.description, 'descrição', true, 255)!, original_name: source.original_name, stored_name: source.stored_name, drive_file_id: source.drive_file_id, drive_folder_id: source.drive_folder_id, mime_type: source.mime_type, size: source.size, uploaded_by: user.id })
    return ctx.response.created({ id: item.id })
  }
  public async download(ctx: HttpContextContract) {
    const { company } = await this.context(ctx)
    const file = await LgpdDocument.query().where('company_id', company.id).where('id', ctx.params.id).firstOrFail()
    ctx.response.header('X-Content-Type-Options', 'nosniff')
    if (file.drive_file_id) {
      const buffer = await sendDownloadFileBuffer(file.drive_file_id, company.cloud)
      ctx.response.header('Content-Type', 'application/octet-stream')
      ctx.response.header('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.original_name)}`)
      return ctx.response.send(buffer)
    }
    return ctx.response.attachment(Application.makePath('storage', 'lgpd', String(company.id), file.stored_name), file.original_name)
  }
  public async overview(ctx: HttpContextContract) {
    const { company } = await this.context(ctx)
    const activities = await this.activityQuery(company.id, ctx.request)
    const query = LgpdRecord.query().where('company_id', company.id)
    if (ctx.request.input('department_id')) query.whereIn('activity_id', activities.map(row => row.id))
    if (ctx.request.input('from')) query.where('created_at', '>=', Inventory.date(ctx.request.input('from'), 'início')!)
    if (ctx.request.input('to')) query.where('created_at', '<', DateTime.fromISO(Inventory.date(ctx.request.input('to'), 'fim')!).plus({ days: 1 }).toSQL({ includeOffset: false })!)
    const records = await query
    const today = DateTime.local().toISODate()!
    const soon = DateTime.local().plus({ days: 7 }).toISODate()!
    const open = records.filter(row => !['COMPLETED', 'CANCELLED'].includes(row.status))
    const due = (row: LgpdRecord) => row.due_date ? String(row.due_date).slice(0, 10) : ''
    const changesQuery = LgpdChange.query().where('company_id', company.id).where('entity', 'activities')
    if (ctx.request.input('department_id')) changesQuery.whereIn('entity_id', activities.map(row => row.id))
    if (ctx.request.input('from')) changesQuery.where('created_at', '>=', Inventory.date(ctx.request.input('from'), 'início')!)
    if (ctx.request.input('to')) changesQuery.where('created_at', '<', DateTime.fromISO(Inventory.date(ctx.request.input('to'), 'fim')!).plus({ days: 1 }).toSQL({ includeOffset: false })!)
    return ctx.response.ok({ total: activities.length, draft: activities.filter(row => row.status === 'DRAFT').length, complete: activities.filter(row => row.status === 'COMPLETE').length, reviewed: activities.filter(row => row.status === 'REVIEWED').length, pending_review: activities.filter(row => row.status !== 'REVIEWED').length, requests: open.filter(row => row.kind === 'REQUEST').length, incidents: open.filter(row => row.kind === 'INCIDENT').length, overdue: open.filter(row => row.kind === 'ACTION' && due(row) && due(row) < today).length, upcoming: open.filter(row => row.kind === 'ACTION' && due(row) >= today && due(row) <= soon).length, by_department: activities.reduce((acc, row) => { acc[row.department_id || 0] = (acc[row.department_id || 0] || 0) + 1; return acc }, {}), by_status: activities.reduce((acc, row) => { acc[row.status] = (acc[row.status] || 0) + 1; return acc }, {}), recent_requests: records.filter(row => row.kind === 'REQUEST').slice(-5).reverse().map(row => this.serialize(row)), current_incidents: open.filter(row => row.kind === 'INCIDENT').slice(-5).reverse().map(row => this.serialize(row)), priority_actions: open.filter(row => row.kind === 'ACTION').sort((a, b) => due(a).localeCompare(due(b)) || ['URGENT', 'HIGH', 'NORMAL', 'LOW'].indexOf(a.priority) - ['URGENT', 'HIGH', 'NORMAL', 'LOW'].indexOf(b.priority)).slice(0, 10).map(row => this.serialize(row)), changes: await changesQuery.orderBy('id', 'desc').limit(10) })
  }
  public async export(ctx: HttpContextContract) {
    const { company } = await this.context(ctx)
    const type = ctx.request.input('type', 'activities')
    let rows: any[]
    if (type === 'activities') {
      rows = (await this.activityQuery(company.id, ctx.request)).map(row => this.serialize(row))
      const links = rows.length ? await LgpdParticipantActivity.query().where('company_id', company.id).whereIn('activity_id', rows.map(row => row.id)).where('active', true) : []
      for (const row of rows) row.participant_ids = links.filter(link => link.activity_id === row.id).map(link => link.participant_id)
    } else {
      if (!['REQUEST', 'INCIDENT', 'ACTION', 'TRAINING', 'history'].includes(type)) throw new BadRequest('Relatório inválido.', 422, 'lgpd_report')
      const query = type === 'history' ? LgpdChange.query().where('company_id', company.id) : LgpdRecord.query().where('company_id', company.id).where('kind', type)
      if (ctx.request.input('from')) query.where('created_at', '>=', Inventory.date(ctx.request.input('from'), 'início')!)
      if (ctx.request.input('to')) query.where('created_at', '<', DateTime.fromISO(Inventory.date(ctx.request.input('to'), 'fim')!).plus({ days: 1 }).toSQL({ includeOffset: false })!)
      if (ctx.request.input('department_id')) {
        const activities = await this.activityQuery(company.id, ctx.request)
        if (type === 'history') query.where('entity', 'activities').whereIn('entity_id', activities.map(row => row.id))
        else query.whereIn('activity_id', activities.map(row => row.id))
      }
      if (type !== 'history') {
        if (ctx.request.input('status')) query.where('status', ctx.request.input('status'))
        if (ctx.request.input('responsible_id')) query.where('responsible_id', ctx.request.input('responsible_id'))
      }
      rows = (await query.orderBy('id')).map(row => type === 'history' ? row.serialize() : this.serialize(row))
    }
    const [participants, departments] = await Promise.all([
      LgpdParticipant.query().where('company_id', company.id).preload('user', q => q.select('id', 'name')).preload('employee', q => q.select('id', 'name')),
      Department.query().where('company_id', company.id),
    ])
    const participantName = (id: number) => { const item = participants.find(p => p.id === id); return item?.name || item?.user?.name || item?.employee?.name || null }
    rows = rows.map(row => ({ ...row, ...(type === 'activities' ? { department_name: departments.find(d => d.id === row.department_id)?.name || null, participants: (row.participant_ids || []).map(id => ({ id, name: participantName(id) })) } : {}), ...(row.responsible_id ? { responsible_name: participantName(row.responsible_id) } : {}) }))
    const generated = DateTime.now().toISO()
    if (ctx.request.input('format') === 'csv') {
      const flatRows = rows.map(row => ({ ...row, ...(row.details && typeof row.details === 'object' ? Object.fromEntries(Object.entries(row.details).map(([key, value]) => [`details.${key}`, value])) : {}) }))
      const columns = [...new Set(['id', ...flatRows.flatMap(row => Object.keys(row))])].filter(key => key !== 'details')
      const cell = (value: any) => {
        let text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value)
        if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
        return `"${text.replace(/"/g, '""')}"`
      }
      const lines = [ ['Organização', 'ID organização', 'Gerado em', ...columns].map(cell).join(';'), ...flatRows.map(row => [company.name, company.id, generated, ...columns.map(key => row[key])].map(cell).join(';')) ]
      ctx.response.header('Content-Type', 'text/csv; charset=utf-8')
      ctx.response.header('Content-Disposition', `attachment; filename="lgpd-${type}.csv"`)
      return ctx.response.send('\uFEFF' + lines.join('\r\n'))
    }
    return ctx.response.ok({ organization: { id: company.id, name: company.name }, generated_at: generated, type, records: rows })
  }
}
