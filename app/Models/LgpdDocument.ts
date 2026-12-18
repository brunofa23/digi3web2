import { DateTime } from 'luxon'
import { BaseModel, column } from '@ioc:Adonis/Lucid/Orm'

export default class LgpdDocument extends BaseModel {
  public static table = 'lgpd_documents'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public entity: string
  @column() public entity_id: number
  @column() public description: string
  @column() public original_name: string
  @column() public stored_name: string
  @column() public drive_file_id: string | null
  @column() public drive_folder_id: string | null
  @column() public mime_type: string
  @column() public size: number
  @column() public uploaded_by: number
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
}
