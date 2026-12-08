"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    async up() {
        this.schema.alterTable('emoluments', (table) => {
            table.decimal('emolument_amount', 10, 2).nullable().after('price');
            table.decimal('recompe_amount', 10, 2).nullable().after('emolument_amount');
            table.decimal('tfj_amount', 10, 2).nullable().after('recompe_amount');
            table.decimal('issqn_amount', 10, 2).nullable().after('tfj_amount');
            table.boolean('stampable').notNullable().defaultTo(false).after('issqn_amount');
        });
        this.schema.alterTable('receipt_items', (table) => {
            table.decimal('emolument_amount', 10, 2).nullable().after('amount');
            table.decimal('recompe_amount', 10, 2).nullable().after('emolument_amount');
            table.decimal('tfj_amount', 10, 2).nullable().after('recompe_amount');
            table.decimal('issqn_amount', 10, 2).nullable().after('tfj_amount');
            table.boolean('stampable').nullable().after('issqn_amount');
        });
    }
    async down() {
        this.schema.alterTable('receipt_items', (table) => {
            table.dropColumns('emolument_amount', 'recompe_amount', 'tfj_amount', 'issqn_amount', 'stampable');
        });
        this.schema.alterTable('emoluments', (table) => {
            table.dropColumns('emolument_amount', 'recompe_amount', 'tfj_amount', 'issqn_amount', 'stampable');
        });
    }
}
exports.default = default_1;
//# sourceMappingURL=1795800000000_acts_amounts.js.map