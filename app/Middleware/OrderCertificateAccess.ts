import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import { DateTime } from 'luxon'
import crypto from 'crypto'
import Tokentoimage from 'App/Models/Tokentoimage'

export default class OrderCertificateAccess {
  public async handle({ auth, request, response }: HttpContextContract, next: () => Promise<void>) {
    const user = await auth.use('api').authenticate()
    const rawAccess: unknown = user.access_image
    const accessUntil = DateTime.isDateTime(rawAccess)
      ? rawAccess
      : rawAccess instanceof Date
        ? DateTime.fromJSDate(rawAccess)
        : DateTime.fromSQL(String(rawAccess))
    const access = accessUntil.isValid ? accessUntil : DateTime.fromISO(String(rawAccess))

    if (!access.isValid || access < DateTime.now()) {
      return response.forbidden({
        code: 'order_certificate_access_expired',
        message: 'Libere o cadeado para acessar as ações protegidas dos formulários.',
      })
    }

    const cookie = request.plainCookie('digi3_image_device_token', null, true)
    const device = cookie
      ? await Tokentoimage.query()
        .where('companies_id', user.companies_id)
        .andWhere('token', crypto.createHash('sha256').update(cookie).digest('hex'))
        .first()
      : null

    if (!device?.expires_at || device.expires_at < DateTime.now()) {
      return response.forbidden({
        code: 'order_certificate_device_required',
        message: 'Confirme este dispositivo para acessar as ações protegidas dos formulários.',
      })
    }

    await next()
  }
}
