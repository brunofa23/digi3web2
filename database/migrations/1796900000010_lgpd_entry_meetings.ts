import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'lgpd_entry_meetings'

  public async up() {
    this.schema.createTable(this.tableName, table => {
      table.increments('id')
      table.integer('entry_id').unsigned().notNullable().references('id').inTable('lgpd_entries')
      table.string('description', 1000).notNullable()
      table.date('meeting_date').notNullable()
      table.string('meeting_time', 5).notNullable()
      table.timestamp('created_at', { useTz: true })
      table.timestamp('updated_at', { useTz: true })
      table.index(['entry_id', 'meeting_date', 'meeting_time'])
    })
  }

  public async down() {
    this.schema.dropTable(this.tableName)
  }
}
