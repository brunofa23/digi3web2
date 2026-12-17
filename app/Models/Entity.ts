import { DateTime } from 'luxon'
import { BaseModel, belongsTo, BelongsTo, column, hasOne, HasOne } from '@ioc:Adonis/Lucid/Orm'
import FinClass from './FinClass'
import Company from './Company'

export default class Entity extends BaseModel {
public static table = 'fin_entities'  // Define a tabela correta

  public static get fillable() {
    return [
      'id',
      'companies_id',
      'fin_class_id',
      'description',
      'cpf_cnpj',
      'cpf',
      'cnpj',
      'invoice_document_type',
      'email',
      'responsible',
      'phone',
      'limit_amount',
      'obs',
      'inactive',
      'excluded',
    ]
  }



  @column({ isPrimary: true })
  public id: number
  @column()
  public companies_id:number
  @column()
  public fin_class_id: number | null
  @belongsTo(() => FinClass, {
    foreignKey: 'fin_class_id',
  })
  public finclass: BelongsTo<typeof FinClass>
  @hasOne(() => Company, {
    foreignKey: 'fin_entity_id',
    localKey: 'id'
  })
  public company: HasOne<typeof Company>
  @column()
  public description: string
  @column()
  public cpf_cnpj: string | null
  @column()
  public cpf: string | null
  @column()
  public cnpj: string | null
  @column()
  public invoice_document_type: 'cpf' | 'cnpj' | null
  @column()
  public email: string
  @column()
  public responsible: string
  @column()
  public phone: string
  @column()
  public limit_amount:number
  @column()
  public obs: string
  @column()
  public inactive:boolean
  @column()
  public excluded:boolean

  @column.dateTime({ autoCreate: true })
  public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true })
  public updatedAt: DateTime
}
