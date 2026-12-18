import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import { schema, rules } from '@ioc:Adonis/Core/Validator'
import BadRequest from 'App/Exceptions/BadRequestException'
import Company from 'App/Models/Company'
import User from 'App/Models/User'
import Employee from 'App/Models/Employee'
import JobRole from 'App/Models/JobRole'
import Department from 'App/Models/Department'
import LgpdSetting from 'App/Models/LgpdSetting'
import LgpdDpo from 'App/Models/LgpdDpo'
import LgpdParameter from 'App/Models/LgpdParameter'
import LgpdParticipant from 'App/Models/LgpdParticipant'
import LgpdActivity from 'App/Models/LgpdActivity'
import LgpdParticipantActivity from 'App/Models/LgpdParticipantActivity'
import { verifyPermission } from 'App/Services/util'
import AuditLogger from 'App/Services/Audit/AuditLogger'
import LgpdInventoryController from './LgpdInventoryController'
import Inventory from 'App/Services/Lgpd/LgpdInventoryService'
import Database from '@ioc:Adonis/Lucid/Database'

const categories = ['SERVICE', 'DOCUMENT_LOCATION', 'DATA_TYPE', 'SENSITIVE_DATA_TYPE', 'INCIDENT', 'ACTION_PLAN', 'NETWORK', 'STORAGE', 'SYSTEM', 'SECURITY', 'DATA_PROTECTION', 'INCIDENT_PREVENTION', 'LEGAL_SUPPLIER_MANAGEMENT', 'MONITORING', 'REPORT', 'PROCESSING_TYPE', 'RISK_SCALE']
const legalBases = ['CONSENT', 'LEGAL_OBLIGATION', 'PUBLIC_POLICY', 'RESEARCH', 'CONTRACT', 'LEGAL_CLAIMS', 'LIFE_PROTECTION', 'HEALTH_PROTECTION', 'LEGITIMATE_INTEREST', 'CREDIT_PROTECTION']
const sensitiveBases = ['CONSENT', 'LEGAL_OBLIGATION', 'PUBLIC_POLICY', 'RESEARCH', 'LEGAL_CLAIMS', 'LIFE_PROTECTION', 'HEALTH_PROTECTION', 'FRAUD_PREVENTION']
const models = { dpos: LgpdDpo, parameters: LgpdParameter, participants: LgpdParticipant, activities: LgpdActivity, links: LgpdParticipantActivity }

type Resource = keyof typeof models

export default class LgpdController {
  private async context(auth: HttpContextContract['auth']) {
    const user = await auth.use('api').authenticate()
    const permissions = auth.use('api').token?.meta.payload.permissions || []
    if (!verifyPermission(Boolean(user.superuser), permissions, 57)) throw new BadRequest('Sem permissão para o módulo LGPD.', 403, 'lgpd_forbidden')
    const company = await Company.findOrFail(user.companies_id)
    if (!company.module_lgpd) throw new BadRequest('Módulo LGPD desabilitado para esta empresa.', 403, 'lgpd_disabled')
    return { user, company }
  }

  private async saveDpo(ctx: HttpContextContract) {
    const { company, user } = await this.context(ctx.auth)
    const data: any = await this.validate('dpos', ctx.request, Boolean(ctx.params.id))
    await this.checkLinks('dpos', data, company.id)
    const item = await Database.transaction(async trx => {
      await Company.query({ client: trx }).where('id', company.id).forUpdate().firstOrFail()
      const record = ctx.params.id ? await LgpdDpo.query({ client: trx }).where('id', ctx.params.id).where('company_id', company.id).forUpdate().firstOrFail() : new LgpdDpo()
      record.useTransaction(trx)
      const active = data.active === undefined ? (record.$isPersisted ? record.active : true) : data.active
      if (active && (!record.$isPersisted || !record.active)) {
        const other = await LgpdDpo.query({ client: trx }).where('company_id', company.id).where('active', true).whereNot('id', record.id || 0).first()
        if (other) throw new BadRequest('Já existe encarregado ativo. Encerre a designação anterior antes de cadastrar outra.', 422, 'lgpd_dpo_active')
      }
      const start = data.start_date === undefined ? record.start_date : data.start_date
      const end = data.end_date === undefined ? record.end_date : data.end_date
      if (start && end && end < start) throw new BadRequest('O término não pode anteceder o início da designação.', 422, 'lgpd_dpo_dates')
      record.merge({ ...data, company_id: company.id, active })
      await record.save()
      return record
    })
    await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: ctx.params.id ? 'update' : 'create', entityTable: 'lgpd_dpos', entityId: item.id, changedFields: Object.keys(data) })
    return ctx.response.ok(item)
  }

  private thirdParty(value: any) {
    return JSON.stringify(Inventory.details(value, [
      { key: 'service', label: 'Serviço prestado' }, { key: 'access', label: 'Tipo de acesso' },
      { key: 'responsibilities', label: 'Responsabilidades' }, { key: 'has_contract', label: 'Existe contrato', type: 'boolean' },
    ]))
  }

  private model(resource: string) {
    if (!Object.prototype.hasOwnProperty.call(models, resource)) throw new BadRequest('Cadastro LGPD inválido.', 404, 'lgpd_resource')
    return models[resource as Resource]
  }

  private async validate(resource: string, request: HttpContextContract['request'], partial = false) {
    const text = (length = 255) => schema.string({ trim: true }, [rules.maxLength(length)])
    const optionalText = (length = 255) => schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(length)])
    const id = () => schema.number.nullableAndOptional([rules.unsigned()])
    const fields: any = {
      dpos: { name: text(120), email: schema.string({ trim: true }, [rules.email(), rules.maxLength(255)]), phone: optionalText(30), communication_channel: optionalText(255), user_id: id(), start_date: schema.date(), end_date: schema.date.nullableAndOptional(), active: schema.boolean.optional() },
      parameters: { category: schema.enum(categories), name: text(120), description: optionalText(), active: schema.boolean.optional() },
      participants: { user_id: id(), employee_id: id(), name: optionalText(120), type: schema.enum(['INTERNAL', 'THIRD_PARTY']), legal_role: schema.enum.nullableAndOptional(['CONTROLADOR', 'OPERADOR', 'CONTROLADOR_CONJUNTO', 'NAO_APLICAVEL', 'A_CLASSIFICAR']), job_role_id: id(), department_id: id(), active: schema.boolean.optional() },
      activities: { name: text(180), purpose: text(5000), legal_basis: schema.enum.nullableAndOptional(legalBases), sensitive_legal_basis: schema.enum.nullableAndOptional(sensitiveBases), data_subject_category: text(120), retention_rule: optionalText(5000), sharing_description: optionalText(5000), international_transfer: schema.boolean.optional(), active: schema.boolean.optional() },
      links: { participant_id: schema.number([rules.unsigned()]), activity_id: schema.number([rules.unsigned()]), service_id: id(), active: schema.boolean.optional() },
    }[resource]
    if (!fields) throw new BadRequest('Cadastro LGPD inválido.', 404, 'lgpd_resource')
    // Atualização parcial usa o mesmo contrato de campos, mas deixa os campos obrigatórios opcionais.
    if (partial) {
      return request.validate({ schema: schema.create({
        ...fields,
        ...(resource === 'dpos' ? { name: optionalText(120), email: schema.string.optional({ trim: true }, [rules.email()]), start_date: schema.date.optional() } : {}),
        ...(resource === 'parameters' ? { category: schema.enum.optional(categories), name: optionalText(120) } : {}),
        ...(resource === 'participants' ? { type: schema.enum.optional(['INTERNAL', 'THIRD_PARTY']) } : {}),
        ...(resource === 'activities' ? { name: optionalText(180), purpose: optionalText(5000), data_subject_category: optionalText(120) } : {}),
        ...(resource === 'links' ? { participant_id: schema.number.optional(), activity_id: schema.number.optional() } : {}),
      }) })
    }
    return request.validate({ schema: schema.create(fields) })
  }

  private async checkLinks(resource: string, data: any, companyId: number, current: any = {}) {
    if (data.user_id) {
      const user = await User.query().where('id', data.user_id).where('companies_id', companyId).first()
      if (!user) throw new BadRequest('Usuário não pertence à empresa.', 422, 'lgpd_user_company')
    }
    if (data.employee_id) {
      const query = Employee.query().where('id', data.employee_id).where('company_id', companyId)
      if (data.employee_id !== current.employee_id) query.where('active', true)
      const employee = await query.first()
      if (!employee) throw new BadRequest('Funcionário não pertence à empresa ou está inativo.', 422, 'lgpd_employee_company')
    }
    for (const [field, model] of [['job_role_id', JobRole], ['department_id', Department]] as const) {
      if (!data[field]) continue
      const query = model.query().where('id', data[field]).where('company_id', companyId)
      if (data[field] !== current[field]) query.where('active', true)
      const record = await query.first()
      if (!record) throw new BadRequest(`Cadastro ${field} inválido para esta empresa ou inativo.`, 422, 'lgpd_workforce_company')
    }
    for (const [field, category] of [['service_id', 'SERVICE']]) {
      if (!data[field]) continue
      const parameter = await LgpdParameter.query().where('id', data[field]).where('company_id', companyId).where('category', category).where('active', true).first()
      if (!parameter) throw new BadRequest(`Parâmetro ${field} inválido.`, 422, 'lgpd_parameter_company')
    }
    if (resource === 'links') {
      for (const [field, model] of [['participant_id', LgpdParticipant], ['activity_id', LgpdActivity]] as const) {
        if (!data[field]) continue
        const record = await model.query().where('id', data[field]).where('company_id', companyId).where('active', true).first()
        if (!record) throw new BadRequest(`Vínculo ${field} inválido.`, 422, 'lgpd_link_company')
      }
    }
  }

  public async settings({ auth, response }: HttpContextContract) {
    const { company } = await this.context(auth)
    const settings = await LgpdSetting.query().where('company_id', company.id).first()
    return response.ok({ enabled: company.module_lgpd, notes: settings?.notes || null, profile: settings?.profile || 'COMPANY', eligibility_notes: settings?.eligibility_notes || null })
  }

  public async saveSettings(ctx: HttpContextContract) {
    const { auth, request, response } = ctx
    const { company, user } = await this.context(auth)
    const { notes, profile, eligibility_notes } = await request.validate({ schema: schema.create({ notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]), profile: schema.enum.optional(['NOTARY', 'COMPANY']), eligibility_notes: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(5000)]) }) })
    const settings = await LgpdSetting.firstOrCreate({ company_id: company.id }, { company_id: company.id })
    settings.notes = notes || null
    if (profile !== undefined) settings.profile = profile
    if (eligibility_notes !== undefined) settings.eligibility_notes = eligibility_notes
    await settings.save()
    await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: 'update', entityTable: 'lgpd_settings', entityId: settings.id, changedFields: ['notes', ...(profile !== undefined ? ['profile'] : []), ...(eligibility_notes !== undefined ? ['eligibility_notes'] : [])] })
    return response.ok({ enabled: company.module_lgpd, notes: settings.notes, profile: settings.profile, eligibility_notes: settings.eligibility_notes })
  }

  public async users({ auth, response }: HttpContextContract) {
    const { company } = await this.context(auth)
    return response.ok(await User.query().select('id', 'name', 'email').where('companies_id', company.id).where('status', true).orderBy('name'))
  }

  public async employees({ auth, response }: HttpContextContract) {
    const { company } = await this.context(auth)
    return response.ok(await Employee.query().select('id', 'name', 'active').where('company_id', company.id).orderBy('name'))
  }

  public async index({ auth, params, request, response }: HttpContextContract) {
    const { company } = await this.context(auth)
    const model = this.model(params.resource)
    const query = model.query().where('company_id', company.id)
    if (params.resource === 'parameters') query.whereNotIn('category', ['JOB_ROLE', 'DEPARTMENT'])
    if (params.resource === 'parameters' && request.input('category')) query.where('category', request.input('category'))
    return response.ok(await query.orderBy('id', 'desc').limit(500))
  }

  public async store(ctx: HttpContextContract) {
    if (ctx.params.resource === 'activities') return new LgpdInventoryController().saveActivity(ctx)
    if (ctx.params.resource === 'dpos') return this.saveDpo(ctx)
    const { auth, params, request, response } = ctx
    const { company, user } = await this.context(auth)
    const model = this.model(params.resource)
    const data: any = await this.validate(params.resource, request)
    await this.checkLinks(params.resource, data, company.id)
    if (params.resource === 'participants') {
      if (data.type === 'INTERNAL' && Number(Boolean(data.user_id)) + Number(Boolean(data.employee_id)) !== 1) throw new BadRequest('Selecione um usuário ou funcionário interno.', 422, 'lgpd_internal_user')
      if (data.type === 'THIRD_PARTY' && (!data.name || data.user_id || data.employee_id)) throw new BadRequest('Informe o nome do terceiro sem vínculo interno.', 422, 'lgpd_third_party')
      if (data.user_id || data.employee_id) data.name = null
      if (request.input('third_party_details') !== undefined) data.third_party_details = this.thirdParty(request.input('third_party_details'))
    }
    const item = await model.create({ ...data, company_id: company.id } as any)
    await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: 'create', entityTable: model.table, entityId: item.id, changedFields: Object.keys(data) })
    return response.created(item)
  }

  public async update(ctx: HttpContextContract) {
    if (ctx.params.resource === 'activities') return new LgpdInventoryController().saveActivity(ctx)
    if (ctx.params.resource === 'dpos') return this.saveDpo(ctx)
    const { auth, params, request, response } = ctx
    const { company, user } = await this.context(auth)
    const model = this.model(params.resource)
    const query = model.query().where('id', params.id).where('company_id', company.id)
    if (params.resource === 'parameters') query.whereNotIn('category', ['JOB_ROLE', 'DEPARTMENT'])
    const item = await query.firstOrFail()
    const data: any = await this.validate(params.resource, request, true)
    await this.checkLinks(params.resource, data, company.id, item.$attributes)
    if (params.resource === 'participants') {
      const type = data.type || item.$attributes.type
      const userId = data.user_id === undefined ? item.$attributes.user_id : data.user_id
      const employeeId = data.employee_id === undefined ? item.$attributes.employee_id : data.employee_id
      const name = data.name === undefined ? item.$attributes.name : data.name
      if (type === 'INTERNAL' && Number(Boolean(userId)) + Number(Boolean(employeeId)) !== 1) throw new BadRequest('Selecione um usuário ou funcionário interno.', 422, 'lgpd_internal_user')
      if (type === 'THIRD_PARTY' && (!name || userId || employeeId)) throw new BadRequest('Informe o nome do terceiro sem vínculo interno.', 422, 'lgpd_third_party')
      if (userId || employeeId) data.name = null
      if (request.input('third_party_details') !== undefined) data.third_party_details = this.thirdParty(request.input('third_party_details'))
      data.fin_emp_id = null
    }
    item.merge(data)
    await item.save()
    await AuditLogger.record(ctx, { companiesId: company.id, userId: user.id, action: 'update', entityTable: model.table, entityId: item.id, changedFields: Object.keys(data) })
    return response.ok(item)
  }
}
