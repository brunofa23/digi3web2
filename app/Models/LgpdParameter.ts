import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdParameter extends BaseModel {
  public static table = 'lgpd_parameters'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public category: string
  @column() public name: string | null
  @column() public description: string | null
  @column() public active: boolean
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
