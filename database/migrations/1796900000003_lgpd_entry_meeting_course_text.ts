import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'lgpd_entries'

  public async up() {
    this.schema.alterTable(this.tableName, table => {
      table.text('meeting_course').nullable()
    })
    this.defer(async db => {
      const selections = await db.from('lgpd_entry_parameters as entry_parameter')
        .join('lgpd_parameters as parameter', 'parameter.id', 'entry_parameter.parameter_id')
        .where('parameter.category', 'MEETING_COURSE')
        .select('entry_parameter.entry_id', 'parameter.name')
      for (const selection of selections) {
        await db.from(this.tableName).where('id', selection.entry_id).whereNull('meeting_course').update({ meeting_course: selection.name })
      }
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, table => {
      table.dropColumn('meeting_course')
    })
  }
}
