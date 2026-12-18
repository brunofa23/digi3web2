"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const luxon_1 = require("luxon");
const Orm_1 = global[Symbol.for('ioc.use')]("Adonis/Lucid/Orm");
const LgpdEntryParameter_1 = __importDefault(require("./LgpdEntryParameter"));
const LgpdEntryEvent_1 = __importDefault(require("./LgpdEntryEvent"));
const LgpdEntryMeeting_1 = __importDefault(require("./LgpdEntryMeeting"));
const LgpdPeriod_1 = __importDefault(require("./LgpdPeriod"));
class LgpdEntry extends Orm_1.BaseModel {
}
LgpdEntry.table = 'lgpd_entries';
__decorate([
    (0, Orm_1.column)({ isPrimary: true }),
    __metadata("design:type", Number)
], LgpdEntry.prototype, "id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdEntry.prototype, "period_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdEntry.prototype, "participant_activity_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdEntry.prototype, "participant_name", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdEntry.prototype, "participant_type", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdEntry.prototype, "activity_name", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "job_role_name", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "department_name", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Boolean)
], LgpdEntry.prototype, "physical_document", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Boolean)
], LgpdEntry.prototype, "digital_document", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdEntry.prototype, "retention_type", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdEntry.prototype, "sensitive_data_status", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "meeting_course", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "legal_supplier_notes", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "monitoring_notes", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "incident_prevention_notes", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "data_protection_notes", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "security_notes", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "action_plan_notes", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "incident_notes", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "collection_frequency", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "document_locations", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "collection_notes", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "notes", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdEntry.prototype, "status", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "reviewed_by", void 0);
__decorate([
    Orm_1.column.dateTime(),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "reviewed_at", void 0);
__decorate([
    Orm_1.column.dateTime({ autoCreate: true }),
    __metadata("design:type", luxon_1.DateTime)
], LgpdEntry.prototype, "createdAt", void 0);
__decorate([
    Orm_1.column.dateTime({ autoCreate: true, autoUpdate: true }),
    __metadata("design:type", luxon_1.DateTime)
], LgpdEntry.prototype, "updatedAt", void 0);
__decorate([
    (0, Orm_1.hasMany)(() => LgpdEntryParameter_1.default, { foreignKey: 'entry_id' }),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "parameters", void 0);
__decorate([
    (0, Orm_1.hasMany)(() => LgpdEntryEvent_1.default, { foreignKey: 'entry_id' }),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "events", void 0);
__decorate([
    (0, Orm_1.hasMany)(() => LgpdEntryMeeting_1.default, { foreignKey: 'entry_id' }),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "meetings", void 0);
__decorate([
    (0, Orm_1.belongsTo)(() => LgpdPeriod_1.default, { foreignKey: 'period_id' }),
    __metadata("design:type", Object)
], LgpdEntry.prototype, "period", void 0);
exports.default = LgpdEntry;
//# sourceMappingURL=LgpdEntry.js.map