"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    async up() {
        this.schema.alterTable('lgpd_documents', table => {
            table.string('drive_file_id', 255).nullable().after('stored_name');
            table.string('drive_folder_id', 255).nullable().after('drive_file_id');
        });
    }
    async down() {
        this.schema.alterTable('lgpd_documents', table => { table.dropColumn('drive_folder_id'); table.dropColumn('drive_file_id'); });
    }
}
exports.default = default_1;
//# sourceMappingURL=1796900000014_lgpd_document_drive.js.map