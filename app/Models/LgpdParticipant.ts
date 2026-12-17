import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, BelongsTo, hasMany, HasMany } from '@ioc:Adonis/Lucid/Orm'
import User from './User'
import Employee from './Employee'
import LgpdParticipantActivity from './LgpdParticipantActivity'

export default class LgpdParticipant extends BaseModel {
  public static table = 'lgpd_participants'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public user_id: number | null
  @column() public fin_emp_id: number | null
  @column() public employee_id: number | null
  @column() public name: string | null
  @column() public type: string
  @column() public legal_role: string | null
  @column() public job_role_id: number | null
  @column() public department_id: number | null
  @column() public third_party_details: string | null
  @column() public active: boolean
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
  @belongsTo(() => User, { foreignKey: 'user_id' }) public user: BelongsTo<typeof User>
  @belongsTo(() => Employee, { foreignKey: 'employee_id' }) public employee: BelongsTo<typeof Employee>
  @hasMany(() => LgpdParticipantActivity, { foreignKey: 'participant_id' }) public activities: HasMany<typeof LgpdParticipantActivity>
}
