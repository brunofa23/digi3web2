"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    async up() {
        this.schema.createTable('lgpd_periods', table => {
            table.increments('id');
            table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
            table.integer('dpo_id').unsigned().notNullable().references('id').inTable('lgpd_dpos');
            table.integer('month').unsigned().notNullable();
            table.integer('year').unsigned().notNullable();
            table.string('status', 20).notNullable().defaultTo('OPEN');
            table.integer('closed_by').unsigned().nullable().references('id').inTable('users');
            table.timestamp('closed_at', { useTz: true }).nullable();
            table.timestamp('created_at', { useTz: true });
            table.timestamp('updated_at', { useTz: true });
            table.unique(['company_id', 'year', 'month'], 'uq_lgpd_period_company_month');
            table.index(['company_id', 'status']);
        });
        this.schema.createTable('lgpd_entries', table => {
            table.increments('id');
            table.integer('period_id').unsigned().notNullable().references('id').inTable('lgpd_periods');
            table.integer('participant_activity_id').unsigned().notNullable().references('id').inTable('lgpd_participant_activities');
            table.string('participant_name', 120).notNullable();
            table.string('participant_type', 20).notNullable();
            table.string('activity_name', 180).notNullable();
            table.string('job_role_name', 120).nullable();
            table.string('department_name', 120).nullable();
            table.boolean('physical_document').notNullable().defaultTo(false);
            table.boolean('digital_document').notNullable().defaultTo(false);
            table.string('retention_type', 20).notNullable().defaultTo('UNDEFINED');
            table.string('sensitive_data_status', 30).notNullable().defaultTo('PENDING_REVIEW');
            table.text('notes').nullable();
            table.string('status', 20).notNullable().defaultTo('PENDING');
            table.integer('reviewed_by').unsigned().nullable().references('id').inTable('users');
            table.timestamp('reviewed_at', { useTz: true }).nullable();
            table.timestamp('created_at', { useTz: true });
            table.timestamp('updated_at', { useTz: true });
            table.unique(['period_id', 'participant_activity_id'], 'uq_lgpd_entry_period_link');
            table.index(['period_id', 'status']);
        });
        this.schema.createTable('lgpd_entry_parameters', table => {
            table.increments('id');
            table.integer('entry_id').unsigned().notNullable().references('id').inTable('lgpd_entries');
            table.integer('parameter_id').unsigned().notNullable().references('id').inTable('lgpd_parameters');
            table.timestamp('created_at', { useTz: true });
            table.timestamp('updated_at', { useTz: true });
            table.unique(['entry_id', 'parameter_id'], 'uq_lgpd_entry_parameter');
            table.index('parameter_id');
        });
        this.schema.createTable('lgpd_entry_events', table => {
            table.increments('id');
            table.integer('entry_id').unsigned().notNullable().references('id').inTable('lgpd_entries');
            table.string('type', 20).notNullable();
            table.date('event_date').notNullable();
            table.text('description').nullable();
            table.timestamp('created_at', { useTz: true });
            table.timestamp('updated_at', { useTz: true });
            table.index(['entry_id', 'event_date']);
        });
    }
    async down() {
        for (const table of ['lgpd_entry_events', 'lgpd_entry_parameters', 'lgpd_entries', 'lgpd_periods'])
            this.schema.dropTable(table);
    }
}
exports.default = default_1;
//# sourceMappingURL=1796900000002_lgpd_monthly_sheet.js.map