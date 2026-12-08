import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'mandate_certificates'

  public async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('registered_name_2', 255).nullable().after('registered_data')
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('registered_name_2')
    })
  }
}
