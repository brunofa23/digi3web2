"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    async up() {
        this.defer(async (db) => {
            for (const tableName of ['employees', 'job_roles', 'departments']) {
                if (await db.schema.hasTable(tableName))
                    continue;
                await db.schema.createTable(tableName, table => {
                    table.increments('id');
                    table.integer('company_id').unsigned().notNullable().references('id').inTable('companies');
                    table.string('name', 120).notNullable();
                    if (tableName === 'employees') {
                        table.string('phone', 30).nullable();
                        table.string('email', 255).nullable();
                        table.string('cpf', 11).nullable();
                        table.string('rg', 30).nullable();
                        table.unique(['company_id', 'cpf']);
                    }
                    else {
                        table.text('description').nullable();
                        table.unique(['company_id', 'name']);
                    }
                    table.boolean('active').notNullable().defaultTo(true);
                    table.timestamp('created_at', { useTz: true });
                    table.timestamp('updated_at', { useTz: true });
                    table.index(['company_id', 'active', 'name']);
                });
            }
            for (const [tableName, category] of [['job_roles', 'JOB_ROLE'], ['departments', 'DEPARTMENT']]) {
                const records = await db.from('lgpd_parameters').where('category', category);
                for (const record of records) {
                    const existing = await db.from(tableName).where('id', record.id).first();
                    if (!existing)
                        await db.table(tableName).insert({ id: record.id, company_id: record.company_id, name: record.name, description: record.description, active: record.active, created_at: record.created_at, updated_at: record.updated_at });
                }
                const field = tableName === 'job_roles' ? 'job_role_id' : 'department_id';
                const [keys] = await db.rawQuery(`SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lgpd_participants' AND COLUMN_NAME = ? AND REFERENCED_TABLE_NAME = 'lgpd_parameters'`, [field]);
                for (const key of keys)
                    await db.schema.alterTable('lgpd_participants', table => table.dropForeign(field, key.CONSTRAINT_NAME));
                const [newKeys] = await db.rawQuery(`SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lgpd_participants' AND COLUMN_NAME = ? AND REFERENCED_TABLE_NAME = ?`, [field, tableName]);
                if (!newKeys.length)
                    await db.schema.alterTable('lgpd_participants', table => table.foreign(field).references('id').inTable(tableName));
            }
            if (!(await db.schema.hasColumn('lgpd_participants', 'employee_id'))) {
                await db.schema.alterTable('lgpd_participants', table => {
                    table.integer('employee_id').unsigned().nullable().references('id').inTable('employees').after('fin_emp_id');
                    table.unique(['company_id', 'employee_id']);
                });
            }
            const legacy = await db.from('fin_emps as f').join('lgpd_participants as p', 'p.fin_emp_id', 'f.id')
                .whereColumn('p.company_id', 'f.companies_id').select('f.id', 'f.name', 'f.companies_id', 'f.inactive', 'f.excluded').distinct();
            for (const record of legacy) {
                if (!(await db.from('employees').where('id', record.id).first()))
                    await db.table('employees').insert({ id: record.id, company_id: record.companies_id, name: record.name, active: !record.inactive && !record.excluded, created_at: new Date(), updated_at: new Date() });
                await db.from('lgpd_participants').where('company_id', record.companies_id).where('fin_emp_id', record.id).whereNull('employee_id').update({ employee_id: record.id });
            }
        });
    }
    async down() {
        throw new Error('Esta migration preserva cadastros compartilhados. Reverta com uma migration de dados específica para evitar perda de funcionários, cargos e setores.');
    }
}
exports.default = default_1;
//# sourceMappingURL=1796900000008_shared_workforce_records.js.map