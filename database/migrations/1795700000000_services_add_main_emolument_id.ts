import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'services'

  public async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table
        .integer('main_emolument_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('emoluments')
        .onUpdate('RESTRICT')
        .onDelete('SET NULL')
        .after('free')
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropForeign('main_emolument_id')
      table.dropColumn('main_emolument_id')
    })
  }
}
