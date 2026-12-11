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
            table.text('meeting_course').nullable();
        });
        this.defer(async (db) => {
            const selections = await db.from('lgpd_entry_parameters as entry_parameter')
                .join('lgpd_parameters as parameter', 'parameter.id', 'entry_parameter.parameter_id')
                .where('parameter.category', 'MEETING_COURSE')
                .select('entry_parameter.entry_id', 'parameter.name');
            for (const selection of selections) {
                await db.from(this.tableName).where('id', selection.entry_id).whereNull('meeting_course').update({ meeting_course: selection.name });
            }
        });
    }
    async down() {
        this.schema.alterTable(this.tableName, table => {
            table.dropColumn('meeting_course');
        });
    }
}
exports.default = default_1;
//# sourceMappingURL=1796900000003_lgpd_entry_meeting_course_text.js.map