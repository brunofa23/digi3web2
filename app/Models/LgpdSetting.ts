import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdSetting extends BaseModel {
  public static table = 'lgpd_settings'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public profile: string
  @column() public eligibility_notes: string | null
  @column() public notes: string | null
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
