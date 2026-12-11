"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    async up() {
        this.defer(async (db) => {
            if (!(await db.schema.hasTable('lgpd_settings')))
                await db.schema.createTable('lgpd_settings', table => {
                    table.increments('id');
                    table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
                    table.text('notes').nullable();
                    table.timestamp('created_at', { useTz: true });
                    table.timestamp('updated_at', { useTz: true });
                    table.unique('company_id');
                });
            if (!(await db.schema.hasTable('lgpd_dpos')))
                await db.schema.createTable('lgpd_dpos', table => {
                    table.increments('id');
                    table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
                    table.integer('user_id').unsigned().nullable().references('id').inTable('users');
                    table.string('name', 120).notNullable();
                    table.string('email', 255).notNullable();
                    table.string('phone', 30).nullable();
                    table.date('start_date').notNullable();
                    table.date('end_date').nullable();
                    table.boolean('active').notNullable().defaultTo(true);
                    table.timestamp('created_at', { useTz: true });
                    table.timestamp('updated_at', { useTz: true });
                    table.index(['company_id', 'active']);
                });
            if (!(await db.schema.hasTable('lgpd_parameters')))
                await db.schema.createTable('lgpd_parameters', table => {
                    table.increments('id');
                    table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
                    table.string('category', 40).notNullable();
                    table.string('name', 120).notNullable();
                    table.text('description').nullable();
                    table.boolean('active').notNullable().defaultTo(true);
                    table.timestamp('created_at', { useTz: true });
                    table.timestamp('updated_at', { useTz: true });
                    table.unique(['company_id', 'category', 'name'], 'uq_lgpd_parameter_name');
                    table.index(['company_id', 'category', 'active']);
                });
            if (!(await db.schema.hasTable('lgpd_participants')))
                await db.schema.createTable('lgpd_participants', table => {
                    table.increments('id');
                    table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
                    table.integer('user_id').unsigned().nullable().references('id').inTable('users');
                    table.integer('fin_emp_id').unsigned().nullable().references('id').inTable('fin_emps');
                    table.string('name', 120).nullable();
                    table.string('type', 20).notNullable();
                    table.string('legal_role', 30).nullable();
                    table.integer('job_role_id').unsigned().nullable().references('id').inTable('lgpd_parameters');
                    table.integer('department_id').unsigned().nullable().references('id').inTable('lgpd_parameters');
                    table.boolean('active').notNullable().defaultTo(true);
                    table.timestamp('created_at', { useTz: true });
                    table.timestamp('updated_at', { useTz: true });
                    table.unique(['company_id', 'user_id'], 'uq_lgpd_participant_user');
                    table.unique(['company_id', 'fin_emp_id'], 'uq_lgpd_participant_fin_emp');
                    table.index(['company_id', 'type', 'active']);
                });
            if (!(await db.schema.hasTable('lgpd_activities')))
                await db.schema.createTable('lgpd_activities', table => {
                    table.increments('id');
                    table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
                    table.string('name', 180).notNullable();
                    table.text('purpose').notNullable();
                    table.string('legal_basis', 40).nullable();
                    table.string('sensitive_legal_basis', 40).nullable();
                    table.string('data_subject_category', 120).notNullable();
                    table.text('retention_rule').nullable();
                    table.text('sharing_description').nullable();
                    table.boolean('international_transfer').notNullable().defaultTo(false);
                    table.boolean('active').notNullable().defaultTo(true);
                    table.timestamp('created_at', { useTz: true });
                    table.timestamp('updated_at', { useTz: true });
                    table.unique(['company_id', 'name'], 'uq_lgpd_activity_name');
                    table.index(['company_id', 'active']);
                });
            if (!(await db.schema.hasTable('lgpd_participant_activities')))
                await db.schema.createTable('lgpd_participant_activities', table => {
                    table.increments('id');
                    table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
                    table.integer('participant_id').unsigned().notNullable().references('id').inTable('lgpd_participants');
                    table.integer('activity_id').unsigned().notNullable().references('id').inTable('lgpd_activities');
                    table.integer('service_id').unsigned().nullable().references('id').inTable('lgpd_parameters');
                    table.boolean('active').notNullable().defaultTo(true);
                    table.timestamp('created_at', { useTz: true });
                    table.timestamp('updated_at', { useTz: true });
                    table.unique(['participant_id', 'activity_id'], 'uq_lgpd_participant_activity');
                    table.index(['company_id', 'active']);
                    table.index(['activity_id', 'active']);
                });
            for (const tableName of ['lgpd_dpos', 'lgpd_participants']) {
                const [references] = await db.rawQuery(`SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
             AND COLUMN_NAME = 'user_id' AND REFERENCED_TABLE_NAME = 'users'
             AND REFERENCED_COLUMN_NAME = 'id'`, [tableName]);
                if (!references.length) {
                    await db.schema.alterTable(tableName, table => {
                        table.foreign('user_id').references('id').inTable('users');
                    });
                }
            }
        });
    }
    async down() {
        for (const table of ['lgpd_participant_activities', 'lgpd_activities', 'lgpd_participants', 'lgpd_parameters', 'lgpd_dpos', 'lgpd_settings']) {
            this.schema.dropTable(table);
        }
    }
}
exports.default = default_1;
//# sourceMappingURL=1796900000000_lgpd_basic_records.js.map