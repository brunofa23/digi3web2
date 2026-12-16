import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'announcement_dismissals'

  public async up() {
    this.schema.createTable(this.tableName, table => {
      table.increments('id')
      table.integer('companies_id').unsigned().notNullable().references('id').inTable('companies').onDelete('CASCADE')
      table.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE')
      table.string('announcement_key', 100).notNullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.unique(['companies_id', 'user_id', 'announcement_key'], 'announcement_dismissals_scope_unique')
    })
  }

  public async down() {
    this.schema.dropTable(this.tableName)
  }
}
