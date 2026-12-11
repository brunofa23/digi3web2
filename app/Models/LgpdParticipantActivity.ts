import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, BelongsTo } from '@ioc:Adonis/Lucid/Orm'
import LgpdParticipant from './LgpdParticipant'
import LgpdActivity from './LgpdActivity'
import LgpdParameter from './LgpdParameter'

export default class LgpdParticipantActivity extends BaseModel {
  public static table = 'lgpd_participant_activities'
  @column({ isPrimary: true }) public id: number
  @column() public company_id: number
  @column() public participant_id: number
  @column() public activity_id: number
  @column() public service_id: number | null
  @column() public active: boolean
  @column.dateTime({ autoCreate: true }) public createdAt: DateTime
  @column.dateTime({ autoCreate: true, autoUpdate: true }) public updatedAt: DateTime
  @belongsTo(() => LgpdParticipant, { foreignKey: 'participant_id' }) public participant: BelongsTo<typeof LgpdParticipant>
  @belongsTo(() => LgpdActivity, { foreignKey: 'activity_id' }) public activity: BelongsTo<typeof LgpdActivity>
  @belongsTo(() => LgpdParameter, { foreignKey: 'service_id' }) public service: BelongsTo<typeof LgpdParameter>
}
