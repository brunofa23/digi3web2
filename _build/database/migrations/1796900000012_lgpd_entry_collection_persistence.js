"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    async up() {
        this.schema.alterTable('lgpd_entries', table => {
            table.string('collection_frequency', 30).nullable().after('collection_notes');
            table.text('document_locations').nullable().after('collection_frequency');
        });
    }
    async down() {
        this.schema.alterTable('lgpd_entries', table => {
            table.dropColumn('document_locations');
            table.dropColumn('collection_frequency');
        });
    }
}
exports.default = default_1;
//# sourceMappingURL=1796900000012_lgpd_entry_collection_persistence.js.map