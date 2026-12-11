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
const LgpdParticipant_1 = __importDefault(require("./LgpdParticipant"));
const LgpdActivity_1 = __importDefault(require("./LgpdActivity"));
const LgpdParameter_1 = __importDefault(require("./LgpdParameter"));
class LgpdParticipantActivity extends Orm_1.BaseModel {
}
LgpdParticipantActivity.table = 'lgpd_participant_activities';
__decorate([
    (0, Orm_1.column)({ isPrimary: true }),
    __metadata("design:type", Number)
], LgpdParticipantActivity.prototype, "id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdParticipantActivity.prototype, "company_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdParticipantActivity.prototype, "participant_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdParticipantActivity.prototype, "activity_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdParticipantActivity.prototype, "service_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Boolean)
], LgpdParticipantActivity.prototype, "active", void 0);
__decorate([
    Orm_1.column.dateTime({ autoCreate: true }),
    __metadata("design:type", luxon_1.DateTime)
], LgpdParticipantActivity.prototype, "createdAt", void 0);
__decorate([
    Orm_1.column.dateTime({ autoCreate: true, autoUpdate: true }),
    __metadata("design:type", luxon_1.DateTime)
], LgpdParticipantActivity.prototype, "updatedAt", void 0);
__decorate([
    (0, Orm_1.belongsTo)(() => LgpdParticipant_1.default, { foreignKey: 'participant_id' }),
    __metadata("design:type", Object)
], LgpdParticipantActivity.prototype, "participant", void 0);
__decorate([
    (0, Orm_1.belongsTo)(() => LgpdActivity_1.default, { foreignKey: 'activity_id' }),
    __metadata("design:type", Object)
], LgpdParticipantActivity.prototype, "activity", void 0);
__decorate([
    (0, Orm_1.belongsTo)(() => LgpdParameter_1.default, { foreignKey: 'service_id' }),
    __metadata("design:type", Object)
], LgpdParticipantActivity.prototype, "service", void 0);
exports.default = LgpdParticipantActivity;
//# sourceMappingURL=LgpdParticipantActivity.js.map