import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'emoluments'

  public async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('do_not_withhold_issqn').notNullable().defaultTo(false).after('inactive')
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('do_not_withhold_issqn')
    })
  }
}
