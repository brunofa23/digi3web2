import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  public async up() {
    this.schema.alterTable('lgpd_documents', table => {
      table.string('drive_file_id', 255).nullable().after('stored_name')
      table.string('drive_folder_id', 255).nullable().after('drive_file_id')
    })
  }
  public async down() {
    this.schema.alterTable('lgpd_documents', table => { table.dropColumn('drive_folder_id'); table.dropColumn('drive_file_id') })
  }
}
