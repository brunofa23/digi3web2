"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Database_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Database"));
const Service_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Service"));
const Emolument_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Emolument"));
const Company_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Company"));
const ServiceValidator_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Validators/ServiceValidator"));
const BadRequestException_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Exceptions/BadRequestException"));
class ServicesController {
    async index({ auth, request, response }) {
        const authenticate = await auth.use('api').authenticate();
        try {
            const query = Service_1.default.query()
                .where('companies_id', authenticate.companies_id)
                .orderBy('name', 'asc');
            const inactive = request.input('inactive');
            if (inactive !== undefined) {
                const boolInactive = inactive === true || inactive === 'true' || inactive === 1 || inactive === '1';
                query.where('inactive', boolInactive);
            }
            const emolumentId = request.input('emolumentId');
            if (emolumentId !== undefined && emolumentId !== null && emolumentId !== '') {
                const id = Number(emolumentId);
                if (!Number.isSafeInteger(id) || id <= 0) {
                    return response.badRequest({ message: 'Emolumento inválido' });
                }
                query.whereHas('emoluments', (emoluments) => {
                    emoluments.where('emoluments.id', id)
                        .where('emoluments.companies_id', authenticate.companies_id);
                });
            }
            const items = await query;
            if (!items.length)
                return response.status(200).send([]);
            const totals = await Database_1.default.from('emolument_service as es')
                .innerJoin('emoluments as e', 'e.id', 'es.emolument_id')
                .where('es.companies_id', authenticate.companies_id)
                .where('e.companies_id', authenticate.companies_id)
                .whereIn('es.service_id', items.map((item) => item.id))
                .groupBy('es.service_id')
                .select('es.service_id')
                .sum('e.price as total');
            const totalsByService = new Map(totals.map((row) => [Number(row.service_id), Number(row.total)]));
            return response.status(200).send(items.map((item) => ({
                ...item.serialize(),
                emolumentsTotal: totalsByService.get(item.id) ?? 0,
            })));
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 400, 'erro ao listar serviços');
        }
    }
    async show({ auth, params, response }) {
        const authenticate = await auth.use('api').authenticate();
        try {
            const item = await Service_1.default.query()
                .where('companies_id', authenticate.companies_id)
                .where('id', params.id)
                .preload('emoluments')
                .firstOrFail();
            const company = await Company_1.default.findOrFail(authenticate.companies_id);
            return response.status(200).send({ ...item.serialize(), issqnRate: company.issqn });
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 404, 'serviço não encontrado');
        }
    }
    async store({ auth, request, response }) {
        const authenticate = await auth.use('api').authenticate();
        try {
            const payload = await request.validate(ServiceValidator_1.default);
            const item = await Service_1.default.create({
                ...payload,
                companiesId: authenticate.companies_id,
            });
            return response.status(201).send(item);
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 400, 'erro ao criar serviço');
        }
    }
    async update({ auth, params, request, response }) {
        const authenticate = await auth.use('api').authenticate();
        try {
            const payload = await request.validate(ServiceValidator_1.default);
            const item = await Service_1.default.query()
                .where('companies_id', authenticate.companies_id)
                .where('id', params.id)
                .firstOrFail();
            item.merge({
                ...payload,
                companiesId: authenticate.companies_id,
            });
            await item.save();
            return response.status(200).send(item);
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 400, 'erro ao atualizar serviço');
        }
    }
    async destroy({ auth, params, response }) {
        const authenticate = await auth.use('api').authenticate();
        try {
            const item = await Service_1.default.query()
                .where('companies_id', authenticate.companies_id)
                .where('id', params.id)
                .firstOrFail();
            await item.delete();
            return response.status(200).send({ message: 'Serviço removido com sucesso' });
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 400, 'erro ao remover serviço');
        }
    }
    async syncEmoluments({ auth, params, request, response }) {
        const authenticate = await auth.use('api').authenticate();
        const companiesId = authenticate.companies_id;
        const emolumentIds = request.input('emolumentIds', []);
        const service = await Service_1.default.query()
            .where('id', params.id)
            .where('companies_id', companiesId)
            .firstOrFail();
        const valid = await Emolument_1.default.query()
            .where('companies_id', companiesId)
            .where('type', 'ATO')
            .whereIn('id', emolumentIds)
            .select('id');
        const validIds = valid.map((e) => e.id);
        if (validIds.length !== emolumentIds.length) {
            return response.unprocessableEntity({
                message: 'Existem atos inválidos para esta empresa.',
            });
        }
        const payload = validIds.reduce((acc, id) => {
            acc[id] = { companies_id: companiesId };
            return acc;
        }, {});
        const requestedMainEmolumentId = request.input('mainEmolumentId');
        const mainEmolumentId = requestedMainEmolumentId === undefined
            ? (service.mainEmolumentId !== null && validIds.includes(service.mainEmolumentId)
                ? service.mainEmolumentId
                : null)
            : requestedMainEmolumentId;
        const normalizedMainEmolumentId = mainEmolumentId === null || mainEmolumentId === ''
            ? null
            : Number(mainEmolumentId);
        if (normalizedMainEmolumentId !== null &&
            (!Number.isSafeInteger(normalizedMainEmolumentId) || !validIds.includes(normalizedMainEmolumentId))) {
            return response.unprocessableEntity({
                message: 'O ato principal deve estar vinculado ao serviço.',
            });
        }
        await Database_1.default.transaction(async (trx) => {
            service.useTransaction(trx);
            await service.related('emoluments').sync(payload);
            service.mainEmolumentId = normalizedMainEmolumentId;
            await service.save();
        });
        return response.ok({ message: 'Emoluments vinculados ao service com sucesso.' });
    }
}
exports.default = ServicesController;
//# sourceMappingURL=ServicesController.js.map