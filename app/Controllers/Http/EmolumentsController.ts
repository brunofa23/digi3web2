// app/Controllers/Http/EmolumentsController.ts
import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Emolument from 'App/Models/Emolument'
import Company from 'App/Models/Company'
import EmolumentValidator from 'App/Validators/EmolumentValidator'
import EmolumentUpdateValidator from 'App/Validators/EmolumentValidator'
import BadRequestException from 'App/Exceptions/BadRequestException'

export default class EmolumentsController {
  private amountToCents(value?: string) {
    const input = String(value ?? '0').replace(/\s/g, '')
    const normalized = input.includes(',') ? input.replace(/\./g, '').replace(',', '.') : input
    if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
      throw new BadRequestException('Informe valores monetários válidos para o ato.', 422, 'invalid_act_amount')
    }
    const cents = Math.round(Number(normalized) * 100)
    if (!Number.isSafeInteger(cents) || cents > 9999999999) {
      throw new BadRequestException('Valor do ato fora do limite permitido.', 422, 'invalid_act_amount')
    }
    return cents
  }

  private amounts(payload: any, rate: number, current?: Emolument) {
    const emolument = this.amountToCents(payload.emolument_amount ?? current?.emolument_amount)
    const recompe = this.amountToCents(payload.recompe_amount ?? current?.recompe_amount)
    const tfj = this.amountToCents(payload.tfj_amount ?? current?.tfj_amount)
    const issqn = (payload.do_not_withhold_issqn ?? current?.do_not_withhold_issqn)
      ? 0 : Math.round(emolument * Math.round(rate * 100) / 10000)
    const total = emolument + recompe + tfj + issqn
    if (total > 9999999999) {
      throw new BadRequestException('Total do ato fora do limite permitido.', 422, 'invalid_act_amount')
    }
    return {
      emolument_amount: (emolument / 100).toFixed(2),
      recompe_amount: (recompe / 100).toFixed(2),
      tfj_amount: (tfj / 100).toFixed(2),
      issqn_amount: (issqn / 100).toFixed(2),
      price: (total / 100).toFixed(2),
    }
  }

  public async index({ auth, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()

    const page = Number(request.input('page', 1))
    const perPage = Number(request.input('perPage', 500))
    const q = String(request.input('q', '')).trim()
    const type = String(request.input('type', '')).trim()

    const query = Emolument.query()
      .where('companies_id', authenticate.companies_id)
      .where('type', 'ATO')
      .orderBy('name', 'asc')

    const inactive = request.input('inactive')
    if (inactive !== undefined) {
      const boolInactive = inactive === true || inactive === 'true' || inactive === 1 || inactive === '1'
      query.where('inactive', boolInactive)
    }

    if (type) query.where('type', type)

    if (q) {
      query.where((builder) => {
        builder
          .whereILike('name', `%${q}%`)
          .orWhereILike('description', `%${q}%`)
          .orWhereILike('code', `%${q}%`)
          .orWhereILike('type', `%${q}%`)
      })
    }

    const data = await query.paginate(page, perPage)
    const company = await Company.findOrFail(authenticate.companies_id)
    return response.ok({ ...data.serialize(), issqnRate: company.issqn })
  }

  public async show({ auth, params, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()

    const item = await Emolument.query()
      .where('companies_id', authenticate.companies_id)
      .where('id', params.id)
      .firstOrFail()

    return response.ok(item)
  }

  public async store({ auth, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()

    // valida payload, mas não confia no companiesId do client
    const payload = await request.validate(EmolumentValidator)
    const company = await Company.findOrFail(authenticate.companies_id)
    if (company.issqn === null) {
      throw new BadRequestException('Configure a alíquota ISSQN no cadastro da empresa.', 422, 'company_issqn_missing')
    }

    const item = await Emolument.create({
      companiesId: authenticate.companies_id, // força empresa da sessão
      name: payload.name,
      description: payload.description ?? null,
      ...this.amounts(payload, Number(company.issqn)),
      code: payload.code ?? null,
      type: 'ATO',
      inactive: payload.inactive,
      transfer_of_found: payload.transfer_of_found ?? false,
      price_released: payload.price_released ?? false,
      arquivamento: payload.arquivamento ?? false,
      stampable: payload.stampable ?? true,
      do_not_withhold_issqn: payload.do_not_withhold_issqn ?? false,
    })

    return response.created(item)
  }

  public async update({ auth, params, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()


    const payload = await request.validate(EmolumentUpdateValidator)
    const company = await Company.findOrFail(authenticate.companies_id)
    if (company.issqn === null) {
      throw new BadRequestException('Configure a alíquota ISSQN no cadastro da empresa.', 422, 'company_issqn_missing')
    }

    const item = await Emolument.query()
    .where('companies_id', authenticate.companies_id)
    .where('type', 'ATO')
    .where('id', params.id)
    .firstOrFail()

    // nunca permitir trocar companies_id pelo payload
    const data = {
      ...payload,
      companiesId: undefined,
      ...this.amounts(payload, Number(company.issqn), item),
      type: 'ATO',
    }

    item.merge(data)
    await item.save()

    return response.ok(item)
  }

  public async destroy({ auth, params, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()

    const item = await Emolument.query()
      .where('companies_id', authenticate.companies_id)
      .where('id', params.id)
      .firstOrFail()

    await item.delete()
    return response.noContent()
  }
}
