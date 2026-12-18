import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdChange extends BaseModel {
  public static table = 'lgpd_changes'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public entity: string
  @column() public entity_id: number
  @column() public author_id: number
  @column() public author_name: string
  @column() public before_data: string | null
  @column() public after_data: string
  @column() public changed_fields: string
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
