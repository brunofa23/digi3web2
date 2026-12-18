"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const luxon_1 = require("luxon");
const promises_1 = __importDefault(require("fs/promises"));
const BadRequestException_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Exceptions/BadRequestException"));
const CompanySpedyIntegration_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/CompanySpedyIntegration"));
const SpedyServiceInvoice_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/SpedyServiceInvoice"));
const Entity_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Entity"));
const FinAccount_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/FinAccount"));
const SpedyNfseExportJob_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/SpedyNfseExportJob"));
const SpedyNfseExportService_1 = global[Symbol.for('ioc.use')]("App/Services/Spedy/SpedyNfseExportService");
const SpedyCompaniesService_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Services/Spedy/SpedyCompaniesService"));
const SpedyServiceInvoiceDefaultsValidator_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Validators/Spedy/SpedyServiceInvoiceDefaultsValidator"));
const SpedyServiceInvoiceValidator_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Validators/Spedy/SpedyServiceInvoiceValidator"));
const util_1 = global[Symbol.for('ioc.use')]("App/Services/util");
class ServiceInvoicesController {
    constructor() {
        this.spedy = new SpedyCompaniesService_1.default();
        this.serviceInvoicePermissiongroupId = 41;
    }
    async authenticateWithPermission(auth) {
        const user = await auth.use('api').authenticate();
        const permissions = auth.use('api').token?.meta.payload.permissions || [];
        if (!(0, util_1.verifyPermission)(Boolean(user.superuser), permissions, this.serviceInvoicePermissiongroupId)) {
            throw new BadRequestException_1.default('Usuario sem permissao para acessar NFS-e Spedy.', 403, 'spedy_service_invoice_forbidden');
        }
        return user;
    }
    canSelectCompany(user) {
        return Boolean(user.superuser) && Number(user.companies_id) === 1;
    }
    getIssuerCompanyId(user, request) {
        const companyId = Number(request.input('companyId') || user.companies_id);
        if (!this.canSelectCompany(user) || !companyId) {
            return user.companies_id;
        }
        return companyId;
    }
    async getCompanyIntegration(companiesId, environment = 'sandbox') {
        const integration = await CompanySpedyIntegration_1.default
            .query()
            .where('companies_id', companiesId)
            .where('environment', environment)
            .where('active', true)
            .first();
        if (!integration?.spedyCompanyId || !integration.spedyApiKey) {
            throw new BadRequestException_1.default('Empresa sem integração Spedy ativa ou token salvo', 400, 'spedy_company_token_missing');
        }
        return integration;
    }
    async getCompanyIntegrationRecord(companiesId, environment = 'sandbox') {
        const integration = await CompanySpedyIntegration_1.default
            .query()
            .where('companies_id', companiesId)
            .where('environment', environment)
            .first();
        if (!integration) {
            throw new BadRequestException_1.default('Empresa sem vínculo Spedy para este ambiente', 400, 'spedy_company_integration_missing');
        }
        return integration;
    }
    extractProcessingDetail(invoice) {
        return invoice?.processingDetail
            || invoice?.processingDetails
            || invoice?.errors
            || invoice?.error
            || invoice?.messages
            || invoice?.message
            || invoice?.rejectionReason
            || invoice?.statusReason
            || invoice?.details
            || null;
    }
    normalizeInvoice(invoice) {
        const issuedOn = invoice?.issuedOn ? luxon_1.DateTime.fromISO(String(invoice.issuedOn), { setZone: true }) : null;
        return {
            spedyInvoiceId: invoice?.id || null,
            status: invoice?.status || null,
            number: invoice?.number ? String(invoice.number) : null,
            ...(issuedOn?.isValid ? { issuedOn } : {}),
            processingDetail: this.extractProcessingDetail(invoice),
            responsePayload: invoice || null,
        };
    }
    async getLocalInvoice(user, id) {
        const query = SpedyServiceInvoice_1.default.query().where('id', id);
        if (!this.canSelectCompany(user))
            query.where('companies_id', user.companies_id);
        return query.firstOrFail();
    }
    async getDownloadContext(user, id) {
        const local = await this.getLocalInvoice(user, id);
        if (!local.spedyInvoiceId) {
            throw new BadRequestException_1.default('Nota sem ID na Spedy', 400, 'spedy_invoice_missing');
        }
        const integration = await this.getCompanyIntegration(local.companiesId, local.environment);
        return { local, integration };
    }
    getFileBaseName(local) {
        return `nfse-${local.number || local.id}`;
    }
    hasValue(value) {
        return String(value ?? '').trim() !== '';
    }
    onlyDigits(value) {
        return String(value ?? '').replace(/\D/g, '');
    }
    sanitizeReceiver(receiver) {
        if (!receiver)
            return null;
        const address = receiver.address || null;
        const city = address?.city || null;
        const postalCode = this.onlyDigits(address?.postalCode);
        const cityCode = this.onlyDigits(city?.code);
        const hasAddress = [
            address?.street,
            address?.number,
            address?.district,
            address?.additionalInformation,
            postalCode,
            cityCode,
            city?.name,
            city?.state,
        ].some((value) => this.hasValue(value));
        if (hasAddress && !postalCode) {
            throw new BadRequestException_1.default('Informe o CEP do tomador ou deixe todos os campos de endereço em branco.', 400, 'spedy_receiver_postal_code_required');
        }
        if (postalCode && !cityCode && (!this.hasValue(city?.name) || !this.hasValue(city?.state))) {
            throw new BadRequestException_1.default('Informe a cidade do tomador pelo código IBGE ou por cidade e UF.', 400, 'spedy_receiver_city_required');
        }
        return {
            ...receiver,
            address: hasAddress
                ? {
                    ...address,
                    postalCode,
                    city: {
                        ...city,
                        code: cityCode ? Number(cityCode) : null,
                        state: city?.state ? String(city.state).toUpperCase() : null,
                    },
                }
                : undefined,
        };
    }
    buildPayload(payload, integrationId) {
        const amount = Number(payload.amount || 0);
        const total = {
            invoiceAmount: amount,
            netAmount: amount,
            issBaseTax: amount,
        };
        if (payload.issRate !== undefined && payload.issRate !== null) {
            const issRate = Number(payload.issRate);
            total.issRate = issRate > 1 ? issRate / 100 : issRate;
        }
        return {
            integrationId,
            effectiveDate: payload.effectiveDate
                ? luxon_1.DateTime.fromISO(String(payload.effectiveDate)).toISO()
                : luxon_1.DateTime.local().toISO(),
            sendEmailToCustomer: payload.sendEmailToCustomer || false,
            description: payload.description,
            cnaeCode: payload.cnaeCode || null,
            federalServiceCode: payload.federalServiceCode || null,
            ...(this.hasValue(payload.cityServiceCode)
                ? { cityServiceCode: String(payload.cityServiceCode).trim() }
                : {}),
            nbsCode: payload.nbsCode || null,
            taxationType: payload.taxationType || 'taxationInMunicipality',
            taxLocation: payload.taxLocation || 'companyMunicipality',
            ...(payload.ibsCbs ? { ibsCbs: payload.ibsCbs } : {}),
            receiver: this.sanitizeReceiver(payload.receiver),
            location: payload.location || null,
            total,
        };
    }
    async defaults({ auth, request }) {
        const user = await this.authenticateWithPermission(auth);
        const companiesId = this.getIssuerCompanyId(user, request);
        const environment = request.input('environment', 'sandbox');
        const integration = await this.getCompanyIntegrationRecord(companiesId, environment);
        return integration.serviceInvoiceDefaults || {};
    }
    async saveDefaults({ auth, request }) {
        const user = await this.authenticateWithPermission(auth);
        const companiesId = this.getIssuerCompanyId(user, request);
        const environment = request.input('environment', 'sandbox');
        const payload = await request.validate(SpedyServiceInvoiceDefaultsValidator_1.default);
        const integration = await this.getCompanyIntegrationRecord(companiesId, environment);
        integration.serviceInvoiceDefaults = payload;
        await integration.save();
        return integration.serviceInvoiceDefaults || {};
    }
    async receivers({ auth, request }) {
        const user = await this.authenticateWithPermission(auth);
        const entities = await Entity_1.default.query().where('companies_id', this.getIssuerCompanyId(user, request))
            .if(request.input('entityId'), query => query.where('id', request.input('entityId')))
            .select('id', 'description', 'responsible', 'email', 'phone', 'cpf', 'cnpj', 'invoice_document_type', 'inactive', 'excluded')
            .orderBy('description');
        return entities.map(entity => ({
            ...entity.serialize({ fields: { omit: ['cpf', 'cnpj'] } }),
            federalTaxNumber: entity.invoice_document_type ? entity[entity.invoice_document_type] : null,
        }));
    }
    async index({ auth, request }) {
        const user = await this.authenticateWithPermission(auth);
        const companiesId = this.getIssuerCompanyId(user, request);
        const query = SpedyServiceInvoice_1.default
            .query()
            .where('companies_id', companiesId)
            .orderBy('id', 'desc');
        const status = request.input('status');
        if (status)
            query.where('status', status);
        if (String(request.input('pendingSync', false)) === 'true') {
            query.where((builder) => builder.whereNull('status').orWhereNot('status', 'authorized'));
        }
        const dateStart = request.input('dateStart') || request.input('date_start');
        if (dateStart) {
            const parsedDateStart = luxon_1.DateTime.fromISO(String(dateStart));
            if (parsedDateStart.isValid) {
                const start = parsedDateStart.startOf('day').toSQL();
                query.where((builder) => builder.where('issued_on', '>=', start)
                    .orWhere((fallback) => fallback.whereNull('issued_on').where('created_at', '>=', start)));
            }
        }
        const dateEnd = request.input('dateEnd') || request.input('date_end');
        if (dateEnd) {
            const parsedDateEnd = luxon_1.DateTime.fromISO(String(dateEnd));
            if (parsedDateEnd.isValid) {
                const end = parsedDateEnd.endOf('day').toSQL();
                query.where((builder) => builder.where('issued_on', '<=', end)
                    .orWhere((fallback) => fallback.whereNull('issued_on').where('created_at', '<=', end)));
            }
        }
        const receiverName = String(request.input('receiverName') || request.input('receiver') || '').trim();
        if (receiverName) {
            query.where('receiver_name', 'like', `%${receiverName}%`);
        }
        const receiverFederalTaxNumber = this.onlyDigits(request.input('receiverFederalTaxNumber') || request.input('federalTaxNumber') || request.input('cpfCnpj'));
        if (receiverFederalTaxNumber) {
            query.where('receiver_federal_tax_number', 'like', `%${receiverFederalTaxNumber}%`);
        }
        const returnText = String(request.input('returnText') || request.input('processingDetail') || '').trim();
        if (returnText) {
            query.where((builder) => {
                builder
                    .whereRaw('LOWER(CAST(processing_detail AS CHAR)) LIKE ?', [`%${returnText.toLowerCase()}%`])
                    .orWhereRaw('LOWER(CAST(response_payload AS CHAR)) LIKE ?', [`%${returnText.toLowerCase()}%`]);
            });
        }
        return query.paginate(Number(request.input('page', 1)), Number(request.input('perPage', 20)));
    }
    async store({ auth, request }) {
        const user = await this.authenticateWithPermission(auth);
        const payload = await request.validate(SpedyServiceInvoiceValidator_1.default);
        const environment = request.input('environment', 'sandbox');
        const companiesId = this.getIssuerCompanyId(user, request);
        const integration = await this.getCompanyIntegration(companiesId, environment);
        const integrationId = payload.integrationId || `digi3-nfse-${companiesId}-${Date.now()}`;
        const existing = await SpedyServiceInvoice_1.default.query()
            .where('companies_id', companiesId).where('integration_id', integrationId).first();
        if (existing && existing.environment !== environment) {
            throw new BadRequestException_1.default('A NFS-e original pertence a outro ambiente.', 400, 'spedy_service_invoice_environment_mismatch');
        }
        const finAccountId = existing?.finAccountId || payload.finAccountId;
        let finEntityId = existing?.finEntityId || payload.finEntityId;
        if (finAccountId) {
            const account = await FinAccount_1.default.query()
                .where('id', finAccountId)
                .where('companies_id', companiesId)
                .where('debit_credit', 'C')
                .whereNotNull('entity_id')
                .first();
            if (!account) {
                throw new BadRequestException_1.default('Lançamento não encontrado ou não elegível para emissão de NFS-e.', 400, 'spedy_fin_account_invalid');
            }
            if (finEntityId && finEntityId !== account.entity_id) {
                throw new BadRequestException_1.default('A entidade do lançamento mudou. Confira o tomador antes da emissão.', 409, 'invoice_entity_changed');
            }
            finEntityId = account.entity_id;
            const linkedInvoice = await SpedyServiceInvoice_1.default.query()
                .where('companies_id', companiesId)
                .where('fin_account_id', finAccountId)
                .first();
            if (linkedInvoice && linkedInvoice.integrationId !== payload.integrationId) {
                throw new BadRequestException_1.default('Este lançamento já possui uma NFS-e vinculada.', 400, 'spedy_fin_account_invoice_exists');
            }
        }
        const requestPayload = this.buildPayload(payload, integrationId);
        if (finEntityId) {
            const entity = await Entity_1.default.query().where('companies_id', companiesId).where('id', finEntityId).first();
            const document = entity?.invoice_document_type && entity[entity.invoice_document_type];
            if (!document) {
                throw new BadRequestException_1.default('Defina o documento da NFS-e no cadastro da entidade.', 422, 'invoice_document_type');
            }
            if (payload.receiver?.federalTaxNumber && this.onlyDigits(payload.receiver.federalTaxNumber) !== document) {
                throw new BadRequestException_1.default('O documento da entidade mudou. Reabra a emissão para conferir o tomador.', 409, 'invoice_document_changed');
            }
            requestPayload.receiver = { ...requestPayload.receiver, federalTaxNumber: document };
        }
        const remote = await this.spedy.createServiceInvoice(integration, requestPayload);
        const normalized = this.normalizeInvoice(remote);
        return SpedyServiceInvoice_1.default.saveWithHistory({
            companiesId,
            finAccountId: finAccountId || null,
            finEntityId: finEntityId || null,
            environment,
            spedyCompanyId: integration.spedyCompanyId,
            integrationId,
            amount: payload.amount,
            receiverName: payload.receiver?.name || null,
            receiverFederalTaxNumber: requestPayload.receiver?.federalTaxNumber || null,
            description: payload.description,
            effectiveDate: requestPayload.effectiveDate ? luxon_1.DateTime.fromISO(requestPayload.effectiveDate) : null,
            requestPayload,
            ...normalized,
        }, existing ? 'correction' : 'emission', existing?.id);
    }
    async createExport({ auth, request }) {
        const user = await this.authenticateWithPermission(auth);
        const companiesId = this.getIssuerCompanyId(user, request);
        const format = String(request.input('format') || '');
        const submitted = request.input('ids');
        if (!['xml', 'pdf'].includes(format) || !Array.isArray(submitted)
            || !submitted.length || submitted.length > 2000
            || submitted.some((id) => !Number.isSafeInteger(Number(id)) || Number(id) <= 0)) {
            throw new BadRequestException_1.default('Selecione entre 1 e 2000 notas e informe XML ou PDF.', 400, 'spedy_export_invalid');
        }
        const ids = [...new Set(submitted.map(Number))];
        const invoices = await SpedyServiceInvoice_1.default.query()
            .where('companies_id', companiesId).whereIn('id', ids)
            .where('status', 'authorized').whereNotNull('spedy_invoice_id');
        if (invoices.length !== ids.length) {
            throw new BadRequestException_1.default('Há notas indisponíveis, não autorizadas ou de outra empresa na seleção.', 400, 'spedy_export_invoices_invalid');
        }
        const job = await SpedyNfseExportJob_1.default.create({
            companiesId,
            userId: user.id,
            format: format,
            status: 'queued',
            total: ids.length,
            processed: 0,
            invoiceIds: JSON.stringify(ids),
            failures: '[]',
        });
        (0, SpedyNfseExportService_1.enqueueExport)(job.id);
        return { id: job.id, status: job.status, total: job.total, processed: job.processed };
    }
    async getExportJob(user, jobId) {
        const job = await SpedyNfseExportJob_1.default.query().where('id', jobId).where('user_id', user.id).firstOrFail();
        if (!this.canSelectCompany(user) && Number(job.companiesId) !== Number(user.companies_id)) {
            throw new BadRequestException_1.default('Lote indisponível para esta empresa.', 403, 'spedy_export_forbidden');
        }
        if (['queued', 'processing'].includes(job.status)
            && job.updatedAt < luxon_1.DateTime.now().minus({ minutes: 30 })) {
            job.status = 'failed';
            job.errorMessage = 'O processamento foi interrompido. Solicite um novo lote.';
            await job.save();
        }
        return job;
    }
    async exportStatus({ auth, params }) {
        const user = await this.authenticateWithPermission(auth);
        const job = await this.getExportJob(user, params.jobId);
        return {
            id: job.id, status: job.status, format: job.format,
            total: job.total, processed: job.processed,
            failures: JSON.parse(job.failures || '[]'), errorMessage: job.errorMessage,
        };
    }
    async downloadExport({ auth, params, response }) {
        const user = await this.authenticateWithPermission(auth);
        const job = await this.getExportJob(user, params.jobId);
        if (job.status !== 'completed') {
            throw new BadRequestException_1.default('O ZIP ainda não está disponível.', 400, 'spedy_export_not_ready');
        }
        if (job.createdAt < luxon_1.DateTime.now().minus({ hours: 24 })) {
            throw new BadRequestException_1.default('O ZIP expirou. Solicite um novo lote.', 404, 'spedy_export_expired');
        }
        try {
            await promises_1.default.access((0, SpedyNfseExportService_1.exportPath)(job.id));
        }
        catch {
            throw new BadRequestException_1.default('O ZIP expirou. Solicite um novo lote.', 404, 'spedy_export_expired');
        }
        response.header('Content-Type', 'application/zip');
        return response.attachment((0, SpedyNfseExportService_1.exportPath)(job.id), job.fileName || `nfse-${job.id}.zip`);
    }
    async show({ auth, params }) {
        const user = await this.authenticateWithPermission(auth);
        const local = await this.getLocalInvoice(user, params.id);
        return { ...local.serialize(), processingHistory: local.getProcessingHistory() };
    }
    async sync({ auth, params, request }) {
        const user = await this.authenticateWithPermission(auth);
        if (request.input('skipAuthorized') === true) {
            const current = await this.getLocalInvoice(user, params.id);
            if (current.status === 'authorized')
                return current;
        }
        const { local, integration } = await this.getDownloadContext(user, params.id);
        const remote = await this.spedy.getServiceInvoice(integration, local.spedyInvoiceId);
        return SpedyServiceInvoice_1.default.saveWithHistory(this.normalizeInvoice(remote), 'sync', local.id);
    }
    async cancel({ auth, params, request }) {
        const user = await this.authenticateWithPermission(auth);
        const justification = String(request.input('justification') || request.input('reason') || request.input('Reason') || '').trim();
        if (!justification) {
            throw new BadRequestException_1.default('Informe a justificativa do cancelamento', 400, 'spedy_cancel_justification_required');
        }
        if (justification.length < 15) {
            throw new BadRequestException_1.default('A justificativa do cancelamento deve ter pelo menos 15 caracteres', 400, 'spedy_cancel_justification_min_length');
        }
        const { local, integration } = await this.getDownloadContext(user, params.id);
        await this.spedy.cancelServiceInvoice(integration, local.spedyInvoiceId, justification);
        const remote = await this.spedy.getServiceInvoice(integration, local.spedyInvoiceId);
        return SpedyServiceInvoice_1.default.saveWithHistory(this.normalizeInvoice(remote), 'cancellation', local.id);
    }
    async issue({ auth, params }) {
        const user = await this.authenticateWithPermission(auth);
        const { local, integration } = await this.getDownloadContext(user, params.id);
        await this.spedy.issueServiceInvoice(integration, local.spedyInvoiceId);
        const remote = await this.spedy.getServiceInvoice(integration, local.spedyInvoiceId);
        return SpedyServiceInvoice_1.default.saveWithHistory(this.normalizeInvoice(remote), 'reissue', local.id);
    }
    async xml({ auth, params, response }) {
        const user = await this.authenticateWithPermission(auth);
        const { local, integration } = await this.getDownloadContext(user, params.id);
        const remote = await this.spedy.getServiceInvoiceXml(integration, local.spedyInvoiceId);
        response.header('Content-Type', String(remote.headers['content-type'] || 'application/xml'));
        response.header('Content-Disposition', `attachment; filename="${this.getFileBaseName(local)}.xml"`);
        return response.send(remote.rawBody);
    }
    async pdf({ auth, params, response }) {
        const user = await this.authenticateWithPermission(auth);
        const { local, integration } = await this.getDownloadContext(user, params.id);
        const remote = await this.spedy.getServiceInvoicePdf(integration, local.spedyInvoiceId);
        response.header('Content-Type', String(remote.headers['content-type'] || 'application/pdf'));
        response.header('Content-Disposition', `inline; filename="${this.getFileBaseName(local)}.pdf"`);
        return response.send(remote.rawBody);
    }
}
exports.default = ServiceInvoicesController;
//# sourceMappingURL=ServiceInvoicesController.js.map