import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdEntryEvent extends BaseModel {
  public static table = 'lgpd_entry_events'
  @column({ isPrimary: true }) public id: number
  @column() public entry_id: number
  @column() public type: string
  @column.date() public event_date: DateTime
  @column() public description: string | null
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
