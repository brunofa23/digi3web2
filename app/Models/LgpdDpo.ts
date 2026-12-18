import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdDpo extends BaseModel {
  public static table = 'lgpd_dpos'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public user_id: number | null
  @column() public name: string | null
  @column() public email: string
  @column() public communication_channel: string | null
  @column() public phone: string | null
  @column.date() public start_date: DateTime
  @column.date() public end_date: DateTime | null
  @column() public active: boolean
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
