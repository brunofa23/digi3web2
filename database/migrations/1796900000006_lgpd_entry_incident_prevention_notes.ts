import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'lgpd_entries'

  public async up() {
    this.schema.alterTable(this.tableName, table => {
      table.text('incident_prevention_notes').nullable().after('data_protection_notes')
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, table => {
      table.dropColumn('incident_prevention_notes')
    })
  }
}
