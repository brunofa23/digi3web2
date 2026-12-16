"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class AlterPeopleStreetNumberLength extends Schema_1.default {
    constructor() {
        super(...arguments);
        this.tableName = 'people';
    }
    async up() {
        this.schema.alterTable(this.tableName, (table) => {
            table.string('street_number', 15).alter();
        });
    }
    async down() {
        this.schema.alterTable(this.tableName, (table) => {
            table.string('street_number', 5).alter();
        });
    }
}
exports.default = AlterPeopleStreetNumberLength;
//# sourceMappingURL=1797279290000_alter_people_street_number_length.js.map