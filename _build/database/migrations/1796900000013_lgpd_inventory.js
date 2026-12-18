"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    async up() {
        this.schema.alterTable('lgpd_activities', table => {
            table.integer('department_id').unsigned().nullable().references('id').inTable('departments').after('active');
            table.integer('responsible_id').unsigned().nullable().references('id').inTable('lgpd_participants').after('department_id');
            table.string('status', 20).notNullable().defaultTo('DRAFT').after('responsible_id');
            table.string('category', 120).nullable().after('status');
            table.text('details', 'longtext').nullable().after('category');
            table.timestamp('reviewed_at').nullable().after('details');
            table.integer('reviewed_by').unsigned().nullable().after('reviewed_at');
            table.index(['company_id', 'status', 'department_id'], 'idx_lgpd_inventory');
        });
        this.schema.alterTable('lgpd_settings', table => {
            table.string('profile', 20).notNullable().defaultTo('COMPANY').after('notes');
            table.text('eligibility_notes').nullable().after('profile');
        });
        this.schema.alterTable('lgpd_dpos', table => { table.string('communication_channel', 255).nullable().after('phone'); });
        this.schema.alterTable('lgpd_participants', table => {
            table.text('third_party_details').nullable().after('active');
        });
        this.schema.createTable('lgpd_records', table => {
            table.increments('id');
            table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
            table.integer('registered_by').unsigned().notNullable();
            table.string('kind', 20).notNullable();
            table.string('title', 180).notNullable();
            table.string('status', 30).notNullable().defaultTo('OPEN');
            table.integer('responsible_id').unsigned().nullable().references('id').inTable('lgpd_participants');
            table.integer('activity_id').unsigned().nullable().references('id').inTable('lgpd_activities');
            table.integer('origin_id').unsigned().nullable().references('id').inTable('lgpd_records');
            table.date('due_date').nullable();
            table.string('priority', 20).notNullable().defaultTo('NORMAL');
            table.timestamp('completed_at').nullable();
            table.text('details', 'longtext').nullable();
            table.timestamp('created_at');
            table.timestamp('updated_at');
            table.index(['company_id', 'kind', 'status'], 'idx_lgpd_record_status');
            table.index(['company_id', 'due_date'], 'idx_lgpd_record_due');
        });
        this.schema.createTable('lgpd_changes', table => {
            table.increments('id');
            table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
            table.string('entity', 30).notNullable();
            table.integer('entity_id').unsigned().notNullable();
            table.integer('author_id').unsigned().notNullable();
            table.string('author_name', 120).notNullable();
            table.text('before_data', 'longtext').nullable();
            table.text('after_data', 'longtext').notNullable();
            table.text('changed_fields').notNullable();
            table.timestamp('created_at');
            table.timestamp('updated_at');
            table.index(['company_id', 'entity', 'entity_id'], 'idx_lgpd_change_entity');
        });
        this.schema.createTable('lgpd_documents', table => {
            table.increments('id');
            table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
            table.string('entity', 30).notNullable();
            table.integer('entity_id').unsigned().notNullable();
            table.string('description', 255).notNullable();
            table.string('original_name', 255).notNullable();
            table.string('stored_name', 80).notNullable();
            table.string('mime_type', 120).notNullable();
            table.integer('size').unsigned().notNullable();
            table.integer('uploaded_by').unsigned().notNullable();
            table.timestamp('created_at');
            table.timestamp('updated_at');
            table.index(['company_id', 'entity', 'entity_id'], 'idx_lgpd_document_entity');
        });
    }
    async down() {
        this.schema.dropTable('lgpd_documents');
        this.schema.dropTable('lgpd_changes');
        this.schema.dropTable('lgpd_records');
        this.schema.alterTable('lgpd_dpos', table => table.dropColumn('communication_channel'));
        this.schema.alterTable('lgpd_participants', table => table.dropColumn('third_party_details'));
        this.schema.alterTable('lgpd_settings', table => { table.dropColumn('profile'); table.dropColumn('eligibility_notes'); });
        this.schema.alterTable('lgpd_activities', table => {
            table.dropIndex([], 'idx_lgpd_inventory');
            table.dropForeign(['department_id']);
            table.dropForeign(['responsible_id']);
            for (const field of ['department_id', 'responsible_id', 'status', 'category', 'details', 'reviewed_at', 'reviewed_by'])
                table.dropColumn(field);
        });
    }
}
exports.default = default_1;
//# sourceMappingURL=1796900000013_lgpd_inventory.js.map