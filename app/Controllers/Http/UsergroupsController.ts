import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import BadRequestException from 'App/Exceptions/BadRequestException'
import Usergroup from 'App/Models/Usergroup'
import { verifyPermission } from 'App/Services/util'
import { schema, rules } from '@ioc:Adonis/Core/Validator'
export default class UsergroupsController {
  private ensureDigi3Superuser(authenticate: any) {
    if (!authenticate.superuser || Number(authenticate.companies_id) !== 1) {
      throw new BadRequestException('Acesso permitido somente ao superusuário da empresa Digi3', 403, 'usergroup_admin_forbidden')
    }
  }

  public async index({ auth, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()
    const permissions = auth.use('api').token?.meta.payload.permissions || []
    const canManageUsers = verifyPermission(Boolean(authenticate.superuser), permissions, 5)

    if (!canManageUsers) {
      throw new BadRequestException('Acesso permitido somente para usuários com permissão de cadastro de usuários', 403, 'user_permission_forbidden')
    }

    const { permissiongroup_id, companies_id, exact_scope } = request.only(['permissiongroup_id', 'companies_id', 'exact_scope'])
    const permissiongroupId = Number(permissiongroup_id)
    const companyId = Number(companies_id)
    const exactScope = exact_scope === '1'
    //const body = request.only(Usergroup.fillable)
    try {
      const data = await Usergroup.query()
        .if(!(authenticate.superuser && Number(authenticate.companies_id) === 1), query => {
          query.where(subQuery => {
            subQuery.whereNull('companies_id').orWhere('companies_id', authenticate.companies_id)
          })
        })
        .if(authenticate.superuser && Number(authenticate.companies_id) === 1 && Number.isInteger(companyId) && companyId > 0, query => {
          query.where(subQuery => {
            if (exactScope) subQuery.where('companies_id', companyId)
            else subQuery.whereNull('companies_id').orWhere('companies_id', companyId)
          })
        })
        .if(authenticate.superuser && Number(authenticate.companies_id) === 1 && exactScope && companies_id === 'generic', query => {
          query.whereNull('companies_id')
        })
        .if(!authenticate.superuser, query => {
          query.where('inactive', false)
            .where('available_for_user_creation', true)
        })
        .if(Number.isInteger(permissiongroupId) && permissiongroupId > 0, query => {
          query.whereHas('groupxpermission', subQuery => {
            subQuery.where('permissiongroup_id', permissiongroupId)
          })
        })
        .orderBy('name')
      return response.ok(data)

    } catch (error) {
      throw new BadRequestException('Erro ao buscar lançamentos', 401, error)
    }
  }

  public async store({ auth, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()
    this.ensureDigi3Superuser(authenticate)

    const body = await request.validate({
      schema: schema.create({
        name: schema.string({ trim: true }, [rules.maxLength(60)]),
        companies_id: schema.number.nullableAndOptional([rules.exists({ table: 'companies', column: 'id' })]),
        inactive: schema.boolean.optional(),
        available_for_user_creation: schema.boolean.optional(),
      }),
    })
    try {
      const data = await Usergroup.create(body)
      return response.status(201).send(data)

    } catch (error) {
      throw new BadRequestException('Erro ao criar grupo', 401, error)
    }
  }

  public async update({ auth, params, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()
    this.ensureDigi3Superuser(authenticate)

    const body = await request.validate({
      schema: schema.create({
        name: schema.string({ trim: true }, [rules.maxLength(60)]),
        companies_id: schema.number.nullableAndOptional([rules.exists({ table: 'companies', column: 'id' })]),
        inactive: schema.boolean.optional(),
        available_for_user_creation: schema.boolean.optional(),
      }),
    })
    const usergroup = await Usergroup.findOrFail(params.id)
    if (Object.prototype.hasOwnProperty.call(body, 'companies_id') &&
      Number(body.companies_id || 0) !== Number(usergroup.companies_id || 0)) {
      throw new BadRequestException('A empresa do grupo não pode ser alterada após a criação', 403, 'usergroup_company_scope_immutable')
    }
    try {
      const data = await usergroup.merge(body).save()
      return response.status(201).send(data)

    } catch (error) {
      throw new BadRequestException('Erro ao atualizar grupo', 401, error)
    }
  }
}
