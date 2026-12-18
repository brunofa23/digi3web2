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
const User_1 = __importDefault(require("./User"));
const Employee_1 = __importDefault(require("./Employee"));
const LgpdParticipantActivity_1 = __importDefault(require("./LgpdParticipantActivity"));
class LgpdParticipant extends Orm_1.BaseModel {
}
LgpdParticipant.table = 'lgpd_participants';
__decorate([
    (0, Orm_1.column)({ isPrimary: true }),
    __metadata("design:type", Number)
], LgpdParticipant.prototype, "id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdParticipant.prototype, "company_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "user_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "fin_emp_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "employee_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "name", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdParticipant.prototype, "type", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "legal_role", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "job_role_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "department_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "third_party_details", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Boolean)
], LgpdParticipant.prototype, "active", void 0);
__decorate([
    Orm_1.column.dateTime({ autoCreate: true }),
    __metadata("design:type", luxon_1.DateTime)
], LgpdParticipant.prototype, "createdAt", void 0);
__decorate([
    Orm_1.column.dateTime({ autoCreate: true, autoUpdate: true }),
    __metadata("design:type", luxon_1.DateTime)
], LgpdParticipant.prototype, "updatedAt", void 0);
__decorate([
    (0, Orm_1.belongsTo)(() => User_1.default, { foreignKey: 'user_id' }),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "user", void 0);
__decorate([
    (0, Orm_1.belongsTo)(() => Employee_1.default, { foreignKey: 'employee_id' }),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "employee", void 0);
__decorate([
    (0, Orm_1.hasMany)(() => LgpdParticipantActivity_1.default, { foreignKey: 'participant_id' }),
    __metadata("design:type", Object)
], LgpdParticipant.prototype, "activities", void 0);
exports.default = LgpdParticipant;
//# sourceMappingURL=LgpdParticipant.js.map