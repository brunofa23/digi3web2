import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import { schema, rules } from '@ioc:Adonis/Core/Validator'
import BadRequest from 'App/Exceptions/BadRequestException'
import Employee from 'App/Models/Employee'
import JobRole from 'App/Models/JobRole'
import Department from 'App/Models/Department'
import { verifyPermission } from 'App/Services/util'
import AuditLogger from 'App/Services/Audit/AuditLogger'

const models = { employees: Employee, 'job-roles': JobRole, departments: Department }

// Cadastros compartilhados. O primeiro ponto de acesso é o módulo LGPD (permissão 57).
export default class WorkforceController {
  private async context({ auth, params }: HttpContextContract) {
    const user = await auth.use('api').authenticate()
    if (!verifyPermission(Boolean(user.superuser), auth.use('api').token?.meta.payload.permissions || [], 57)) {
      throw new BadRequest('Sem permissão para estes cadastros.', 403, 'workforce_forbidden')
    }
    if (!Object.prototype.hasOwnProperty.call(models, params.resource)) throw new BadRequest('Cadastro inválido.', 404, 'workforce_resource')
    return { user, model: models[params.resource as keyof typeof models] }
  }

  private async validate({ request, params }: HttpContextContract, companyId: number, id?: number) {
    const nameRules = [rules.maxLength(120)]
    const unique = (field: string) => rules.unique({ table: models[params.resource as keyof typeof models].table, column: field, where: { company_id: companyId }, ...(id ? { whereNot: { id } } : {}) })
    if (params.resource !== 'employees') nameRules.push(unique('name'))
    const data: any = await request.validate({ schema: schema.create({
      name: schema.string({ trim: true }, nameRules),
      active: schema.boolean.optional(),
      ...(params.resource === 'employees' ? {
        phone: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(30)]),
        email: schema.string.nullableAndOptional({ trim: true }, [rules.email(), rules.maxLength(255)]),
        cpf: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(14)]),
        rg: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(10)]),
      } : { description: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(255)]) }),
    }) })
    if (data.cpf) {
      if (!/^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(data.cpf)) throw new BadRequest('CPF inválido.', 422, 'employee_cpf')
      data.cpf = data.cpf.replace(/\D/g, '')
      let valid = !/^(\d)\1{10}$/.test(data.cpf)
      for (let size = 9; size <= 10; size++) {
        let sum = 0
        for (let index = 0; index < size; index++) sum += Number(data.cpf[index]) * (size + 1 - index)
        const digit = (sum * 10) % 11 % 10
        valid = valid && digit === Number(data.cpf[size])
      }
      if (!valid) throw new BadRequest('CPF inválido.', 422, 'employee_cpf')
      const duplicate = Employee.query().where('company_id', companyId).where('cpf', data.cpf)
      if (id) duplicate.whereNot('id', id)
      if (await duplicate.first()) throw new BadRequest('CPF já cadastrado nesta empresa.', 422, 'employee_cpf_duplicate')
    }
    return data
  }

  public async index(ctx: HttpContextContract) {
    const { user, model } = await this.context(ctx)
    return ctx.response.ok(await model.query().where('company_id', user.companies_id).orderBy('name'))
  }

  public async store(ctx: HttpContextContract) {
    const { user, model } = await this.context(ctx)
    const data = await this.validate(ctx, user.companies_id)
    const item = await model.create({ ...data, company_id: user.companies_id })
    await AuditLogger.record(ctx, { companiesId: user.companies_id, userId: user.id, action: 'create', entityTable: model.table, entityId: item.id, changedFields: Object.keys(data) })
    return ctx.response.created(item)
  }

  public async update(ctx: HttpContextContract) {
    const { user, model } = await this.context(ctx)
    const item = await model.query().where('company_id', user.companies_id).where('id', ctx.params.id).firstOrFail()
    const data = await this.validate(ctx, user.companies_id, item.id)
    item.merge(data)
    await item.save()
    await AuditLogger.record(ctx, { companiesId: user.companies_id, userId: user.id, action: 'update', entityTable: model.table, entityId: item.id, changedFields: Object.keys(data) })
    return ctx.response.ok(item)
  }
}
