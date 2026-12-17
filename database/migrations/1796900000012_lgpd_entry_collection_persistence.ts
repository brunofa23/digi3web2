import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  public async up() {
    this.schema.alterTable('lgpd_entries', table => {
      table.string('collection_frequency', 30).nullable().after('collection_notes')
      table.text('document_locations').nullable().after('collection_frequency')
    })
  }

  public async down() {
    this.schema.alterTable('lgpd_entries', table => {
      table.dropColumn('document_locations')
      table.dropColumn('collection_frequency')
    })
  }
}
