import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import { schema, rules } from '@ioc:Adonis/Core/Validator'
import Database from '@ioc:Adonis/Lucid/Database'
import BadRequest from 'App/Exceptions/BadRequestException'
import Company from 'App/Models/Company'
import LgpdPeriod from 'App/Models/LgpdPeriod'
import LgpdEntry from 'App/Models/LgpdEntry'
import LgpdEntryEvent from 'App/Models/LgpdEntryEvent'
import LgpdEntryMeeting from 'App/Models/LgpdEntryMeeting'
import LgpdEntryParameter from 'App/Models/LgpdEntryParameter'
import LgpdParameter from 'App/Models/LgpdParameter'
import LgpdPeriodService from 'App/Services/Lgpd/LgpdPeriodService'
import AuditLogger from 'App/Services/Audit/AuditLogger'
import { verifyPermission } from 'App/Services/util'
import { DateTime } from 'luxon'

const selectionCategories = ['DOCUMENT_LOCATION', 'DATA_TYPE', 'SENSITIVE_DATA_TYPE', 'INCIDENT', 'ACTION_PLAN', 'PROCESSING_TYPE', 'RISK_SCALE', 'NETWORK', 'STORAGE', 'SYSTEM', 'SECURITY', 'DATA_PROTECTION', 'INCIDENT_PREVENTION', 'LEGAL_SUPPLIER_MANAGEMENT', 'MONITORING', 'REPORT']

export default class LgpdPeriodsController {
  private async context(auth: HttpContextContract['auth']) {
    const user = await auth.use('api').authenticate()
    const permissions = auth.use('api').token?.meta.payload.permissions || []
    if (!verifyPermission(Boolean(user.superuser), permissions, 57)) throw new BadRequest('Sem permissão para o módulo LGPD.', 403, 'lgpd_forbidden')
    const company = await Company.findOrFail(user.companies_id)
    if (!company.module_lgpd) throw new BadRequest('Módulo LGPD desabilitado para esta empresa.', 403, 'lgpd_disabled')
    return { user, company }
  }

  private async period(id: number, companyId: number) {
    return LgpdPeriod.query().where('id', id).where('company_id', companyId).firstOrFail()
  }

  private async entry(id: number, companyId: number) {
    const entry = await LgpdEntry.query().where('id', id).whereHas('period', query => query.where('company_id', companyId)).firstOrFail()
    const period = await this.period(entry.period_id, companyId)
    return { entry, period }
  }

  public async index({ auth, response }: HttpContextContract) {
    const { company } = await this.context(auth)
    return response.ok(await LgpdPeriod.query().where('company_id', company.id).orderBy('year', 'desc').orderBy('month', 'desc'))
  }

  public async open(ctx: HttpContextContract) {
    const { auth, request, response } = ctx
    const { user, company } = await this.context(auth)
    const body = await request.validate({ schema: schema.create({
      month: schema.number([rules.range(1, 12)]),
      year: schema.number([rules.range(2000, 2100)]),
      dpo_id: schema.number([rules.unsigned()]),
    }) })
    if (!Number.isInteger(body.month) || !Number.isInteger(body.year)) throw new BadRequest('Mês e ano devem ser inteiros.', 422, 'lgpd_period_date')
    const result = await LgpdPeriodService.open(company.id, body.month, body.year, body.dpo_id)
    if (result.created) await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: 'create', entityTable: 'lgpd_periods', entityId: result.period.id, metadata: { month: body.month, year: body.year, imported: result.imported } })
    return response.status(result.created ? 201 : 200).send(result)
  }

  public async importParticipants(ctx: HttpContextContract) {
    const { auth, params, response } = ctx
    const { user, company } = await this.context(auth)
    const result = await LgpdPeriodService.import(Number(params.id), company.id)
    await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: 'import', entityTable: 'lgpd_periods', entityId: result.period.id, metadata: { imported: result.imported } })
    return response.ok(result)
  }

  public async copyPrevious(ctx: HttpContextContract) {
    const { auth, params, response } = ctx
    const { user, company } = await this.context(auth)
    const result = await LgpdPeriodService.copyPrevious(Number(params.id), company.id)
    await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: 'copy_previous', entityTable: 'lgpd_periods', entityId: result.period.id, metadata: { copied: result.copied } })
    return response.ok(result)
  }

  public async entries({ auth, params, request, response }: HttpContextContract) {
    const { company } = await this.context(auth)
    const period = await this.period(Number(params.id), company.id)
    const page = Math.max(1, Number(request.input('page', 1)) || 1)
    const rows = await LgpdEntry.query().where('period_id', period.id)
      .preload('meetings', query => query.orderBy('meeting_date').orderBy('meeting_time').orderBy('id')).preload('parameters').preload('events', query => query.orderBy('event_date'))
      .orderBy('participant_name').orderBy('activity_name').paginate(page, 50)
    if (period.status !== 'CLOSED') await LgpdPeriodService.fillParticipantDetails(rows.all(), company.id)
    return response.ok({ period, entries: rows.serialize() })
  }

  public async updateEntry(ctx: HttpContextContract) {
    const { auth, params, request, response } = ctx
    const { user, company } = await this.context(auth)
    const body = await request.validate({ schema: schema.create({
      collection_frequency: schema.enum.nullableAndOptional(['A-DIÁRIA', 'B-SEMANAL', 'C-MENSAL', 'D-ANUAL', 'E-SOB']),
      document_locations: schema.array.optional([rules.maxLength(6)]).members(schema.enum(['ARQUIVO', 'DIGITAL', 'EXTERNO', 'FÍSICO', 'NUVEM', 'SERVIDOR'])),
      physical_document: schema.boolean.optional(),
      digital_document: schema.boolean.optional(),
      retention_type: schema.enum.optional(['PERMANENT', 'TEMPORARY', 'UNDEFINED']),
      sensitive_data_status: schema.enum.optional(['NOT_APPLICABLE', 'LEGAL_BASIS_IDENTIFIED', 'PENDING_REVIEW', 'POSSIBLE_IRREGULARITY']),
      meeting_course: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(1000)]),
      legal_supplier_notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]),
      monitoring_notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]),
      incident_prevention_notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]),
      data_protection_notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]),
      action_plan_notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]),
      incident_notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]),
      security_notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]),
      collection_notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]),
      notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]),
      meetings: schema.array.optional([rules.maxLength(100)]).members(schema.object().members({
        description: schema.string({ trim: true }, [rules.maxLength(1000)]),
        meeting_date: schema.date({ format: 'yyyy-MM-dd' }),
        meeting_time: schema.string({ trim: true }, [rules.regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)]),
      })),
      parameter_ids: schema.array.optional().members(schema.number([rules.unsigned()])),
    }) })
    const { entry, period } = await this.entry(Number(params.id), company.id)
    if (period.status === 'CLOSED') throw new BadRequest('Competência fechada.', 409, 'lgpd_period_closed')
    const ids = body.parameter_ids === undefined ? undefined : [...new Set(body.parameter_ids)]
    if (ids?.length) {
      const permitted = await LgpdParameter.query().where('company_id', company.id).whereIn('category', selectionCategories).whereIn('id', ids)
      if (permitted.filter(item => item.category === 'RISK_SCALE').length > 1) throw new BadRequest('Selecione apenas uma escala de risco por registro.', 422, 'lgpd_risk_scale_multiple')
      const previous = await LgpdEntryParameter.query().where('entry_id', entry.id).whereIn('parameter_id', ids)
      const previousIds = new Set(previous.map(item => item.parameter_id))
      if (permitted.length !== ids.length || permitted.some(item => !item.active && !previousIds.has(item.id))) {
        throw new BadRequest('Parâmetro inválido para esta empresa ou categoria.', 422, 'lgpd_entry_parameter')
      }
    }
    await Database.transaction(async trx => {
      const locked = await LgpdEntry.query({ client: trx }).where('id', entry.id).forUpdate().firstOrFail()
      locked.merge({
        ...(body.collection_frequency !== undefined ? { collection_frequency: body.collection_frequency } : {}),
        ...(body.document_locations !== undefined ? { document_locations: JSON.stringify([...new Set(body.document_locations)]), physical_document: body.document_locations.includes('FÍSICO'), digital_document: body.document_locations.includes('DIGITAL') } : {}),
        ...(body.document_locations === undefined && body.physical_document !== undefined ? { physical_document: body.physical_document } : {}),
        ...(body.document_locations === undefined && body.digital_document !== undefined ? { digital_document: body.digital_document } : {}),
        ...(body.retention_type !== undefined ? { retention_type: body.retention_type } : {}),
        ...(body.sensitive_data_status !== undefined ? { sensitive_data_status: body.sensitive_data_status } : {}),
        ...(body.meeting_course !== undefined ? { meeting_course: body.meeting_course } : {}),
        ...(body.legal_supplier_notes !== undefined ? { legal_supplier_notes: body.legal_supplier_notes } : {}),
        ...(body.monitoring_notes !== undefined ? { monitoring_notes: body.monitoring_notes } : {}),
        ...(body.incident_prevention_notes !== undefined ? { incident_prevention_notes: body.incident_prevention_notes } : {}),
        ...(body.data_protection_notes !== undefined ? { data_protection_notes: body.data_protection_notes } : {}),
        ...(body.action_plan_notes !== undefined ? { action_plan_notes: body.action_plan_notes } : {}),
        ...(body.incident_notes !== undefined ? { incident_notes: body.incident_notes } : {}),
        ...(body.security_notes !== undefined ? { security_notes: body.security_notes } : {}),
        ...(body.collection_notes !== undefined ? { collection_notes: body.collection_notes } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
        reviewed_by: null, reviewed_at: null,
      })
      await LgpdPeriodService.fillParticipantDetails([locked], company.id, trx)
      // Uma seleção isolada não representa documentação substantiva do tratamento.
      locked.status = locked.collection_notes?.trim() && locked.retention_type !== 'UNDEFINED' && (locked.physical_document || locked.digital_document || (locked.document_locations && JSON.parse(locked.document_locations).length)) ? 'COMPLETED' : 'PENDING'
      await locked.save()
      if (body.meetings !== undefined) {
        await LgpdEntryMeeting.query({ client: trx }).where('entry_id', entry.id).delete()
        if (body.meetings.length) await LgpdEntryMeeting.createMany(body.meetings.map(item => ({ ...item, entry_id: entry.id })), { client: trx })
      }
      if (ids !== undefined) {
        await LgpdEntryParameter.query({ client: trx }).where('entry_id', entry.id).delete()
        if (ids.length) await trx.table('lgpd_entry_parameters').insert(ids.map(parameterId => ({ entry_id: entry.id, parameter_id: parameterId, created_at: new Date(), updated_at: new Date() })))
      }
    })
    await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: 'update', entityTable: 'lgpd_entries', entityId: entry.id, changedFields: Object.keys(body) })
    return response.ok(await LgpdEntry.query().where('id', entry.id).preload('meetings', query => query.orderBy('meeting_date').orderBy('meeting_time').orderBy('id')).preload('parameters').preload('events').firstOrFail())
  }

  public async reviewEntry(ctx: HttpContextContract) {
    const { auth, params, response } = ctx
    const { user, company } = await this.context(auth)
    const { entry, period } = await this.entry(Number(params.id), company.id)
    if (period.status === 'CLOSED') throw new BadRequest('Competência fechada.', 409, 'lgpd_period_closed')
    if (entry.status === 'PENDING') throw new BadRequest('Preencha o registro antes de revisar.', 422, 'lgpd_entry_pending')
    await LgpdPeriodService.fillParticipantDetails([entry], company.id)
    entry.merge({ status: 'REVIEWED', reviewed_by: user.id, reviewed_at: DateTime.now() })
    await entry.save()
    await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: 'review', entityTable: 'lgpd_entries', entityId: entry.id })
    return response.ok(entry)
  }

  public async addEvent(ctx: HttpContextContract) {
    const { auth, params, request, response } = ctx
    const { user, company } = await this.context(auth)
    const body = await request.validate({ schema: schema.create({
      type: schema.enum(['COLLECTION', 'CHANGE', 'REVIEW']),
      event_date: schema.date(),
      description: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(1000)]),
    }) })
    const { entry, period } = await this.entry(Number(params.id), company.id)
    if (period.status === 'CLOSED') throw new BadRequest('Competência fechada.', 409, 'lgpd_period_closed')
    if (body.event_date.month !== period.month || body.event_date.year !== period.year) throw new BadRequest('A data deve pertencer à competência.', 422, 'lgpd_event_period')
    const event = await LgpdEntryEvent.create({ entry_id: entry.id, ...body })
    if (entry.status === 'REVIEWED') { entry.merge({ status: 'COMPLETED', reviewed_by: null, reviewed_at: null }); await entry.save() }
    await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: 'create', entityTable: 'lgpd_entry_events', entityId: event.id, metadata: { entry_id: entry.id, type: event.type } })
    return response.created(event)
  }

  public async deleteEvent(ctx: HttpContextContract) {
    const { auth, params, response } = ctx
    const { user, company } = await this.context(auth)
    const { entry, period } = await this.entry(Number(params.id), company.id)
    if (period.status === 'CLOSED') throw new BadRequest('Competência fechada.', 409, 'lgpd_period_closed')
    const event = await LgpdEntryEvent.query().where('id', params.eventId).where('entry_id', entry.id).firstOrFail()
    await event.delete()
    if (entry.status === 'REVIEWED') { entry.merge({ status: 'COMPLETED', reviewed_by: null, reviewed_at: null }); await entry.save() }
    await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: 'delete', entityTable: 'lgpd_entry_events', entityId: event.id, metadata: { entry_id: entry.id } })
    return response.noContent()
  }
}
