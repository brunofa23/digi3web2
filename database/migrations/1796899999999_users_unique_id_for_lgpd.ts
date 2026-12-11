import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  public async up() {
    this.defer(async db => {
      const [indexes] = await db.rawQuery(
        `SELECT INDEX_NAME FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND NON_UNIQUE = 0
         GROUP BY INDEX_NAME HAVING COUNT(*) = 1 AND MAX(COLUMN_NAME) = 'id'`
      )
      if (indexes.length) return

      const duplicate = await db.from('users').select('id').groupBy('id').havingRaw('COUNT(*) > 1').first()
      if (duplicate) {
        throw new Error('Não foi possível criar as referências LGPD: existem IDs duplicados em users.')
      }

      await db.schema.alterTable('users', table => {
        table.unique(['id'], 'uq_users_id_lgpd')
      })
    })
  }

  public async down() {
    this.defer(async db => {
      const [indexes] = await db.rawQuery(
        `SELECT INDEX_NAME FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_id_lgpd'`
      )
      if (!indexes.length) return
      await db.schema.alterTable('users', table => {
        table.dropUnique(['id'], 'uq_users_id_lgpd')
      })
    })
  }
}
