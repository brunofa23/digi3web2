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
class LgpdChange extends Orm_1.BaseModel {
}
LgpdChange.table = 'lgpd_changes';
__decorate([
    (0, Orm_1.column)({ isPrimary: true }),
    __metadata("design:type", Number)
], LgpdChange.prototype, "id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdChange.prototype, "company_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdChange.prototype, "entity", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdChange.prototype, "entity_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Number)
], LgpdChange.prototype, "author_id", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdChange.prototype, "author_name", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", Object)
], LgpdChange.prototype, "before_data", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdChange.prototype, "after_data", void 0);
__decorate([
    (0, Orm_1.column)(),
    __metadata("design:type", String)
], LgpdChange.prototype, "changed_fields", void 0);
__decorate([
    Orm_1.column.dateTime({ autoCreate: true }),
    __metadata("design:type", luxon_1.DateTime)
], LgpdChange.prototype, "createdAt", void 0);
__decorate([
    Orm_1.column.dateTime({ autoCreate: true, autoUpdate: true }),
    __metadata("design:type", luxon_1.DateTime)
], LgpdChange.prototype, "updatedAt", void 0);
exports.default = LgpdChange;
//# sourceMappingURL=LgpdChange.js.map