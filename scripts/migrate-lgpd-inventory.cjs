// Executa exclusivamente as migrations LGPD desta evolução, preservando outras pendências.
// node scripts/migrate-lgpd-inventory.cjs [--apply]
require('reflect-metadata')
require('@adonisjs/assembler/build/src/requireHook').default(process.cwd())
const { Ignitor } = require('@adonisjs/core/build/standalone')
const { MigrationSource } = require('@adonisjs/lucid/build/src/Migrator/MigrationSource')
const allowed = ['1796900000011_lgpd_entry_collection_notes', '1796900000012_lgpd_entry_collection_persistence', '1796900000013_lgpd_inventory', '1796900000014_lgpd_document_drive']
const original = MigrationSource.prototype.getMigrations
MigrationSource.prototype.getMigrations = async function () {
  return (await original.call(this)).filter(file => allowed.some(name => file.name === `database/migrations/${name}`))
}
;(async () => {
  const kernel = new Ignitor(process.cwd()).kernel('web')
  await kernel.boot()
  await kernel.start()
  try {
    const db = kernel.application.container.use('Adonis/Lucid/Database')
    const Migrator = kernel.application.container.use('Adonis/Lucid/Migrator')
    const migrator = new Migrator(db, kernel.application, { direction: 'up', dryRun: !process.argv.includes('--apply') })
    await migrator.run()
    if (migrator.error) throw migrator.error
    console.log(JSON.stringify({ status: migrator.status, migrations: Object.keys(migrator.migratedFiles), dryRun: migrator.dryRun }))
  } finally { await kernel.application.shutdown() }
})().catch(error => { console.error(error.message); process.exitCode = 1 })
