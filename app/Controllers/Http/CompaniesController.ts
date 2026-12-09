import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import BadRequest from 'App/Exceptions/BadRequestException'
import Company from 'App/Models/Company'
import Database from '@ioc:Adonis/Lucid/Database'
import { schema, rules } from '@ioc:Adonis/Core/Validator'
import Entity from 'App/Models/Entity'
import validations from 'App/Services/Validations/validations'
import CompanyValidator from 'App/Validators/CompanyValidator'
import { sendSearchOrCreateFolder } from "App/Services/googleDrive/googledrive"

//const authorize = require('App/Services/googleDrive/googledrive')

export default class CompaniesController {
  private ensureDigi3Superuser(authenticate: any) {
    if (!authenticate.superuser || Number(authenticate.companies_id) !== 1) {
      throw new BadRequest('Acesso permitido somente ao superusuário da empresa Digi3', 403, 'company_admin_forbidden')
    }
  }

  private validateUploadLimit(value: number | null | undefined) {
    if (value !== null && value !== undefined && (value < 0 || value > 150)) {
      throw new BadRequest(
        'O limite de upload deve ser 0 ou um valor entre 1 MB e 150 MB.',
        422,
        'company_error_upload_limit'
      )
    }
  }
  private validateIssqnRate(value: number | null | undefined) {
    if (value !== null && value !== undefined &&
      Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) {
      throw new BadRequest('A alíquota ISSQN deve ter no máximo duas casas decimais.', 422, 'company_issqn_precision')
    }
  }
  private async recalculateActIssqn(companyId: number, rate: number, trx: any) {
    await trx.rawQuery(
      `UPDATE emoluments
       SET issqn_amount = IF(do_not_withhold_issqn, 0, ROUND(emolument_amount * ? / 100, 2)),
           price = emolument_amount + recompe_amount + tfj_amount + IF(do_not_withhold_issqn, 0, ROUND(emolument_amount * ? / 100, 2))
       WHERE companies_id = ? AND type = 'ATO'`,
      [rate, rate, companyId]
    )
  }

  public async currentIssqn({ auth, response }: HttpContextContract) {
    const user = await auth.use('api').authenticate()
    const company = await Company.findOrFail(user.companies_id)
    return response.ok({ issqn: company.issqn })
  }

  public async updateCurrentIssqn({ auth, request, response }: HttpContextContract) {
    const user = await auth.use('api').authenticate()
    const { issqn } = await request.validate({ schema: schema.create({
      issqn: schema.number([rules.range(0, 100)]),
    }) })
    this.validateIssqnRate(issqn)

    await Database.transaction(async (trx) => {
      const company = await Company.query({ client: trx })
        .where('id', user.companies_id).forUpdate().firstOrFail()
      company.issqn = issqn
      await company.save()
      await this.recalculateActIssqn(company.id, issqn, trx)
    })

    return response.ok({ issqn })
  }
  private async validateFinEntityLink(authenticate: any, finEntityId?: number | null, companyId?: number) {
    if (!finEntityId) return

    const entity = await Entity
      .query()
      .where('id', finEntityId)
      .where('companies_id', authenticate.companies_id)
      .first()

    if (!entity) {
      throw new BadRequest('Entidade financeira inválida para a empresa logada', 400, 'company_error_fin_entity')
    }

    const linkedCompany = await Company
      .query()
      .where('fin_entity_id', finEntityId)
      .if(companyId, query => {
        query.andWhereNot('id', companyId!)
      })
      .first()

    if (linkedCompany) {
      throw new BadRequest('Entidade financeira já vinculada a outra empresa', 400, 'company_error_fin_entity_linked')
    }
  }

  public async index({ auth, response, request }: HttpContextContract) {

    const authenticate = await auth.use('api').authenticate()
    this.ensureDigi3Superuser(authenticate)

    const { status, cloud } = request.only(['status', 'cloud'])
    const cloudFilter = cloud !== undefined && cloud !== null && cloud !== '' ? Number(cloud) : null

    if (cloudFilter !== null && !Number.isFinite(cloudFilter)) {
      throw new BadRequest('Filtro de nuvem inválido', 400, 'company_error_cloud_filter')
    }

    try {
      const data = await Company
        .query()
        .preload('typebooks')
        .preload('situations')
        .preload('finentity')
        .withCount('attachments', (attachmentsQuery) => {
          attachmentsQuery.whereNull('deleted_at')
        })
        .if(status !== undefined && status !== null && status !== '', query => {
          query.where('status', status)
        })
        .if(cloud !== undefined && cloud !== null && cloud !== '', query => {
          query.where('cloud', cloudFilter!)
        })

      return response.status(200).send(data)
    } catch (error) {
      throw new BadRequest('Bad Request', 401, 'erro')
    }

  }


  //inserir
  public async store({ auth, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()
    this.ensureDigi3Superuser(authenticate)
    const body = await request.validate(CompanyValidator)
    const { situation_ids: situationIds, ...companyPayload } = body
    this.validateIssqnRate(companyPayload.issqn)
    this.validateUploadLimit(companyPayload.max_upload_size_mb)
    await this.validateFinEntityLink(authenticate, companyPayload.fin_entity_id)
    const companyByName = await Company.findBy('name', companyPayload.name)

    if (companyByName) {
      let errorValidation: any = await new validations('company_error_101')
      throw new BadRequest(errorValidation['messages'], errorValidation.status, errorValidation.code)
    }


    const companyByShortname = await Company.findBy('shortname', companyPayload.shortname)
    if (companyByShortname) {
      let errorValidation: any = await new validations('company_error_102')
      throw new BadRequest(errorValidation.messages, errorValidation.status, errorValidation.code)
    }
    try {
      const data = await Company.create(companyPayload as any)
      await data.related('situations').sync(situationIds || [])
      await data.load('situations')
      await data.load('finentity')
      let parent = await sendSearchOrCreateFolder(data.foldername, data.cloud)
      let successValidation: any = await new validations('company_success_100')
      return response.status(201).send({ data, idfoder: parent, successValidation: successValidation.code })

    } catch (error) {
      throw new BadRequest('Bad Request', 401)
    }

  }


  //retorna um registro
  public async show({ auth, params, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()

    this.ensureDigi3Superuser(authenticate)

    const data = await Company
      .query()
      .preload('situations')
      .preload('finentity')
      .where('id', params.id)
      .first()
    return response.send(data)
  }

  //patch ou put
  public async update({ auth, request, response }: HttpContextContract) {

    const authenticate = await auth.use('api').authenticate()
    this.ensureDigi3Superuser(authenticate)

    const companyId = Number(request.param('id'))
    if (!companyId) {
      throw new BadRequest('Empresa inválida', 400, 'company_error_update')
    }

    const body = await request.validate(CompanyValidator)
    this.validateIssqnRate(body.issqn)
    const situationIds = body.situation_ids || []
    this.validateUploadLimit(body.max_upload_size_mb)
    const data = await Company.findOrFail(companyId)
    const nextIssqn = body.issqn === undefined ? data.issqn : body.issqn
    if (body.issqn === null && data.issqn !== null) {
      throw new BadRequest('Informe 0% para zerar a alíquota ISSQN.', 422, 'company_issqn_required')
    }
    const issqnChanged = (nextIssqn === null) !== (data.issqn === null) ||
      (nextIssqn !== null && Number(nextIssqn) !== Number(data.issqn))
    await this.validateFinEntityLink(authenticate, body.fin_entity_id, companyId)

    if (body.name !== data.name) {
      const companyByName = await Company.query()
        .where('name', body.name)
        .andWhereNot('id', companyId)
        .first()

      if (companyByName) {
        let errorValidation: any = await new validations('company_error_101')
        throw new BadRequest(errorValidation.messages, errorValidation.status, errorValidation.code)
      }
    }

    if (body.shortname !== data.shortname) {
      const companyByShortname = await Company.query()
        .where('shortname', body.shortname)
        .andWhereNot('id', companyId)
        .first()

      if (companyByShortname) {
        let errorValidation: any = await new validations('company_error_102')
        throw new BadRequest(errorValidation.messages, errorValidation.status, errorValidation.code)
      }
    }

    data.merge({
      name: body.name,
      shortname: body.shortname,
      address: body.address,
      number: body.number,
      complement: body.complement,
      postalcode: body.postalcode,
      district: body.district,
      city: body.city,
      state: body.state,
      cnpj: body.cnpj,
      responsablename: body.responsablename,
      phoneresponsable: body.phoneresponsable,
      email: body.email,
      status: body.status,
      issqn: nextIssqn,
      cloud: body.cloud,
      use_device_control: body.use_device_control || false,
      use_device_cookie_control: body.use_device_cookie_control || false,
      module_books: body.module_books || false,
      module_financial: body.module_financial || false,
      module_lgpd: body.module_lgpd || false,
      module_order_certificates: body.module_order_certificates || false,
      obs: body.obs || '',
      licence_value: body.licence_value || null,
      due_date: body.due_date || null,
      fin_entity_id: body.fin_entity_id || null,
      max_upload_size_mb: body.max_upload_size_mb ?? null,
    })

    await Database.transaction(async (trx) => {
      data.useTransaction(trx)
      await data.save()
      if (issqnChanged && nextIssqn !== null) {
        await this.recalculateActIssqn(companyId, Number(nextIssqn), trx)
      }
      await data.related('situations').sync(situationIds, true, trx)
    })
    const updatedData = await Company.query()
      .where('id', companyId).preload('situations').preload('finentity').firstOrFail()

    let successValidation: any = await new validations('company_success_101')
    return response.status(201).send({
      data: updatedData,
      params: companyId,
      successValidation: successValidation.code
    })


  }

}
