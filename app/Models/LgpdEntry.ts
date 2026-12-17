import { DateTime } from 'luxon'
import { BaseModel, column, hasMany, HasMany, belongsTo, BelongsTo } from '@ioc:Adonis/Lucid/Orm'
import LgpdEntryParameter from './LgpdEntryParameter'
import LgpdEntryEvent from './LgpdEntryEvent'
import LgpdEntryMeeting from './LgpdEntryMeeting'
import LgpdPeriod from './LgpdPeriod'

export default class LgpdEntry extends BaseModel {
  public static table = 'lgpd_entries'
  @column({ isPrimary: true }) public id: number
  @column() public period_id: number
  @column() public participant_activity_id: number
  @column() public participant_name: string
  @column() public participant_type: string
  @column() public activity_name: string
  @column() public job_role_name: string | null
  @column() public department_name: string | null
  @column() public physical_document: boolean
  @column() public digital_document: boolean
  @column() public retention_type: string
  @column() public sensitive_data_status: string
  @column() public meeting_course: string | null
  @column() public legal_supplier_notes: string | null
  @column() public monitoring_notes: string | null
  @column() public incident_prevention_notes: string | null
  @column() public data_protection_notes: string | null
  @column() public security_notes: string | null
  @column() public action_plan_notes: string | null
  @column() public incident_notes: string | null
  @column() public collection_frequency: string | null
  @column() public document_locations: string | null
  @column() public collection_notes: string | null
  @column() public notes: string | null
  @column() public status: string
  @column() public reviewed_by: number | null
  @column.dateTime() public reviewed_at: DateTime | null
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
  @hasMany(() => LgpdEntryParameter, { foreignKey: 'entry_id' }) public parameters: HasMany<typeof LgpdEntryParameter>
  @hasMany(() => LgpdEntryEvent, { foreignKey: 'entry_id' }) public events: HasMany<typeof LgpdEntryEvent>
  @hasMany(() => LgpdEntryMeeting, { foreignKey: 'entry_id' }) public meetings: HasMany<typeof LgpdEntryMeeting>
  @belongsTo(() => LgpdPeriod, { foreignKey: 'period_id' }) public period: BelongsTo<typeof LgpdPeriod>
}
