import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdPeriod extends BaseModel {
  public static table = 'lgpd_periods'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public dpo_id: number
  @column() public month: number
  @column() public year: number
  @column() public status: string
  @column() public closed_by: number | null
  @column.dateTime() public closed_at: DateTime | null
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
