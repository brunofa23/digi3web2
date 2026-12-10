import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdActivity extends BaseModel {
  public static table = 'lgpd_activities'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public name: string | null
  @column() public purpose: string
  @column() public legal_basis: string | null
  @column() public sensitive_legal_basis: string | null
  @column() public data_subject_category: string
  @column() public retention_rule: string | null
  @column() public sharing_description: string | null
  @column() public international_transfer: boolean
  @column() public active: boolean
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
