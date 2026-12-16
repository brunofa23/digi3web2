import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'lgpd_entries'

  public async up() {
    this.schema.alterTable(this.tableName, table => {
      table.text('action_plan_notes').nullable().after('notes')
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, table => {
      table.dropColumn('action_plan_notes')
    })
  }
}
