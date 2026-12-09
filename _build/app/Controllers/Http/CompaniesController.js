"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const BadRequestException_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Exceptions/BadRequestException"));
const Company_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Company"));
const Database_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Database"));
const Validator_1 = global[Symbol.for('ioc.use')]("Adonis/Core/Validator");
const Entity_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Entity"));
const validations_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Services/Validations/validations"));
const CompanyValidator_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Validators/CompanyValidator"));
const googledrive_1 = global[Symbol.for('ioc.use')]("App/Services/googleDrive/googledrive");
class CompaniesController {
    ensureDigi3Superuser(authenticate) {
        if (!authenticate.superuser || Number(authenticate.companies_id) !== 1) {
            throw new BadRequestException_1.default('Acesso permitido somente ao superusuário da empresa Digi3', 403, 'company_admin_forbidden');
        }
    }
    validateUploadLimit(value) {
        if (value !== null && value !== undefined && (value < 0 || value > 150)) {
            throw new BadRequestException_1.default('O limite de upload deve ser 0 ou um valor entre 1 MB e 150 MB.', 422, 'company_error_upload_limit');
        }
    }
    validateIssqnRate(value) {
        if (value !== null && value !== undefined &&
            Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) {
            throw new BadRequestException_1.default('A alíquota ISSQN deve ter no máximo duas casas decimais.', 422, 'company_issqn_precision');
        }
    }
    async recalculateActIssqn(companyId, rate, trx) {
        await trx.rawQuery(`UPDATE emoluments
       SET issqn_amount = IF(do_not_withhold_issqn, 0, ROUND(emolument_amount * ? / 100, 2)),
           price = emolument_amount + recompe_amount + tfj_amount + IF(do_not_withhold_issqn, 0, ROUND(emolument_amount * ? / 100, 2))
       WHERE companies_id = ? AND type = 'ATO'`, [rate, rate, companyId]);
    }
    async currentIssqn({ auth, response }) {
        const user = await auth.use('api').authenticate();
        const company = await Company_1.default.findOrFail(user.companies_id);
        return response.ok({ issqn: company.issqn });
    }
    async updateCurrentIssqn({ auth, request, response }) {
        const user = await auth.use('api').authenticate();
        const { issqn } = await request.validate({ schema: Validator_1.schema.create({
                issqn: Validator_1.schema.number([Validator_1.rules.range(0, 100)]),
            }) });
        this.validateIssqnRate(issqn);
        await Database_1.default.transaction(async (trx) => {
            const company = await Company_1.default.query({ client: trx })
                .where('id', user.companies_id).forUpdate().firstOrFail();
            company.issqn = issqn;
            await company.save();
            await this.recalculateActIssqn(company.id, issqn, trx);
        });
        return response.ok({ issqn });
    }
    async validateFinEntityLink(authenticate, finEntityId, companyId) {
        if (!finEntityId)
            return;
        const entity = await Entity_1.default
            .query()
            .where('id', finEntityId)
            .where('companies_id', authenticate.companies_id)
            .first();
        if (!entity) {
            throw new BadRequestException_1.default('Entidade financeira inválida para a empresa logada', 400, 'company_error_fin_entity');
        }
        const linkedCompany = await Company_1.default
            .query()
            .where('fin_entity_id', finEntityId)
            .if(companyId, query => {
            query.andWhereNot('id', companyId);
        })
            .first();
        if (linkedCompany) {
            throw new BadRequestException_1.default('Entidade financeira já vinculada a outra empresa', 400, 'company_error_fin_entity_linked');
        }
    }
    async index({ auth, response, request }) {
        const authenticate = await auth.use('api').authenticate();
        this.ensureDigi3Superuser(authenticate);
        const { status, cloud } = request.only(['status', 'cloud']);
        const cloudFilter = cloud !== undefined && cloud !== null && cloud !== '' ? Number(cloud) : null;
        if (cloudFilter !== null && !Number.isFinite(cloudFilter)) {
            throw new BadRequestException_1.default('Filtro de nuvem inválido', 400, 'company_error_cloud_filter');
        }
        try {
            const data = await Company_1.default
                .query()
                .preload('typebooks')
                .preload('situations')
                .preload('finentity')
                .withCount('attachments', (attachmentsQuery) => {
                attachmentsQuery.whereNull('deleted_at');
            })
                .if(status !== undefined && status !== null && status !== '', query => {
                query.where('status', status);
            })
                .if(cloud !== undefined && cloud !== null && cloud !== '', query => {
                query.where('cloud', cloudFilter);
            });
            return response.status(200).send(data);
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 401, 'erro');
        }
    }
    async store({ auth, request, response }) {
        const authenticate = await auth.use('api').authenticate();
        this.ensureDigi3Superuser(authenticate);
        const body = await request.validate(CompanyValidator_1.default);
        const { situation_ids: situationIds, ...companyPayload } = body;
        this.validateIssqnRate(companyPayload.issqn);
        this.validateUploadLimit(companyPayload.max_upload_size_mb);
        await this.validateFinEntityLink(authenticate, companyPayload.fin_entity_id);
        const companyByName = await Company_1.default.findBy('name', companyPayload.name);
        if (companyByName) {
            let errorValidation = await new validations_1.default('company_error_101');
            throw new BadRequestException_1.default(errorValidation['messages'], errorValidation.status, errorValidation.code);
        }
        const companyByShortname = await Company_1.default.findBy('shortname', companyPayload.shortname);
        if (companyByShortname) {
            let errorValidation = await new validations_1.default('company_error_102');
            throw new BadRequestException_1.default(errorValidation.messages, errorValidation.status, errorValidation.code);
        }
        try {
            const data = await Company_1.default.create(companyPayload);
            await data.related('situations').sync(situationIds || []);
            await data.load('situations');
            await data.load('finentity');
            let parent = await (0, googledrive_1.sendSearchOrCreateFolder)(data.foldername, data.cloud);
            let successValidation = await new validations_1.default('company_success_100');
            return response.status(201).send({ data, idfoder: parent, successValidation: successValidation.code });
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 401);
        }
    }
    async show({ auth, params, response }) {
        const authenticate = await auth.use('api').authenticate();
        this.ensureDigi3Superuser(authenticate);
        const data = await Company_1.default
            .query()
            .preload('situations')
            .preload('finentity')
            .where('id', params.id)
            .first();
        return response.send(data);
    }
    async update({ auth, request, response }) {
        const authenticate = await auth.use('api').authenticate();
        this.ensureDigi3Superuser(authenticate);
        const companyId = Number(request.param('id'));
        if (!companyId) {
            throw new BadRequestException_1.default('Empresa inválida', 400, 'company_error_update');
        }
        const body = await request.validate(CompanyValidator_1.default);
        this.validateIssqnRate(body.issqn);
        const situationIds = body.situation_ids || [];
        this.validateUploadLimit(body.max_upload_size_mb);
        const data = await Company_1.default.findOrFail(companyId);
        const nextIssqn = body.issqn === undefined ? data.issqn : body.issqn;
        if (body.issqn === null && data.issqn !== null) {
            throw new BadRequestException_1.default('Informe 0% para zerar a alíquota ISSQN.', 422, 'company_issqn_required');
        }
        const issqnChanged = (nextIssqn === null) !== (data.issqn === null) ||
            (nextIssqn !== null && Number(nextIssqn) !== Number(data.issqn));
        await this.validateFinEntityLink(authenticate, body.fin_entity_id, companyId);
        if (body.name !== data.name) {
            const companyByName = await Company_1.default.query()
                .where('name', body.name)
                .andWhereNot('id', companyId)
                .first();
            if (companyByName) {
                let errorValidation = await new validations_1.default('company_error_101');
                throw new BadRequestException_1.default(errorValidation.messages, errorValidation.status, errorValidation.code);
            }
        }
        if (body.shortname !== data.shortname) {
            const companyByShortname = await Company_1.default.query()
                .where('shortname', body.shortname)
                .andWhereNot('id', companyId)
                .first();
            if (companyByShortname) {
                let errorValidation = await new validations_1.default('company_error_102');
                throw new BadRequestException_1.default(errorValidation.messages, errorValidation.status, errorValidation.code);
            }
        }
        data.merge({
            name: body.name,
            shortname: body.shortname,
            address: body.address,
            number: body.number,
            complement: body.complement,
            postalcode: body.postalcode,
            district: body.district,
            city: body.city,
            state: body.state,
            cnpj: body.cnpj,
            responsablename: body.responsablename,
            phoneresponsable: body.phoneresponsable,
            email: body.email,
            status: body.status,
            issqn: nextIssqn,
            cloud: body.cloud,
            use_device_control: body.use_device_control || false,
            use_device_cookie_control: body.use_device_cookie_control || false,
            module_books: body.module_books || false,
            module_financial: body.module_financial || false,
            module_lgpd: body.module_lgpd || false,
            module_order_certificates: body.module_order_certificates || false,
            obs: body.obs || '',
            licence_value: body.licence_value || null,
            due_date: body.due_date || null,
            fin_entity_id: body.fin_entity_id || null,
            max_upload_size_mb: body.max_upload_size_mb ?? null,
        });
        await Database_1.default.transaction(async (trx) => {
            data.useTransaction(trx);
            await data.save();
            if (issqnChanged && nextIssqn !== null) {
                await this.recalculateActIssqn(companyId, Number(nextIssqn), trx);
            }
            await data.related('situations').sync(situationIds, true, trx);
        });
        const updatedData = await Company_1.default.query()
            .where('id', companyId).preload('situations').preload('finentity').firstOrFail();
        let successValidation = await new validations_1.default('company_success_101');
        return response.status(201).send({
            data: updatedData,
            params: companyId,
            successValidation: successValidation.code
        });
    }
}
exports.default = CompaniesController;
//# sourceMappingURL=CompaniesController.js.map