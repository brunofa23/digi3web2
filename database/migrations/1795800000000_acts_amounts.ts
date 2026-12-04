import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  public async up() {
    this.schema.alterTable('emoluments', (table) => {
      table.decimal('emolument_amount', 10, 2).nullable().after('price')
      table.decimal('recompe_amount', 10, 2).nullable().after('emolument_amount')
      table.decimal('tfj_amount', 10, 2).nullable().after('recompe_amount')
      table.decimal('issqn_amount', 10, 2).nullable().after('tfj_amount')
      table.boolean('stampable').notNullable().defaultTo(false).after('issqn_amount')
    })
    this.schema.alterTable('receipt_items', (table) => {
      table.decimal('emolument_amount', 10, 2).nullable().after('amount')
      table.decimal('recompe_amount', 10, 2).nullable().after('emolument_amount')
      table.decimal('tfj_amount', 10, 2).nullable().after('recompe_amount')
      table.decimal('issqn_amount', 10, 2).nullable().after('tfj_amount')
      table.boolean('stampable').nullable().after('issqn_amount')
    })
  }

  public async down() {
    this.schema.alterTable('receipt_items', (table) => {
      table.dropColumns('emolument_amount', 'recompe_amount', 'tfj_amount', 'issqn_amount', 'stampable')
    })
    this.schema.alterTable('emoluments', (table) => {
      table.dropColumns('emolument_amount', 'recompe_amount', 'tfj_amount', 'issqn_amount', 'stampable')
    })
  }
}
