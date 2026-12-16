"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class default_1 extends Schema_1.default {
    constructor() {
        super(...arguments);
        this.tableName = 'lgpd_entry_meetings';
    }
    async up() {
        this.schema.createTable(this.tableName, table => {
            table.increments('id');
            table.integer('entry_id').unsigned().notNullable().references('id').inTable('lgpd_entries');
            table.string('description', 1000).notNullable();
            table.date('meeting_date').notNullable();
            table.string('meeting_time', 5).notNullable();
            table.timestamp('created_at', { useTz: true });
            table.timestamp('updated_at', { useTz: true });
            table.index(['entry_id', 'meeting_date', 'meeting_time']);
        });
    }
    async down() {
        this.schema.dropTable(this.tableName);
    }
}
exports.default = default_1;
//# sourceMappingURL=1796900000010_lgpd_entry_meetings.js.map