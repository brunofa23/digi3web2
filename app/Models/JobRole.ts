import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class JobRole extends BaseModel {
  public static table = 'job_roles'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public name: string
  @column() public description: string | null
  @column() public active: boolean
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
