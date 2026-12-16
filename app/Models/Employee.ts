import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class Employee extends BaseModel {
  public static table = 'employees'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public name: string
  @column() public phone: string | null
  @column() public email: string | null
  @column() public cpf: string | null
  @column() public rg: string | null
  @column() public active: boolean
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
