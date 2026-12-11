import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'lgpd_entries'

  public async up() {
    this.schema.alterTable(this.tableName, table => {
      table.text('data_protection_notes').nullable().after('security_notes')
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, table => {
      table.dropColumn('data_protection_notes')
    })
  }
}
