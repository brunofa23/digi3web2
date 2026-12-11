"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    constructor() {
        super(...arguments);
        this.tableName = 'lgpd_entries';
    }
    async up() {
        this.schema.alterTable(this.tableName, table => {
            table.text('legal_supplier_notes').nullable().after('incident_prevention_notes');
            table.text('monitoring_notes').nullable().after('legal_supplier_notes');
        });
    }
    async down() {
        this.schema.alterTable(this.tableName, table => {
            table.dropColumn('monitoring_notes');
            table.dropColumn('legal_supplier_notes');
        });
    }
}
exports.default = default_1;
//# sourceMappingURL=1796900000007_lgpd_entry_legal_supplier_monitoring_notes.js.map