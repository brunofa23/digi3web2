"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Validator_1 = global[Symbol.for('ioc.use')]("Adonis/Core/Validator");
const BadRequestException_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Exceptions/BadRequestException"));
const Company_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Company"));
const User_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/User"));
const Employee_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Employee"));
const JobRole_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/JobRole"));
const Department_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Department"));
const LgpdSetting_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdSetting"));
const LgpdDpo_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdDpo"));
const LgpdParameter_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdParameter"));
const LgpdParticipant_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdParticipant"));
const LgpdActivity_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdActivity"));
const LgpdParticipantActivity_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdParticipantActivity"));
const util_1 = global[Symbol.for('ioc.use')]("App/Services/util");
const AuditLogger_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Services/Audit/AuditLogger"));
const LgpdInventoryController_1 = __importDefault(require("./LgpdInventoryController"));
const LgpdInventoryService_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Services/Lgpd/LgpdInventoryService"));
const Database_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Database"));
const categories = ['SERVICE', 'DOCUMENT_LOCATION', 'DATA_TYPE', 'SENSITIVE_DATA_TYPE', 'INCIDENT', 'ACTION_PLAN', 'NETWORK', 'STORAGE', 'SYSTEM', 'SECURITY', 'DATA_PROTECTION', 'INCIDENT_PREVENTION', 'LEGAL_SUPPLIER_MANAGEMENT', 'MONITORING', 'REPORT', 'PROCESSING_TYPE', 'RISK_SCALE'];
const legalBases = ['CONSENT', 'LEGAL_OBLIGATION', 'PUBLIC_POLICY', 'RESEARCH', 'CONTRACT', 'LEGAL_CLAIMS', 'LIFE_PROTECTION', 'HEALTH_PROTECTION', 'LEGITIMATE_INTEREST', 'CREDIT_PROTECTION'];
const sensitiveBases = ['CONSENT', 'LEGAL_OBLIGATION', 'PUBLIC_POLICY', 'RESEARCH', 'LEGAL_CLAIMS', 'LIFE_PROTECTION', 'HEALTH_PROTECTION', 'FRAUD_PREVENTION'];
const models = { dpos: LgpdDpo_1.default, parameters: LgpdParameter_1.default, participants: LgpdParticipant_1.default, activities: LgpdActivity_1.default, links: LgpdParticipantActivity_1.default };
class LgpdController {
    async context(auth) {
        const user = await auth.use('api').authenticate();
        const permissions = auth.use('api').token?.meta.payload.permissions || [];
        if (!(0, util_1.verifyPermission)(Boolean(user.superuser), permissions, 57))
            throw new BadRequestException_1.default('Sem permissão para o módulo LGPD.', 403, 'lgpd_forbidden');
        const company = await Company_1.default.findOrFail(user.companies_id);
        if (!company.module_lgpd)
            throw new BadRequestException_1.default('Módulo LGPD desabilitado para esta empresa.', 403, 'lgpd_disabled');
        return { user, company };
    }
    async saveDpo(ctx) {
        const { company, user } = await this.context(ctx.auth);
        const data = await this.validate('dpos', ctx.request, Boolean(ctx.params.id));
        await this.checkLinks('dpos', data, company.id);
        const item = await Database_1.default.transaction(async (trx) => {
            await Company_1.default.query({ client: trx }).where('id', company.id).forUpdate().firstOrFail();
            const record = ctx.params.id ? await LgpdDpo_1.default.query({ client: trx }).where('id', ctx.params.id).where('company_id', company.id).forUpdate().firstOrFail() : new LgpdDpo_1.default();
            record.useTransaction(trx);
            const active = data.active === undefined ? (record.$isPersisted ? record.active : true) : data.active;
            if (active && (!record.$isPersisted || !record.active)) {
                const other = await LgpdDpo_1.default.query({ client: trx }).where('company_id', company.id).where('active', true).whereNot('id', record.id || 0).first();
                if (other)
                    throw new BadRequestException_1.default('Já existe encarregado ativo. Encerre a designação anterior antes de cadastrar outra.', 422, 'lgpd_dpo_active');
            }
            const start = data.start_date === undefined ? record.start_date : data.start_date;
            const end = data.end_date === undefined ? record.end_date : data.end_date;
            if (start && end && end < start)
                throw new BadRequestException_1.default('O término não pode anteceder o início da designação.', 422, 'lgpd_dpo_dates');
            record.merge({ ...data, company_id: company.id, active });
            await record.save();
            return record;
        });
        await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: ctx.params.id ? 'update' : 'create', entityTable: 'lgpd_dpos', entityId: item.id, changedFields: Object.keys(data) });
        return ctx.response.ok(item);
    }
    thirdParty(value) {
        return JSON.stringify(LgpdInventoryService_1.default.details(value, [
            { key: 'service', label: 'Serviço prestado' }, { key: 'access', label: 'Tipo de acesso' },
            { key: 'responsibilities', label: 'Responsabilidades' }, { key: 'has_contract', label: 'Existe contrato', type: 'boolean' },
        ]));
    }
    model(resource) {
        if (!Object.prototype.hasOwnProperty.call(models, resource))
            throw new BadRequestException_1.default('Cadastro LGPD inválido.', 404, 'lgpd_resource');
        return models[resource];
    }
    async validate(resource, request, partial = false) {
        const text = (length = 255) => Validator_1.schema.string({ trim: true }, [Validator_1.rules.maxLength(length)]);
        const optionalText = (length = 255) => Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(length)]);
        const id = () => Validator_1.schema.number.nullableAndOptional([Validator_1.rules.unsigned()]);
        const fields = {
            dpos: { name: text(120), email: Validator_1.schema.string({ trim: true }, [Validator_1.rules.email(), Validator_1.rules.maxLength(255)]), phone: optionalText(30), communication_channel: optionalText(255), user_id: id(), start_date: Validator_1.schema.date(), end_date: Validator_1.schema.date.nullableAndOptional(), active: Validator_1.schema.boolean.optional() },
            parameters: { category: Validator_1.schema.enum(categories), name: text(120), description: optionalText(), active: Validator_1.schema.boolean.optional() },
            participants: { user_id: id(), employee_id: id(), name: optionalText(120), type: Validator_1.schema.enum(['INTERNAL', 'THIRD_PARTY']), legal_role: Validator_1.schema.enum.nullableAndOptional(['CONTROLADOR', 'OPERADOR', 'CONTROLADOR_CONJUNTO', 'NAO_APLICAVEL', 'A_CLASSIFICAR']), job_role_id: id(), department_id: id(), active: Validator_1.schema.boolean.optional() },
            activities: { name: text(180), purpose: text(5000), legal_basis: Validator_1.schema.enum.nullableAndOptional(legalBases), sensitive_legal_basis: Validator_1.schema.enum.nullableAndOptional(sensitiveBases), data_subject_category: text(120), retention_rule: optionalText(5000), sharing_description: optionalText(5000), international_transfer: Validator_1.schema.boolean.optional(), active: Validator_1.schema.boolean.optional() },
            links: { participant_id: Validator_1.schema.number([Validator_1.rules.unsigned()]), activity_id: Validator_1.schema.number([Validator_1.rules.unsigned()]), service_id: id(), active: Validator_1.schema.boolean.optional() },
        }[resource];
        if (!fields)
            throw new BadRequestException_1.default('Cadastro LGPD inválido.', 404, 'lgpd_resource');
        if (partial) {
            return request.validate({ schema: Validator_1.schema.create({
                    ...fields,
                    ...(resource === 'dpos' ? { name: optionalText(120), email: Validator_1.schema.string.optional({ trim: true }, [Validator_1.rules.email()]), start_date: Validator_1.schema.date.optional() } : {}),
                    ...(resource === 'parameters' ? { category: Validator_1.schema.enum.optional(categories), name: optionalText(120) } : {}),
                    ...(resource === 'participants' ? { type: Validator_1.schema.enum.optional(['INTERNAL', 'THIRD_PARTY']) } : {}),
                    ...(resource === 'activities' ? { name: optionalText(180), purpose: optionalText(5000), data_subject_category: optionalText(120) } : {}),
                    ...(resource === 'links' ? { participant_id: Validator_1.schema.number.optional(), activity_id: Validator_1.schema.number.optional() } : {}),
                }) });
        }
        return request.validate({ schema: Validator_1.schema.create(fields) });
    }
    async checkLinks(resource, data, companyId, current = {}) {
        if (data.user_id) {
            const user = await User_1.default.query().where('id', data.user_id).where('companies_id', companyId).first();
            if (!user)
                throw new BadRequestException_1.default('Usuário não pertence à empresa.', 422, 'lgpd_user_company');
        }
        if (data.employee_id) {
            const query = Employee_1.default.query().where('id', data.employee_id).where('company_id', companyId);
            if (data.employee_id !== current.employee_id)
                query.where('active', true);
            const employee = await query.first();
            if (!employee)
                throw new BadRequestException_1.default('Funcionário não pertence à empresa ou está inativo.', 422, 'lgpd_employee_company');
        }
        for (const [field, model] of [['job_role_id', JobRole_1.default], ['department_id', Department_1.default]]) {
            if (!data[field])
                continue;
            const query = model.query().where('id', data[field]).where('company_id', companyId);
            if (data[field] !== current[field])
                query.where('active', true);
            const record = await query.first();
            if (!record)
                throw new BadRequestException_1.default(`Cadastro ${field} inválido para esta empresa ou inativo.`, 422, 'lgpd_workforce_company');
        }
        for (const [field, category] of [['service_id', 'SERVICE']]) {
            if (!data[field])
                continue;
            const parameter = await LgpdParameter_1.default.query().where('id', data[field]).where('company_id', companyId).where('category', category).where('active', true).first();
            if (!parameter)
                throw new BadRequestException_1.default(`Parâmetro ${field} inválido.`, 422, 'lgpd_parameter_company');
        }
        if (resource === 'links') {
            for (const [field, model] of [['participant_id', LgpdParticipant_1.default], ['activity_id', LgpdActivity_1.default]]) {
                if (!data[field])
                    continue;
                const record = await model.query().where('id', data[field]).where('company_id', companyId).where('active', true).first();
                if (!record)
                    throw new BadRequestException_1.default(`Vínculo ${field} inválido.`, 422, 'lgpd_link_company');
            }
        }
    }
    async settings({ auth, response }) {
        const { company } = await this.context(auth);
        const settings = await LgpdSetting_1.default.query().where('company_id', company.id).first();
        return response.ok({ enabled: company.module_lgpd, notes: settings?.notes || null, profile: settings?.profile || 'COMPANY', eligibility_notes: settings?.eligibility_notes || null });
    }
    async saveSettings(ctx) {
        const { auth, request, response } = ctx;
        const { company, user } = await this.context(auth);
        const { notes, profile, eligibility_notes } = await request.validate({ schema: Validator_1.schema.create({ notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]), profile: Validator_1.schema.enum.optional(['NOTARY', 'COMPANY']), eligibility_notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]) }) });
        const settings = await LgpdSetting_1.default.firstOrCreate({ company_id: company.id }, { company_id: company.id });
        settings.notes = notes || null;
        if (profile !== undefined)
            settings.profile = profile;
        if (eligibility_notes !== undefined)
            settings.eligibility_notes = eligibility_notes;
        await settings.save();
        await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: 'update', entityTable: 'lgpd_settings', entityId: settings.id, changedFields: ['notes', ...(profile !== undefined ? ['profile'] : []), ...(eligibility_notes !== undefined ? ['eligibility_notes'] : [])] });
        return response.ok({ enabled: company.module_lgpd, notes: settings.notes, profile: settings.profile, eligibility_notes: settings.eligibility_notes });
    }
    async users({ auth, response }) {
        const { company } = await this.context(auth);
        return response.ok(await User_1.default.query().select('id', 'name', 'email').where('companies_id', company.id).where('status', true).orderBy('name'));
    }
    async employees({ auth, response }) {
        const { company } = await this.context(auth);
        return response.ok(await Employee_1.default.query().select('id', 'name', 'active').where('company_id', company.id).orderBy('name'));
    }
    async index({ auth, params, request, response }) {
        const { company } = await this.context(auth);
        const model = this.model(params.resource);
        const query = model.query().where('company_id', company.id);
        if (params.resource === 'parameters')
            query.whereNotIn('category', ['JOB_ROLE', 'DEPARTMENT']);
        if (params.resource === 'parameters' && request.input('category'))
            query.where('category', request.input('category'));
        return response.ok(await query.orderBy('id', 'desc').limit(500));
    }
    async store(ctx) {
        if (ctx.params.resource === 'activities')
            return new LgpdInventoryController_1.default().saveActivity(ctx);
        if (ctx.params.resource === 'dpos')
            return this.saveDpo(ctx);
        const { auth, params, request, response } = ctx;
        const { company, user } = await this.context(auth);
        const model = this.model(params.resource);
        const data = await this.validate(params.resource, request);
        await this.checkLinks(params.resource, data, company.id);
        if (params.resource === 'participants') {
            if (data.type === 'INTERNAL' && Number(Boolean(data.user_id)) + Number(Boolean(data.employee_id)) !== 1)
                throw new BadRequestException_1.default('Selecione um usuário ou funcionário interno.', 422, 'lgpd_internal_user');
            if (data.type === 'THIRD_PARTY' && (!data.name || data.user_id || data.employee_id))
                throw new BadRequestException_1.default('Informe o nome do terceiro sem vínculo interno.', 422, 'lgpd_third_party');
            if (data.user_id || data.employee_id)
                data.name = null;
            if (request.input('third_party_details') !== undefined)
                data.third_party_details = this.thirdParty(request.input('third_party_details'));
        }
        const item = await model.create({ ...data, company_id: company.id });
        await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: 'create', entityTable: model.table, entityId: item.id, changedFields: Object.keys(data) });
        return response.created(item);
    }
    async update(ctx) {
        if (ctx.params.resource === 'activities')
            return new LgpdInventoryController_1.default().saveActivity(ctx);
        if (ctx.params.resource === 'dpos')
            return this.saveDpo(ctx);
        const { auth, params, request, response } = ctx;
        const { company, user } = await this.context(auth);
        const model = this.model(params.resource);
        const query = model.query().where('id', params.id).where('company_id', company.id);
        if (params.resource === 'parameters')
            query.whereNotIn('category', ['JOB_ROLE', 'DEPARTMENT']);
        const item = await query.firstOrFail();
        const data = await this.validate(params.resource, request, true);
        await this.checkLinks(params.resource, data, company.id, item.$attributes);
        if (params.resource === 'participants') {
            const type = data.type || item.$attributes.type;
            const userId = data.user_id === undefined ? item.$attributes.user_id : data.user_id;
            const employeeId = data.employee_id === undefined ? item.$attributes.employee_id : data.employee_id;
            const name = data.name === undefined ? item.$attributes.name : data.name;
            if (type === 'INTERNAL' && Number(Boolean(userId)) + Number(Boolean(employeeId)) !== 1)
                throw new BadRequestException_1.default('Selecione um usuário ou funcionário interno.', 422, 'lgpd_internal_user');
            if (type === 'THIRD_PARTY' && (!name || userId || employeeId))
                throw new BadRequestException_1.default('Informe o nome do terceiro sem vínculo interno.', 422, 'lgpd_third_party');
            if (userId || employeeId)
                data.name = null;
            if (request.input('third_party_details') !== undefined)
                data.third_party_details = this.thirdParty(request.input('third_party_details'));
            data.fin_emp_id = null;
        }
        item.merge(data);
        await item.save();
        await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: 'update', entityTable: model.table, entityId: item.id, changedFields: Object.keys(data) });
        return response.ok(item);
    }
}
exports.default = LgpdController;
//# sourceMappingURL=LgpdController.js.map