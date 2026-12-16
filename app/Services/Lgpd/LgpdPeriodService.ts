import Database from '@ioc:Adonis/Lucid/Database'
import BadRequest from 'App/Exceptions/BadRequestException'
import Company from 'App/Models/Company'
import LgpdDpo from 'App/Models/LgpdDpo'
import LgpdPeriod from 'App/Models/LgpdPeriod'
import LgpdEntry from 'App/Models/LgpdEntry'
import JobRole from 'App/Models/JobRole'
import Department from 'App/Models/Department'
import LgpdParameter from 'App/Models/LgpdParameter'
import LgpdParticipantActivity from 'App/Models/LgpdParticipantActivity'
import LgpdEntryParameter from 'App/Models/LgpdEntryParameter'

const copyCategories = ['DATA_TYPE', 'SENSITIVE_DATA_TYPE', 'PROCESSING_TYPE', 'RISK_SCALE', 'NETWORK', 'STORAGE', 'SYSTEM', 'SECURITY', 'DATA_PROTECTION', 'INCIDENT_PREVENTION', 'LEGAL_SUPPLIER_MANAGEMENT', 'MONITORING']

export default class LgpdPeriodService {
  public static async fillParticipantDetails(entries: LgpdEntry[], companyId: number, trx?: any) {
    if (!entries.length) return
    const links = await LgpdParticipantActivity.query({ client: trx })
      .where('company_id', companyId).whereIn('id', entries.map(entry => entry.participant_activity_id))
      .preload('participant', query => query.where('company_id', companyId))
    const jobIds = links.map(link => link.participant?.job_role_id).filter(Boolean) as number[]
    const departmentIds = links.map(link => link.participant?.department_id).filter(Boolean) as number[]
    const jobs = jobIds.length ? await JobRole.query({ client: trx }).where('company_id', companyId).whereIn('id', jobIds) : []
    const departments = departmentIds.length ? await Department.query({ client: trx }).where('company_id', companyId).whereIn('id', departmentIds) : []
    const jobNames = new Map(jobs.map(item => [item.id, item.name]))
    const departmentNames = new Map(departments.map(item => [item.id, item.name]))
    const participants = new Map(links.map(link => [link.id, link.participant]))
    for (const entry of entries) {
      const participant = participants.get(entry.participant_activity_id)
      if (!participant) continue
      entry.job_role_name = jobNames.get(participant.job_role_id || 0) || null
      entry.department_name = departmentNames.get(participant.department_id || 0) || null
    }
  }

  public static async importParticipants(period: LgpdPeriod, trx: any) {
    const links = await LgpdParticipantActivity.query({ client: trx })
      .where('company_id', period.company_id).where('active', true)
      .whereHas('participant', query => query.where('company_id', period.company_id).where('active', true))
      .whereHas('activity', query => query.where('company_id', period.company_id).where('active', true))
      .preload('participant', query => query.preload('user').preload('employee'))
      .preload('activity')
    const existing = await LgpdEntry.query({ client: trx }).where('period_id', period.id).select('participant_activity_id')
    const existingIds = new Set(existing.map(item => item.participant_activity_id))
    const jobIds = links.map(link => link.participant.job_role_id).filter(Boolean) as number[]
    const departmentIds = links.map(link => link.participant.department_id).filter(Boolean) as number[]
    const jobs = jobIds.length ? await JobRole.query({ client: trx }).where('company_id', period.company_id).whereIn('id', jobIds) : []
    const departments = departmentIds.length ? await Department.query({ client: trx }).where('company_id', period.company_id).whereIn('id', departmentIds) : []
    const jobNames = new Map(jobs.map(item => [item.id, item.name]))
    const departmentNames = new Map(departments.map(item => [item.id, item.name]))
    const rows = links.filter(link => !existingIds.has(link.id)).map(link => ({
      period_id: period.id,
      participant_activity_id: link.id,
      participant_name: link.participant.name || link.participant.user?.name || link.participant.employee?.name || `Participante ${link.participant.id}`,
      participant_type: link.participant.type,
      activity_name: link.activity.name || `Atividade ${link.activity.id}`,
      job_role_name: jobNames.get(link.participant.job_role_id || 0) || null,
      department_name: departmentNames.get(link.participant.department_id || 0) || null,
      physical_document: false,
      digital_document: false,
      retention_type: 'UNDEFINED',
      sensitive_data_status: 'PENDING_REVIEW',
      status: 'PENDING',
      created_at: new Date(),
      updated_at: new Date(),
    }))
    if (rows.length) await trx.table('lgpd_entries').insert(rows)
    return rows.length
  }

  public static async open(companyId: number, month: number, year: number, dpoId: number) {
    return Database.transaction(async trx => {
      await Company.query({ client: trx }).where('id', companyId).forUpdate().firstOrFail()
      let period = await LgpdPeriod.query({ client: trx }).where('company_id', companyId).where('month', month).where('year', year).first()
      if (period) return { period, created: false, imported: 0 }
      const dpo = await LgpdDpo.query({ client: trx }).where('id', dpoId).where('company_id', companyId).where('active', true).first()
      if (!dpo) throw new BadRequest('Encarregado inválido para esta empresa.', 422, 'lgpd_dpo_company')
      period = await LgpdPeriod.create({ company_id: companyId, month, year, dpo_id: dpoId, status: 'OPEN' }, { client: trx })
      const imported = await this.importParticipants(period, trx)
      return { period, created: true, imported }
    })
  }

  public static async import(periodId: number, companyId: number) {
    return Database.transaction(async trx => {
      const period = await LgpdPeriod.query({ client: trx }).where('id', periodId).where('company_id', companyId).forUpdate().firstOrFail()
      if (period.status === 'CLOSED') throw new BadRequest('Competência fechada.', 409, 'lgpd_period_closed')
      return { period, imported: await this.importParticipants(period, trx) }
    })
  }

  public static async copyPrevious(periodId: number, companyId: number) {
    return Database.transaction(async trx => {
      const period = await LgpdPeriod.query({ client: trx }).where('id', periodId).where('company_id', companyId).forUpdate().firstOrFail()
      if (period.status === 'CLOSED') throw new BadRequest('Competência fechada.', 409, 'lgpd_period_closed')
      const previousMonth = period.month === 1 ? 12 : period.month - 1
      const previousYear = period.month === 1 ? period.year - 1 : period.year
      const previous = await LgpdPeriod.query({ client: trx }).where('company_id', companyId).where('month', previousMonth).where('year', previousYear).first()
      if (!previous) throw new BadRequest('Competência anterior não encontrada.', 422, 'lgpd_previous_missing')
      const currentRows = await LgpdEntry.query({ client: trx }).where('period_id', period.id)
      const previousRows = await LgpdEntry.query({ client: trx }).where('period_id', previous.id)
      const previousByLink = new Map(previousRows.map(item => [item.participant_activity_id, item]))
      const previousIds = previousRows.map(item => item.id)
      const selections = previousIds.length ? await LgpdEntryParameter.query({ client: trx }).whereIn('entry_id', previousIds) : []
      const parameterIds = selections.map(item => item.parameter_id)
      const parameters = parameterIds.length ? await LgpdParameter.query({ client: trx }).whereIn('id', parameterIds).where('company_id', companyId).whereIn('category', copyCategories).where('active', true) : []
      const permittedIds = new Set(parameters.map(item => item.id))
      const byEntry = new Map<number, number[]>()
      for (const selection of selections) if (permittedIds.has(selection.parameter_id)) byEntry.set(selection.entry_id, [...(byEntry.get(selection.entry_id) || []), selection.parameter_id])
      let copied = 0
      for (const row of currentRows) {
        const source = previousByLink.get(row.participant_activity_id)
        if (!source || row.status !== 'PENDING') continue
        const existingSelections = await LgpdEntryParameter.query({ client: trx }).where('entry_id', row.id).first()
        if (existingSelections || row.physical_document || row.digital_document || row.retention_type !== 'UNDEFINED') continue
        row.merge({ physical_document: source.physical_document, digital_document: source.digital_document, retention_type: source.retention_type, sensitive_data_status: 'PENDING_REVIEW', status: 'PENDING' })
        await row.save()
        const ids = byEntry.get(source.id) || []
        if (ids.length) await trx.table('lgpd_entry_parameters').insert(ids.map(parameterId => ({ entry_id: row.id, parameter_id: parameterId, created_at: new Date(), updated_at: new Date() })))
        copied++
      }
      return { period, copied }
    })
  }
}
