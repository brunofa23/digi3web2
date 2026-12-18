import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdRecord extends BaseModel {
  public static table = 'lgpd_records'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public registered_by: number
  @column() public kind: string
  @column() public title: string
  @column() public status: string
  @column() public responsible_id: number | null
  @column() public activity_id: number | null
  @column() public origin_id: number | null
  @column({ consume: value => value instanceof Date ? DateTime.fromJSDate(value).toISODate() : value }) public due_date: string | null
  @column() public priority: string
  @column() public completed_at: string | null
  @column() public details: string | null
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
