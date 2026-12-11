"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    async up() {
        this.defer(async (db) => {
            const [indexes] = await db.rawQuery(`SELECT INDEX_NAME FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND NON_UNIQUE = 0
         GROUP BY INDEX_NAME HAVING COUNT(*) = 1 AND MAX(COLUMN_NAME) = 'id'`);
            if (indexes.length)
                return;
            const duplicate = await db.from('users').select('id').groupBy('id').havingRaw('COUNT(*) > 1').first();
            if (duplicate) {
                throw new Error('Não foi possível criar as referências LGPD: existem IDs duplicados em users.');
            }
            await db.schema.alterTable('users', table => {
                table.unique(['id'], 'uq_users_id_lgpd');
            });
        });
    }
    async down() {
        this.defer(async (db) => {
            const [indexes] = await db.rawQuery(`SELECT INDEX_NAME FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_id_lgpd'`);
            if (!indexes.length)
                return;
            await db.schema.alterTable('users', table => {
                table.dropUnique(['id'], 'uq_users_id_lgpd');
            });
        });
    }
}
exports.default = default_1;
//# sourceMappingURL=1796899999999_users_unique_id_for_lgpd.js.map