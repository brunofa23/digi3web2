// app/Controllers/Http/ServicesController.ts
import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Database from '@ioc:Adonis/Lucid/Database'
import Service from 'App/Models/Service'
import Emolument from 'App/Models/Emolument'
import Company from 'App/Models/Company'
import ServiceValidator from 'App/Validators/ServiceValidator'
import BadRequestException from 'App/Exceptions/BadRequestException'

export default class ServicesController {
  public async index({ auth, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()
    try {
      const query = Service.query()
        .where('companies_id', authenticate.companies_id)
        .orderBy('name', 'asc')

      // opcional: filtro por inactive (true/false)
      const inactive = request.input('inactive')
      if (inactive !== undefined) {
        const boolInactive =
          inactive === true || inactive === 'true' || inactive === 1 || inactive === '1'
        query.where('inactive', boolInactive)
      }

      const emolumentId = request.input('emolumentId')
      if (emolumentId !== undefined && emolumentId !== null && emolumentId !== '') {
        const id = Number(emolumentId)
        if (!Number.isSafeInteger(id) || id <= 0) {
          return response.badRequest({ message: 'Emolumento inválido' })
        }
        query.whereHas('emoluments', (emoluments) => {
          emoluments.where('emoluments.id', id)
            .where('emoluments.companies_id', authenticate.companies_id)
        })
      }

      const items = await query
      if (!items.length) return response.status(200).send([])

      const totals = await Database.from('emolument_service as es')
        .innerJoin('emoluments as e', 'e.id', 'es.emolument_id')
        .where('es.companies_id', authenticate.companies_id)
        .where('e.companies_id', authenticate.companies_id)
        .whereIn('es.service_id', items.map((item) => item.id))
        .groupBy('es.service_id')
        .select('es.service_id')
        .sum('e.price as total')

      const totalsByService = new Map(totals.map((row) => [Number(row.service_id), Number(row.total)]))
      return response.status(200).send(items.map((item) => ({
        ...item.serialize(),
        emolumentsTotal: totalsByService.get(item.id) ?? 0,
      })))
    } catch (error) {
      throw new BadRequestException('Bad Request', 400, 'erro ao listar serviços')
    }
  }

  public async show({ auth, params, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()

    try {
      const item = await Service.query()
        .where('companies_id', authenticate.companies_id)
        .where('id', params.id)
        .preload('emoluments')
        .firstOrFail()

      const company = await Company.findOrFail(authenticate.companies_id)

      return response.status(200).send({ ...item.serialize(), issqnRate: company.issqn })
    } catch (error) {
      throw new BadRequestException('Bad Request', 404, 'serviço não encontrado')
    }
  }

  public async store({ auth, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()

    try {
      const payload = await request.validate(ServiceValidator)

      const item = await Service.create({
        ...payload,
        companiesId: authenticate.companies_id, // sempre da sessão
      })

      return response.status(201).send(item)
    } catch (error) {
      throw new BadRequestException('Bad Request', 400, 'erro ao criar serviço')
    }
  }

  public async update({ auth, params, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()

    try {
      const payload = await request.validate(ServiceValidator)

      const item = await Service.query()
        .where('companies_id', authenticate.companies_id)
        .where('id', params.id)
        .firstOrFail()

      item.merge({
        ...payload,
        companiesId: authenticate.companies_id, // garante que não troca empresa
      })

      await item.save()
      return response.status(200).send(item)
    } catch (error) {
      throw new BadRequestException('Bad Request', 400, 'erro ao atualizar serviço')
    }
  }

  public async destroy({ auth, params, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()

    try {
      const item = await Service.query()
        .where('companies_id', authenticate.companies_id)
        .where('id', params.id)
        .firstOrFail()

      await item.delete()
      return response.status(200).send({ message: 'Serviço removido com sucesso' })
    } catch (error) {
      throw new BadRequestException('Bad Request', 400, 'erro ao remover serviço')
    }
  }


  public async syncEmoluments({ auth, params, request, response }: HttpContextContract) {
    const authenticate = await auth.use('api').authenticate()
    const companiesId = authenticate.companies_id

    const emolumentIds: number[] = request.input('emolumentIds', [])

    // 1) garante que o service é da empresa
    const service = await Service.query()
      .where('id', params.id) // service_id vem da rota
      .where('companies_id', companiesId)
      .firstOrFail()

    // 2) garante que todos emoluments pertencem à mesma empresa
    const valid = await Emolument.query()
      .where('companies_id', companiesId)
      .where('type', 'ATO')
      .whereIn('id', emolumentIds)
      .select('id')

    const validIds = valid.map((e) => e.id)

    if (validIds.length !== emolumentIds.length) {
      return response.unprocessableEntity({
        message: 'Existem atos inválidos para esta empresa.',
      })
    }

    // 3) salva na pivô (estado final)
    const payload = validIds.reduce<Record<number, any>>((acc, id) => {
      acc[id] = { companies_id: companiesId } // preenche pivot
      return acc
    }, {})

    const requestedMainEmolumentId = request.input('mainEmolumentId')
    const mainEmolumentId = requestedMainEmolumentId === undefined
      ? (service.mainEmolumentId !== null && validIds.includes(service.mainEmolumentId)
        ? service.mainEmolumentId
        : null)
      : requestedMainEmolumentId
    const normalizedMainEmolumentId = mainEmolumentId === null || mainEmolumentId === ''
      ? null
      : Number(mainEmolumentId)

    if (normalizedMainEmolumentId !== null &&
      (!Number.isSafeInteger(normalizedMainEmolumentId) || !validIds.includes(normalizedMainEmolumentId))) {
      return response.unprocessableEntity({
        message: 'O ato principal deve estar vinculado ao serviço.',
      })
    }

    await Database.transaction(async (trx) => {
      service.useTransaction(trx)
      await service.related('emoluments').sync(payload)
      service.mainEmolumentId = normalizedMainEmolumentId
      await service.save()
    })

    return response.ok({ message: 'Emoluments vinculados ao service com sucesso.' })
  }




}
