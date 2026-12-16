import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdEntryMeeting extends BaseModel {
  public static table = 'lgpd_entry_meetings'
  @column({ isPrimary: true }) public id: number
  @column() public entry_id: number
  @column() public description: string
  @column.date() public meeting_date: DateTime
  @column() public meeting_time: string
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
