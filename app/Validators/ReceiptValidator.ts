// app/Validators/ReceiptValidator.ts
import { schema, rules } from '@ioc:Adonis/Core/Validator'

export default class ReceiptValidator {
  constructor(protected ctx) {}

  public schema = schema.create({

    orderCertificateId: schema.number([
      rules.unsigned(),
      rules.exists({ table: 'order_certificates', column: 'id' }),
    ]),

    serviceId: schema.number([
      rules.unsigned(),
      rules.exists({ table: 'services', column: 'id' }),
    ]),

    // Dados opcionais
    free: schema.boolean.optional(),
    applicant: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    cpfApplicant: schema.string.optional({ trim: true }, [
      rules.maxLength(11),
      rules.minLength(11),
      rules.regex(/^\d{11}$/),
    ]),

    registered1: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    cpfRegistered1: schema.string.optional({ trim: true }, [
      rules.maxLength(11),
      rules.minLength(11),
      rules.regex(/^\d{11}$/),
    ]),

    registered2: schema.string.optional({ trim: true }, [rules.maxLength(90)]),
    cpfRegistered2: schema.string.optional({ trim: true }, [
      rules.maxLength(11),
      rules.minLength(11),
      rules.regex(/^\d{11}$/),
    ]),

    typebookId: schema.number.optional([
      rules.unsigned(),
      rules.exists({ table: 'typebooks', column: 'id' }),
    ]),

    book: schema.number.optional([rules.unsigned()]),
    sheet: schema.number.optional([rules.unsigned()]),

    side: schema.string.optional({ trim: true }, [rules.maxLength(50)]),

    imageTypebookId: schema.number.nullableAndOptional([
      rules.unsigned(),
      rules.exists({ table: 'typebooks', column: 'id' }),
    ]),
    imageBook: schema.number.nullableAndOptional([rules.unsigned()]),
    imageSheet: schema.number.nullableAndOptional([rules.unsigned()]),
    imageSide: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(50)]),
    imageIndexbook: schema.number.nullableAndOptional([rules.unsigned()]),
    imageTerm: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(255)]),

    datePrevision: schema.date.optional(),
    timePrevision: schema.string.optional({ trim: true }, [rules.regex(/^([01]\d|2[0-3]):[0-5]\d$/)]),
    dateProtocol: schema.date.optional(),
    dateStamp: schema.date.optional(),
    dateMarriage: schema.date.optional(),

    securitySheet: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    habilitationProccess: schema.string.optional({ trim: true }, [rules.maxLength(50)]),

    deliveryName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    deliveryCpf: schema.string.optional({ trim: true }, [rules.maxLength(11)]),
    deliveryDate: schema.date.optional(),
    trackingCod: schema.string.optional({ trim: true }, [rules.maxLength(50)]),

    stamps: schema.string.optional({ trim: true }, [rules.maxLength(255)]),

    tributationId: schema.number.optional([
      rules.unsigned(),
      rules.exists({ table: 'tributations', column: 'id' }),
    ]),

    status: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    financialFinalizedAt: schema.string.optional({ trim: true }),

    items: schema.array.optional().members(
      schema.object().members({
        emolumentId: schema.number([rules.exists({ table: 'emoluments', column: 'id' })]),
        qtde: schema.number.optional(),
        amount: schema.number.optional(),
        emolumentAmount: schema.number.optional([rules.range(0, 99999999.99)]),
        recompeAmount: schema.number.optional([rules.range(0, 99999999.99)]),
        tfjAmount: schema.number.optional([rules.range(0, 99999999.99)]),
      })
    ),
  })

  public messages = {
    'companiesId.required': 'companiesId é obrigatório',
    'orderCertificateId.required': 'orderCertificateId é obrigatório',
    'serviceId.required': 'serviceId é obrigatório',
    'userId.required': 'userId é obrigatório',
    'cpfApplicant.regex': 'cpfApplicant deve conter apenas 11 dígitos',
    'cpfRegistered1.regex': 'cpfRegistered1 deve conter apenas 11 dígitos',
    'cpfRegistered2.regex': 'cpfRegistered2 deve conter apenas 11 dígitos',
  }
}
