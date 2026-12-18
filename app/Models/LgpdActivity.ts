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
  @column({ consume: value => Boolean(value) }) public international_transfer: boolean
  @column() public department_id: number | null
  @column() public responsible_id: number | null
  @column() public status: string
  @column() public category: string | null
  @column() public details: string | null
  @column() public reviewed_at: string | null
  @column() public reviewed_by: number | null
  @column({ consume: value => Boolean(value) }) public active: boolean
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
