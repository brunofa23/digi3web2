import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdEntryParameter extends BaseModel {
  public static table = 'lgpd_entry_parameters'
  @column({ isPrimary: true }) public id: number
  @column() public entry_id: number
  @column() public parameter_id: number
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
