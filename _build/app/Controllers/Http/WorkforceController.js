"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Validator_1 = global[Symbol.for('ioc.use')]("Adonis/Core/Validator");
const BadRequestException_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Exceptions/BadRequestException"));
const Employee_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Employee"));
const JobRole_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/JobRole"));
const Department_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Department"));
const util_1 = global[Symbol.for('ioc.use')]("App/Services/util");
const AuditLogger_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Services/Audit/AuditLogger"));
const models = { employees: Employee_1.default, 'job-roles': JobRole_1.default, departments: Department_1.default };
class WorkforceController {
    async context({ auth, params }) {
        const user = await auth.use('api').authenticate();
        if (!(0, util_1.verifyPermission)(Boolean(user.superuser), auth.use('api').token?.meta.payload.permissions || [], 57)) {
            throw new BadRequestException_1.default('Sem permissão para estes cadastros.', 403, 'workforce_forbidden');
        }
        if (!Object.prototype.hasOwnProperty.call(models, params.resource))
            throw new BadRequestException_1.default('Cadastro inválido.', 404, 'workforce_resource');
        return { user, model: models[params.resource] };
    }
    async validate({ request, params }, companyId, id) {
        const nameRules = [Validator_1.rules.maxLength(120)];
        const unique = (field) => Validator_1.rules.unique({ table: models[params.resource].table, column: field, where: { company_id: companyId }, ...(id ? { whereNot: { id } } : {}) });
        if (params.resource !== 'employees')
            nameRules.push(unique('name'));
        const data = await request.validate({ schema: Validator_1.schema.create({
                name: Validator_1.schema.string({ trim: true }, nameRules),
                active: Validator_1.schema.boolean.optional(),
                ...(params.resource === 'employees' ? {
                    phone: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(30)]),
                    email: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.email(), Validator_1.rules.maxLength(255)]),
                    cpf: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(14)]),
                    rg: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(10)]),
                } : { description: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(255)]) }),
            }) });
        if (data.cpf) {
            if (!/^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(data.cpf))
                throw new BadRequestException_1.default('CPF inválido.', 422, 'employee_cpf');
            data.cpf = data.cpf.replace(/\D/g, '');
            let valid = !/^(\d)\1{10}$/.test(data.cpf);
            for (let size = 9; size <= 10; size++) {
                let sum = 0;
                for (let index = 0; index < size; index++)
                    sum += Number(data.cpf[index]) * (size + 1 - index);
                const digit = (sum * 10) % 11 % 10;
                valid = valid && digit === Number(data.cpf[size]);
            }
            if (!valid)
                throw new BadRequestException_1.default('CPF inválido.', 422, 'employee_cpf');
            const duplicate = Employee_1.default.query().where('company_id', companyId).where('cpf', data.cpf);
            if (id)
                duplicate.whereNot('id', id);
            if (await duplicate.first())
                throw new BadRequestException_1.default('CPF já cadastrado nesta empresa.', 422, 'employee_cpf_duplicate');
        }
        return data;
    }
    async index(ctx) {
        const { user, model } = await this.context(ctx);
        return ctx.response.ok(await model.query().where('company_id', user.companies_id).orderBy('name'));
    }
    async store(ctx) {
        const { user, model } = await this.context(ctx);
        const data = await this.validate(ctx, user.companies_id);
        const item = await model.create({ ...data, company_id: user.companies_id });
        await AuditLogger_1.default.record(ctx, { companiesId: user.companies_id, userId: user.id, action: 'create', entityTable: model.table, entityId: item.id, changedFields: Object.keys(data) });
        return ctx.response.created(item);
    }
    async update(ctx) {
        const { user, model } = await this.context(ctx);
        const item = await model.query().where('company_id', user.companies_id).where('id', ctx.params.id).firstOrFail();
        const data = await this.validate(ctx, user.companies_id, item.id);
        item.merge(data);
        await item.save();
        await AuditLogger_1.default.record(ctx, { companiesId: user.companies_id, userId: user.id, action: 'update', entityTable: model.table, entityId: item.id, changedFields: Object.keys(data) });
        return ctx.response.ok(item);
    }
}
exports.default = WorkforceController;
//# sourceMappingURL=WorkforceController.js.map