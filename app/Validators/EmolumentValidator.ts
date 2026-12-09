// app/Validators/EmolumentValidator.ts
import { schema, rules } from '@ioc:Adonis/Core/Validator'

export default class EmolumentValidator {
  public schema = schema.create({
    // companiesId: schema.number([
    //   rules.unsigned(),
    //   rules.exists({ table: 'companies', column: 'id' }),
    // ]),

    name: schema.string({ trim: true }, [rules.maxLength(50)]),
    description: schema.string.nullableAndOptional({ trim: true }),

    emolument_amount: schema.string.optional(),
    recompe_amount: schema.string.optional(),
    tfj_amount: schema.string.optional(),
    stampable: schema.boolean.optional(),
    do_not_withhold_issqn: schema.boolean.optional(),

    inactive:schema.boolean.optional(),
    transfer_of_found: schema.boolean.optional(),
    price_released: schema.boolean.optional(),
    arquivamento: schema.boolean.optional(),

    code: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(10)]),
  })

  public messages = {
    'companiesId.required': 'Empresa é obrigatória',
    'companiesId.unsigned': 'Empresa inválida',
    'companiesId.exists': 'Empresa não encontrada',

    'name.required': 'Nome é obrigatório',
    'name.maxLength': 'Nome deve ter no máximo 50 caracteres',

    'code.maxLength': 'Código deve ter no máximo 10 caracteres',
  }
}
