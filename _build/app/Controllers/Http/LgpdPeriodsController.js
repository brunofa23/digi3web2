"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const LgpdInventoryService_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Services/Lgpd/LgpdInventoryService"));
const Validator_1 = global[Symbol.for('ioc.use')]("Adonis/Core/Validator");
const Database_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Database"));
const BadRequestException_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Exceptions/BadRequestException"));
const Company_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Company"));
const LgpdPeriod_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdPeriod"));
const LgpdEntry_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdEntry"));
const LgpdEntryEvent_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdEntryEvent"));
const LgpdEntryMeeting_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdEntryMeeting"));
const LgpdEntryParameter_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdEntryParameter"));
const LgpdParameter_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/LgpdParameter"));
const LgpdPeriodService_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Services/Lgpd/LgpdPeriodService"));
const AuditLogger_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Services/Audit/AuditLogger"));
const util_1 = global[Symbol.for('ioc.use')]("App/Services/util");
const luxon_1 = require("luxon");
const selectionCategories = ['DOCUMENT_LOCATION', 'DATA_TYPE', 'SENSITIVE_DATA_TYPE', 'INCIDENT', 'ACTION_PLAN', 'PROCESSING_TYPE', 'RISK_SCALE', 'NETWORK', 'STORAGE', 'SYSTEM', 'SECURITY', 'DATA_PROTECTION', 'INCIDENT_PREVENTION', 'LEGAL_SUPPLIER_MANAGEMENT', 'MONITORING', 'REPORT'];
class LgpdPeriodsController {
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
    async period(id, companyId) {
        return LgpdPeriod_1.default.query().where('id', id).where('company_id', companyId).firstOrFail();
    }
    async entry(id, companyId) {
        const entry = await LgpdEntry_1.default.query().where('id', id).whereHas('period', query => query.where('company_id', companyId)).firstOrFail();
        const period = await this.period(entry.period_id, companyId);
        return { entry, period };
    }
    async index({ auth, response }) {
        const { company } = await this.context(auth);
        return response.ok(await LgpdPeriod_1.default.query().where('company_id', company.id).orderBy('year', 'desc').orderBy('month', 'desc'));
    }
    async open(ctx) {
        const { auth, request, response } = ctx;
        const { user, company } = await this.context(auth);
        const body = await request.validate({ schema: Validator_1.schema.create({
                month: Validator_1.schema.number([Validator_1.rules.range(1, 12)]),
                year: Validator_1.schema.number([Validator_1.rules.range(2000, 2100)]),
                dpo_id: Validator_1.schema.number([Validator_1.rules.unsigned()]),
            }) });
        if (!Number.isInteger(body.month) || !Number.isInteger(body.year))
            throw new BadRequestException_1.default('Mês e ano devem ser inteiros.', 422, 'lgpd_period_date');
        const result = await LgpdPeriodService_1.default.open(company.id, body.month, body.year, body.dpo_id);
        if (result.created)
            await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: 'create', entityTable: 'lgpd_periods', entityId: result.period.id, metadata: { month: body.month, year: body.year, imported: result.imported } });
        return response.status(result.created ? 201 : 200).send(result);
    }
    async importParticipants(ctx) {
        const { auth, params, response } = ctx;
        const { user, company } = await this.context(auth);
        const result = await LgpdPeriodService_1.default.import(Number(params.id), company.id);
        await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: 'import', entityTable: 'lgpd_periods', entityId: result.period.id, metadata: { imported: result.imported } });
        return response.ok(result);
    }
    async copyPrevious(ctx) {
        const { auth, params, response } = ctx;
        const { user, company } = await this.context(auth);
        const result = await LgpdPeriodService_1.default.copyPrevious(Number(params.id), company.id);
        await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: 'copy_previous', entityTable: 'lgpd_periods', entityId: result.period.id, metadata: { copied: result.copied } });
        return response.ok(result);
    }
    async entries({ auth, params, request, response }) {
        const { company } = await this.context(auth);
        const period = await this.period(Number(params.id), company.id);
        const page = Math.max(1, Number(request.input('page', 1)) || 1);
        const rows = await LgpdEntry_1.default.query().where('period_id', period.id)
            .preload('meetings', query => query.orderBy('meeting_date').orderBy('meeting_time').orderBy('id')).preload('parameters').preload('events', query => query.orderBy('event_date'))
            .orderBy('participant_name').orderBy('activity_name').paginate(page, 50);
        if (period.status !== 'CLOSED')
            await LgpdPeriodService_1.default.fillParticipantDetails(rows.all(), company.id);
        return response.ok({ period, entries: rows.serialize() });
    }
    async updateEntry(ctx) {
        const { auth, params, request, response } = ctx;
        const { user, company } = await this.context(auth);
        const body = await request.validate({ schema: Validator_1.schema.create({
                collection_frequency: Validator_1.schema.enum.nullableAndOptional(['A-DIÁRIA', 'B-SEMANAL', 'C-MENSAL', 'D-ANUAL', 'E-SOB']),
                document_locations: Validator_1.schema.array.optional([Validator_1.rules.maxLength(6)]).members(Validator_1.schema.enum(['ARQUIVO', 'DIGITAL', 'EXTERNO', 'FÍSICO', 'NUVEM', 'SERVIDOR'])),
                physical_document: Validator_1.schema.boolean.optional(),
                digital_document: Validator_1.schema.boolean.optional(),
                retention_type: Validator_1.schema.enum.optional(['PERMANENT', 'TEMPORARY', 'UNDEFINED']),
                sensitive_data_status: Validator_1.schema.enum.optional(['NOT_APPLICABLE', 'LEGAL_BASIS_IDENTIFIED', 'PENDING_REVIEW', 'POSSIBLE_IRREGULARITY']),
                meeting_course: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(1000)]),
                legal_supplier_notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]),
                monitoring_notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]),
                incident_prevention_notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]),
                data_protection_notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]),
                action_plan_notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]),
                incident_notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]),
                security_notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]),
                collection_notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]),
                notes: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(5000)]),
                meetings: Validator_1.schema.array.optional([Validator_1.rules.maxLength(100)]).members(Validator_1.schema.object().members({
                    description: Validator_1.schema.string({ trim: true }, [Validator_1.rules.maxLength(1000)]),
                    meeting_date: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
                    meeting_time: Validator_1.schema.string({ trim: true }, [Validator_1.rules.regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)]),
                })),
                parameter_ids: Validator_1.schema.array.optional().members(Validator_1.schema.number([Validator_1.rules.unsigned()])),
            }) });
        const { entry, period } = await this.entry(Number(params.id), company.id);
        if (period.status === 'CLOSED')
            throw new BadRequestException_1.default('Competência fechada.', 409, 'lgpd_period_closed');
        const ids = body.parameter_ids === undefined ? undefined : [...new Set(body.parameter_ids)];
        if (ids?.length) {
            const permitted = await LgpdParameter_1.default.query().where('company_id', company.id).whereIn('category', selectionCategories).whereIn('id', ids);
            if (permitted.filter(item => item.category === 'RISK_SCALE').length > 1)
                throw new BadRequestException_1.default('Selecione apenas uma escala de risco por registro.', 422, 'lgpd_risk_scale_multiple');
            const previous = await LgpdEntryParameter_1.default.query().where('entry_id', entry.id).whereIn('parameter_id', ids);
            const previousIds = new Set(previous.map(item => item.parameter_id));
            if (permitted.length !== ids.length || permitted.some(item => !item.active && !previousIds.has(item.id))) {
                throw new BadRequestException_1.default('Parâmetro inválido para esta empresa ou categoria.', 422, 'lgpd_entry_parameter');
            }
        }
        await Database_1.default.transaction(async (trx) => {
            const locked = await LgpdEntry_1.default.query({ client: trx }).where('id', entry.id).forUpdate().firstOrFail();
            locked.merge({
                ...(body.collection_frequency !== undefined ? { collection_frequency: body.collection_frequency } : {}),
                ...(body.document_locations !== undefined ? { document_locations: JSON.stringify([...new Set(body.document_locations)]), physical_document: body.document_locations.includes('FÍSICO'), digital_document: body.document_locations.includes('DIGITAL') } : {}),
                ...(body.document_locations === undefined && body.physical_document !== undefined ? { physical_document: body.physical_document } : {}),
                ...(body.document_locations === undefined && body.digital_document !== undefined ? { digital_document: body.digital_document } : {}),
                ...(body.retention_type !== undefined ? { retention_type: body.retention_type } : {}),
                ...(body.sensitive_data_status !== undefined ? { sensitive_data_status: body.sensitive_data_status } : {}),
                ...(body.meeting_course !== undefined ? { meeting_course: body.meeting_course } : {}),
                ...(body.legal_supplier_notes !== undefined ? { legal_supplier_notes: body.legal_supplier_notes } : {}),
                ...(body.monitoring_notes !== undefined ? { monitoring_notes: body.monitoring_notes } : {}),
                ...(body.incident_prevention_notes !== undefined ? { incident_prevention_notes: body.incident_prevention_notes } : {}),
                ...(body.data_protection_notes !== undefined ? { data_protection_notes: body.data_protection_notes } : {}),
                ...(body.action_plan_notes !== undefined ? { action_plan_notes: body.action_plan_notes } : {}),
                ...(body.incident_notes !== undefined ? { incident_notes: body.incident_notes } : {}),
                ...(body.security_notes !== undefined ? { security_notes: body.security_notes } : {}),
                ...(body.collection_notes !== undefined ? { collection_notes: body.collection_notes } : {}),
                ...(body.notes !== undefined ? { notes: body.notes } : {}),
                reviewed_by: null, reviewed_at: null,
            });
            await LgpdPeriodService_1.default.fillParticipantDetails([locked], company.id, trx);
            locked.status = LgpdInventoryService_1.default.entryComplete(locked) ? 'COMPLETED' : 'PENDING';
            await locked.save();
            if (body.meetings !== undefined) {
                await LgpdEntryMeeting_1.default.query({ client: trx }).where('entry_id', entry.id).delete();
                if (body.meetings.length)
                    await LgpdEntryMeeting_1.default.createMany(body.meetings.map(item => ({ ...item, entry_id: entry.id })), { client: trx });
            }
            if (ids !== undefined) {
                await LgpdEntryParameter_1.default.query({ client: trx }).where('entry_id', entry.id).delete();
                if (ids.length)
                    await trx.table('lgpd_entry_parameters').insert(ids.map(parameterId => ({ entry_id: entry.id, parameter_id: parameterId, created_at: new Date(), updated_at: new Date() })));
            }
        });
        await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: 'update', entityTable: 'lgpd_entries', entityId: entry.id, changedFields: Object.keys(body) });
        return response.ok(await LgpdEntry_1.default.query().where('id', entry.id).preload('meetings', query => query.orderBy('meeting_date').orderBy('meeting_time').orderBy('id')).preload('parameters').preload('events').firstOrFail());
    }
    async reviewEntry(ctx) {
        const { auth, params, response } = ctx;
        const { user, company } = await this.context(auth);
        const { entry, period } = await this.entry(Number(params.id), company.id);
        if (period.status === 'CLOSED')
            throw new BadRequestException_1.default('Competência fechada.', 409, 'lgpd_period_closed');
        if (entry.status === 'PENDING' || !LgpdInventoryService_1.default.entryComplete(entry))
            throw new BadRequestException_1.default('Preencha o registro antes de revisar.', 422, 'lgpd_entry_pending');
        await LgpdPeriodService_1.default.fillParticipantDetails([entry], company.id);
        entry.merge({ status: 'REVIEWED', reviewed_by: user.id, reviewed_at: luxon_1.DateTime.now() });
        await entry.save();
        await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: 'review', entityTable: 'lgpd_entries', entityId: entry.id });
        return response.ok(entry);
    }
    async addEvent(ctx) {
        const { auth, params, request, response } = ctx;
        const { user, company } = await this.context(auth);
        const body = await request.validate({ schema: Validator_1.schema.create({
                type: Validator_1.schema.enum(['COLLECTION', 'CHANGE', 'REVIEW']),
                event_date: Validator_1.schema.date(),
                description: Validator_1.schema.string.nullableAndOptional({ trim: true }, [Validator_1.rules.maxLength(1000)]),
            }) });
        const { entry, period } = await this.entry(Number(params.id), company.id);
        if (period.status === 'CLOSED')
            throw new BadRequestException_1.default('Competência fechada.', 409, 'lgpd_period_closed');
        if (body.event_date.month !== period.month || body.event_date.year !== period.year)
            throw new BadRequestException_1.default('A data deve pertencer à competência.', 422, 'lgpd_event_period');
        const event = await LgpdEntryEvent_1.default.create({ entry_id: entry.id, ...body });
        if (entry.status === 'REVIEWED') {
            entry.merge({ status: 'COMPLETED', reviewed_by: null, reviewed_at: null });
            await entry.save();
        }
        await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: 'create', entityTable: 'lgpd_entry_events', entityId: event.id, metadata: { entry_id: entry.id, type: event.type } });
        return response.created(event);
    }
    async deleteEvent(ctx) {
        const { auth, params, response } = ctx;
        const { user, company } = await this.context(auth);
        const { entry, period } = await this.entry(Number(params.id), company.id);
        if (period.status === 'CLOSED')
            throw new BadRequestException_1.default('Competência fechada.', 409, 'lgpd_period_closed');
        const event = await LgpdEntryEvent_1.default.query().where('id', params.eventId).where('entry_id', entry.id).firstOrFail();
        await event.delete();
        if (entry.status === 'REVIEWED') {
            entry.merge({ status: 'COMPLETED', reviewed_by: null, reviewed_at: null });
            await entry.save();
        }
        await AuditLogger_1.default.record(ctx, { companiesId: company.id, userId: user.id, action: 'delete', entityTable: 'lgpd_entry_events', entityId: event.id, metadata: { entry_id: entry.id } });
        return response.noContent();
    }
}
exports.default = LgpdPeriodsController;
//# sourceMappingURL=LgpdPeriodsController.js.map