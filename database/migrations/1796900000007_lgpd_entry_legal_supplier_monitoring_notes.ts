import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'lgpd_entries'

  public async up() {
    this.schema.alterTable(this.tableName, table => {
      table.text('legal_supplier_notes').nullable().after('incident_prevention_notes')
      table.text('monitoring_notes').nullable().after('legal_supplier_notes')
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, table => {
      table.dropColumn('monitoring_notes')
      table.dropColumn('legal_supplier_notes')
    })
  }
}
