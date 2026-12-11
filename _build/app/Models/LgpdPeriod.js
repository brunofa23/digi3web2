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
Object.defineProperty(exports, "__esModule", { value: true });
const luxon_1 = require("luxon");
const Orm_1 = global[Symbol.for('ioc.use')]("Adonis/Lucid/Orm");
class LgpdPeriod extends Orm_1.BaseModel {
}
LgpdPeriod.table = 'lgpd_periods';
__decorate([
    (0, Orm_1.column)({ isPrimary: true }),
    __metadata("design:type", Number)
], LgpdPeriod.prototype, "id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdPeriod.prototype, "company_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdPeriod.prototype, "dpo_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdPeriod.prototype, "month", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdPeriod.prototype, "year", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdPeriod.prototype, "status", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdPeriod.prototype, "closed_by", void 0);
__decorate([
    Orm_1.column.dateTime(),
    __metadata("design:type", Object)
], LgpdPeriod.prototype, "closed_at", void 0);
__decorate([
    Orm_1.column.dateTime({ autoCreate: true }),
    __metadata("design:type", luxon_1.DateTime)
], LgpdPeriod.prototype, "createdAt", void 0);
__decorate([
    Orm_1.column.dateTime({ autoCreate: true, autoUpdate: true }),
    __metadata("design:type", luxon_1.DateTime)
], LgpdPeriod.prototype, "updatedAt", void 0);
exports.default = LgpdPeriod;
//# sourceMappingURL=LgpdPeriod.js.map