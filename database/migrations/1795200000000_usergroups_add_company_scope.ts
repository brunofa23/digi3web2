import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'usergroups'

  public async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('companies_id').unsigned().nullable()
        .references('id').inTable('companies').onUpdate('CASCADE').onDelete('CASCADE')
      table.index(['companies_id'], 'usergroups_companies_id_idx')
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropIndex(['companies_id'], 'usergroups_companies_id_idx')
      table.dropColumn('companies_id')
    })
  }
}
