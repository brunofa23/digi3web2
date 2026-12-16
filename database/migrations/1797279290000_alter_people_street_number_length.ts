import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class AlterPeopleStreetNumberLength extends BaseSchema {
  protected tableName = 'people'

  public async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('street_number', 15).alter()
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('street_number', 5).alter()
    })
  }
}
