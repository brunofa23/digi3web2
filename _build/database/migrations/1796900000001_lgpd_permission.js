"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    async up() {
        this.defer(async (db) => {
            const id = 57;
            const name = 'LGPD';
            const existing = await db.from('permissiongroups').where('id', id).first();
            if (existing && existing.name !== name)
                throw new Error('O ID 57 já pertence a outra permissão.');
            if (!existing)
                await db.table('permissiongroups').insert({ id, name, desc: 'Acesso aos cadastros e processos LGPD.', inactive: false, created_at: new Date(), updated_at: new Date() });
            const admin = await db.from('usergroups').where('id', 1).first();
            if (admin && !(await db.from('groupxpermissions').where('usergroup_id', 1).where('permissiongroup_id', id).whereNull('companies_id').first())) {
                await db.table('groupxpermissions').insert({ usergroup_id: 1, permissiongroup_id: id, companies_id: null, created_at: new Date(), updated_at: new Date() });
            }
        });
    }
    async down() {
        this.defer(async (db) => {
            await db.from('groupxpermissions').where('permissiongroup_id', 57).delete();
            await db.from('permissiongroups').where('id', 57).where('name', 'LGPD').delete();
        });
    }
}
exports.default = default_1;
//# sourceMappingURL=1796900000001_lgpd_permission.js.map