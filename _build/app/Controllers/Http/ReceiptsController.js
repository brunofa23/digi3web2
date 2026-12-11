"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Database_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Database"));
const Receipt_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Receipt"));
const ReceiptItem_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/ReceiptItem"));
const Emolument_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Emolument"));
const Stamp_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Stamp"));
const Company_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Company"));
const Service_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Service"));
const ReceiptValidator_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Validators/ReceiptValidator"));
const EmployeeVerificationXReceipt_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/EmployeeVerificationXReceipt"));
const EmployeeVerification_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/EmployeeVerification"));
const BadRequestException_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Exceptions/BadRequestException"));
const luxon_1 = require("luxon");
const OrderCertificate_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/OrderCertificate"));
const ReceiptPayment_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/ReceiptPayment"));
const ReceiptCashEntry_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/ReceiptCashEntry"));
const SpedyServiceInvoice_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/SpedyServiceInvoice"));
const User_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/User"));
const Groupxpermission_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Groupxpermission"));
const AuditLog_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/AuditLog"));
const Hash_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Core/Hash"));
const Validator_1 = global[Symbol.for('ioc.use')]("Adonis/Core/Validator");
const CANCEL_RECEIPT_PERMISSION_ID = 48;
class ReceiptsController {
    async printReport({ auth, request, response }) {
        const user = await auth.use('api').authenticate();
        const filters = await request.validate({ schema: Validator_1.schema.create({
                dateStart: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
                dateEnd: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
            }) });
        if (filters.dateEnd < filters.dateStart) {
            throw new BadRequestException_1.default('A data final deve ser igual ou posterior à data inicial.', 422, 'invalid_report_period');
        }
        const query = Receipt_1.default.query()
            .where('companies_id', user.companies_id)
            .whereNotNull('date_protocol')
            .where('date_protocol', '>=', `${filters.dateStart.toISODate()} 00:00:00`)
            .where('date_protocol', '<', filters.dateEnd.plus({ days: 1 }).toFormat('yyyy-MM-dd 00:00:00'))
            .preload('service')
            .preload('items', (itemsQuery) => itemsQuery.preload('emolument').orderBy('id', 'asc'))
            .orderBy('date_protocol', 'asc')
            .orderBy('id', 'asc');
        return response.ok(await query.paginate(Math.max(1, Number(request.input('page', 1)) || 1), 100));
    }
    async syncOrderImageSearch(orderCertificateId, companiesId, imageSearch, trx) {
        const columns = {
            imageTypebookId: 'imageTypebookId',
            imageBook: 'imageBook',
            imageSheet: 'imageSheet',
            imageSide: 'imageSide',
            imageIndexbook: 'imageIndexbook',
            imageTerm: 'imageTerm',
        };
        const patch = {};
        for (const [field, column] of Object.entries(columns)) {
            if (imageSearch[field] !== undefined) {
                const value = imageSearch[field];
                patch[column] = value === '' ? null : value;
            }
        }
        if (!Object.keys(patch).length)
            return;
        const orderCertificate = await OrderCertificate_1.default.query({ client: trx })
            .where('companies_id', companiesId)
            .where('id', orderCertificateId)
            .forUpdate()
            .firstOrFail();
        orderCertificate.merge(patch);
        await orderCertificate.save();
        await Database_1.default.from('receipts')
            .useTransaction(trx)
            .where('companies_id', companiesId)
            .where('order_certificate_id', orderCertificateId)
            .update({
            typebook_id: orderCertificate.imageTypebookId,
            book: orderCertificate.imageBook,
            sheet: orderCertificate.imageSheet,
            side: orderCertificate.imageSide,
        });
    }
    async seal({ auth, params, response }) {
        const authenticate = await auth.use('api').authenticate();
        const trx = await Database_1.default.transaction();
        try {
            const receipt = await Receipt_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id)
                .where('id', params.id)
                .forUpdate()
                .firstOrFail();
            if (receipt.status === 'CANCELADO' || receipt.status === 'EXCLUIDO') {
                throw new BadRequestException_1.default('Recibo cancelado não pode ser selado.', 409, 'receipt_cancelled');
            }
            if (receipt.dateStamp && receipt.stamps) {
                await trx.commit();
                return response.ok(receipt);
            }
            const reopeningWithPreviousStamps = receipt.status === 'REABERTO' && !receipt.dateStamp;
            if ((receipt.dateStamp || receipt.stamps) && !reopeningWithPreviousStamps) {
                throw new BadRequestException_1.default('O recibo possui dados de selo incompletos.', 409, 'receipt_stamp_incomplete');
            }
            const items = await ReceiptItem_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id)
                .where('receipt_id', receipt.id)
                .preload('emolument');
            const quantity = items
                .filter((item) => (item.emolument?.type === 'EMOLUMENTOS' ||
                (item.emolument?.type === 'ATO' && (item.stampable ?? item.emolument.stampable))) && Number(item.qtde) > 0)
                .reduce((sum, item) => sum + Number(item.qtde || 0), 0);
            if (!quantity) {
                throw new BadRequestException_1.default('O recibo não possui emolumentos para gerar selos.', 422, 'receipt_without_emoluments');
            }
            const stamps = await Stamp_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id)
                .where('finished', false)
                .where('inactive', false)
                .orderBy('id', 'asc')
                .forUpdate();
            const sequence = [];
            let remaining = quantity;
            for (const stamp of stamps) {
                if (remaining <= 0)
                    break;
                let current = stamp.current ?? stamp.start - 1;
                while (remaining > 0) {
                    current += 1;
                    if (stamp.end && current > stamp.end) {
                        stamp.finished = true;
                        stamp.current = stamp.end;
                        break;
                    }
                    sequence.push(`${stamp.serial}${current}`);
                    stamp.current = current;
                    remaining--;
                    if (stamp.end && current === stamp.end) {
                        stamp.finished = true;
                        break;
                    }
                }
            }
            if (remaining > 0) {
                throw new BadRequestException_1.default('Não há selos disponíveis em quantidade suficiente.', 409, 'stamp_sequence_insufficient');
            }
            for (const stamp of stamps.filter((item) => item.$isDirty)) {
                await stamp.save();
            }
            receipt.stamps = sequence.map((code) => `${code};`).join('');
            receipt.dateStamp = luxon_1.DateTime.local().startOf('day');
            receipt.status = 'SELADO';
            await receipt.save();
            await trx.commit();
            return response.ok(receipt);
        }
        catch (error) {
            await trx.rollback();
            throw error;
        }
    }
    async emolumentsAnalyticReport({ auth, request, response }) {
        const user = await auth.use('api').authenticate();
        const filters = await request.validate({ schema: Validator_1.schema.create({
                dateType: Validator_1.schema.enum(['stamp', 'protocol']),
                dateStart: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
                dateEnd: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
                valueType: Validator_1.schema.enum(['all', 'value', 'withoutValue']),
                unsealedOnly: Validator_1.schema.boolean.optional(),
                transferOfFunds: Validator_1.schema.enum.optional(['all', 'transfer', 'exclude']),
            }) });
        if (filters.dateEnd < filters.dateStart) {
            throw new BadRequestException_1.default('A data final deve ser igual ou posterior à data inicial.', 422, 'invalid_report_period');
        }
        const start = filters.dateStart.toISODate();
        const end = filters.dateEnd.toISODate();
        const dateColumn = filters.dateType === 'stamp' ? 'date_stamp' : 'date_protocol';
        const transferFilter = filters.transferOfFunds === 'transfer' ? 1 : 0;
        const filterItems = filters.transferOfFunds === 'transfer' || filters.transferOfFunds === 'exclude';
        const totalExpression = filterItems
            ? `(SELECT COALESCE(SUM(ri.qtde * ri.amount), 0) FROM receipt_items ri INNER JOIN emoluments e ON e.id = ri.emolument_id AND e.companies_id = ri.companies_id WHERE ri.receipt_id = receipts.id AND ri.companies_id = receipts.companies_id AND e.transfer_of_found = ${transferFilter})`
            : '(SELECT COALESCE(SUM(ri.qtde * ri.amount), 0) FROM receipt_items ri WHERE ri.receipt_id = receipts.id AND ri.companies_id = receipts.companies_id)';
        const page = Math.max(1, Number(request.input('page', 1)) || 1);
        const query = Receipt_1.default.query()
            .where('companies_id', user.companies_id)
            .where((q) => q.whereNull('status').orWhereNotIn('status', ['CANCELADO', 'EXCLUIDO']))
            .whereNotNull(dateColumn)
            .orderBy(dateColumn, 'asc')
            .orderBy('id', 'asc');
        if (filters.valueType !== 'all') {
            query.whereRaw(`${totalExpression} ${filters.valueType === 'value' ? '>' : '='} ?`, [0]);
        }
        if (filterItems) {
            query.whereHas('items', (itemsQuery) => itemsQuery
                .where('companies_id', user.companies_id)
                .whereHas('emolument', (emolumentQuery) => emolumentQuery
                .where('companies_id', user.companies_id)
                .where('transfer_of_found', transferFilter)));
            query.preload('items', (itemsQuery) => itemsQuery
                .where('companies_id', user.companies_id)
                .whereHas('emolument', (emolumentQuery) => emolumentQuery
                .where('companies_id', user.companies_id)
                .where('transfer_of_found', transferFilter))
                .preload('emolument'));
        }
        else {
            query.preload('items', (itemsQuery) => itemsQuery.preload('emolument'));
        }
        if (filters.dateType === 'stamp') {
            query.whereBetween('date_stamp', [start, end]);
        }
        else {
            query.where('date_protocol', '>=', `${start} 00:00:00`)
                .where('date_protocol', '<', filters.dateEnd.plus({ days: 1 }).toFormat('yyyy-MM-dd 00:00:00'));
            if (filters.unsealedOnly)
                query.whereNull('date_stamp');
        }
        const result = await query.paginate(page, 100);
        return response.ok({
            ...result.serialize(),
            data: result.all().map((receipt) => ({
                receiptId: receipt.id,
                name: receipt.registered1 ?? null,
                book: receipt.book ?? null,
                sheet: receipt.sheet ?? null,
                dateProtocol: receipt.dateProtocol ?? null,
                stamps: receipt.stamps ?? null,
                actCodes: [...new Set(receipt.items
                        .filter((item) => item.emolument?.type === 'EMOLUMENTOS' ||
                        (item.emolument?.type === 'ATO' && (item.stampable ?? item.emolument.stampable)))
                        .map((item) => String(item.emolument.code ?? '').trim())
                        .filter(Boolean))].join(','),
                total: receipt.items.reduce((sum, item) => sum + Number(item.qtde) * Number(item.amount), 0),
            })),
        });
    }
    async stampsUsageReport({ auth, request, response }) {
        const user = await auth.use('api').authenticate();
        const filters = await request.validate({ schema: Validator_1.schema.create({
                dateStart: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
                dateEnd: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
            }) });
        if (filters.dateEnd < filters.dateStart) {
            throw new BadRequestException_1.default('A data final deve ser igual ou posterior à data inicial.', 422, 'invalid_report_period');
        }
        const start = filters.dateStart.toISODate();
        const end = filters.dateEnd.toISODate();
        const page = Math.max(1, Number(request.input('page', 1)) || 1);
        const company = await Company_1.default.query().where('id', user.companies_id).firstOrFail();
        const result = await Receipt_1.default.query()
            .where('companies_id', user.companies_id)
            .whereBetween('date_stamp', [start, end])
            .whereNotNull('stamps')
            .whereRaw("TRIM(stamps) <> ''")
            .preload('user')
            .preload('service')
            .preload('tributation')
            .preload('orderCertificate', (query) => query.preload('book'))
            .orderBy('date_stamp', 'asc')
            .orderBy('id', 'asc')
            .paginate(page, 100);
        const data = result.all().flatMap((receipt) => String(receipt.stamps || '')
            .split(';')
            .map((stamp) => stamp.trim())
            .filter(Boolean)
            .map((stamp) => {
            const rawNames = [receipt.registered1, receipt.registered2].filter(Boolean).join(' e ');
            const bookId = Number(receipt.orderCertificate?.bookId);
            const formPrefixByBookId = {
                2: 'Casamento de:',
                3: 'Nascimento de:',
                4: 'Óbito de:',
                21: '2a.V.Cas.:',
                24: 'Mandados / Livro E:',
                25: 'Comunicação:',
            };
            const formPrefix = formPrefixByBookId[bookId] ||
                receipt.orderCertificate?.book?.description || receipt.orderCertificate?.book?.name || '';
            const prefix = formPrefix && !formPrefix.endsWith(':') ? `${formPrefix}:` : formPrefix;
            const alreadyPrefixed = prefix && rawNames.toLocaleLowerCase().startsWith(prefix.toLocaleLowerCase());
            return {
                stamp,
                receiptId: receipt.id,
                book: receipt.book,
                sheet: receipt.sheet,
                registeredNames: rawNames && prefix && !alreadyPrefixed ? `${prefix} ${rawNames}` : rawNames,
                user: receipt.user?.name ?? null,
                dateStamp: receipt.dateStamp?.toISODate() ?? null,
                dateProtocol: receipt.dateProtocol?.toISODate() ?? null,
                service: receipt.service?.name ?? null,
                tributation: receipt.tributation?.description ?? null,
                status: receipt.status ?? null,
            };
        }));
        return response.ok({
            ...result.serialize(),
            company: { id: company.id, name: company.name },
            data,
        });
    }
    async emolumentsSyntheticReport({ auth, request, response }) {
        const user = await auth.use('api').authenticate();
        const filters = await request.validate({ schema: Validator_1.schema.create({
                dateType: Validator_1.schema.enum(['stamp', 'protocol']),
                dateStart: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
                dateEnd: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
                valueType: Validator_1.schema.enum(['all', 'value', 'withoutValue']),
                unsealedOnly: Validator_1.schema.boolean.optional(),
                transferOfFunds: Validator_1.schema.enum.optional(['all', 'transfer', 'exclude']),
            }) });
        if (filters.dateEnd < filters.dateStart) {
            throw new BadRequestException_1.default('A data final deve ser igual ou posterior à data inicial.', 422, 'invalid_report_period');
        }
        const start = filters.dateStart.toISODate();
        const end = filters.dateEnd.toISODate();
        const dateColumn = filters.dateType === 'stamp' ? 'r.date_stamp' : 'r.date_protocol';
        const filterItems = filters.transferOfFunds === 'transfer' || filters.transferOfFunds === 'exclude';
        const transferFilter = filters.transferOfFunds === 'transfer' ? 1 : 0;
        const totalExpression = filterItems
            ? `(SELECT COALESCE(SUM(items.qtde * items.amount), 0) FROM receipt_items items INNER JOIN emoluments filtered_emoluments ON filtered_emoluments.id = items.emolument_id AND filtered_emoluments.companies_id = items.companies_id WHERE items.receipt_id = r.id AND items.companies_id = r.companies_id AND filtered_emoluments.transfer_of_found = ${transferFilter})`
            : '(SELECT COALESCE(SUM(items.qtde * items.amount), 0) FROM receipt_items items WHERE items.receipt_id = r.id AND items.companies_id = r.companies_id)';
        const query = Database_1.default.from('receipt_items as ri')
            .innerJoin('receipts as r', 'r.id', 'ri.receipt_id')
            .innerJoin('emoluments as e', 'e.id', 'ri.emolument_id')
            .where('r.companies_id', user.companies_id)
            .where('ri.companies_id', user.companies_id)
            .where('e.companies_id', user.companies_id)
            .where((q) => q.whereNull('r.status').orWhereNotIn('r.status', ['CANCELADO', 'EXCLUIDO']))
            .whereNotNull(dateColumn)
            .select('e.id as code', 'e.name as name', 'e.code as actCode', 'e.type as type', 'e.transfer_of_found as transferOfFunds')
            .select(Database_1.default.raw('SUM(ri.qtde) AS quantity'), Database_1.default.raw('SUM(ri.qtde * ri.amount) AS total'))
            .groupBy('e.id', 'e.name', 'e.code', 'e.type', 'e.transfer_of_found')
            .orderBy('e.type', 'asc')
            .orderBy('e.id', 'asc');
        if (filters.valueType !== 'all') {
            query.whereRaw(`${totalExpression} ${filters.valueType === 'value' ? '>' : '='} ?`, [0]);
        }
        if (filters.dateType === 'stamp') {
            query.whereBetween('r.date_stamp', [start, end]);
        }
        else {
            query.where('r.date_protocol', '>=', `${start} 00:00:00`)
                .where('r.date_protocol', '<', filters.dateEnd.plus({ days: 1 }).toFormat('yyyy-MM-dd 00:00:00'));
            if (filters.unsealedOnly)
                query.whereNull('r.date_stamp');
        }
        if (filterItems) {
            query.where('e.transfer_of_found', transferFilter);
        }
        return response.ok(await query);
    }
    async index({ auth, request, response }) {
        const authenticate = await auth.use('api').authenticate();
        try {
            const page = Number(request.input('page', 1));
            const perPage = Number(request.input('perPage', 20));
            const query = Receipt_1.default.query()
                .where('companies_id', authenticate.companies_id)
                .preload('service')
                .preload('orderCertificate')
                .preload('user')
                .preload('deliveryUser')
                .preload('typebook')
                .preload('items', (itemsQuery) => {
                itemsQuery.preload('emolument').orderBy('id', 'asc');
            })
                .orderBy('id', 'desc');
            const orderCertificateId = request.input('orderCertificateId');
            if (orderCertificateId)
                query.where('order_certificate_id', orderCertificateId);
            if (request.input('activeOnly') === 'true') {
                query.where((q) => q.whereNull('status').orWhereNotIn('status', ['EXCLUIDO', 'CANCELADO']));
            }
            const serviceId = request.input('serviceId');
            if (serviceId)
                query.where('service_id', serviceId);
            const status = request.input('status');
            if (status)
                query.where('status', status);
            const results = await query.paginate(page, perPage);
            return response.status(200).send(results);
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 401, 'erro');
        }
    }
    async show({ auth, params, response }) {
        const authenticate = await auth.use('api').authenticate();
        try {
            const receipt = await Receipt_1.default.query()
                .where('companies_id', authenticate.companies_id)
                .where('id', params.id)
                .preload('service')
                .preload('orderCertificate')
                .preload('user')
                .preload('deliveryUser')
                .preload('typebook')
                .preload('items', (itemsQuery) => {
                itemsQuery.preload('emolument').orderBy('id', 'asc');
            })
                .firstOrFail();
            return response.status(200).send(receipt);
        }
        catch (error) {
            throw new BadRequestException_1.default('Bad Request', 401, 'erro');
        }
    }
    async validateEmolumentsInPivot(params) {
        const { trx, companiesId, serviceId, items, existingEmolumentIds = [] } = params;
        if (!items?.length)
            return;
        const emolumentIds = items.map((i) => Number(i.emolumentId));
        const rows = await Database_1.default.from('emolument_service')
            .useTransaction(trx)
            .where('companies_id', companiesId)
            .where('service_id', serviceId)
            .whereIn('emolument_id', emolumentIds)
            .select('emolument_id');
        const allowed = new Set([...rows.map((r) => Number(r.emolument_id)), ...existingEmolumentIds]);
        const invalid = emolumentIds.filter((id) => !allowed.has(Number(id)));
        if (invalid.length) {
            throw new BadRequestException_1.default(`Emolumentos inválidos para o serviço ${serviceId}: ${invalid.join(', ')}`, 400, 'invalid_emoluments');
        }
    }
    async buildReceiptItems(trx, companiesId, receiptId, serviceId, items, free, previous = []) {
        const acts = await Emolument_1.default.query({ client: trx })
            .where('companies_id', companiesId).whereIn('id', items.map((item) => item.emolumentId));
        const byId = new Map(acts.map((act) => [act.id, act]));
        const previousById = new Map(previous.map((item) => [item.emolumentId, item]));
        const cents = (value) => Math.round(Number(value ?? 0) * 100);
        const company = await Company_1.default.query({ client: trx }).where('id', companiesId).firstOrFail();
        const issqnRate = company.issqn === null ? null : Math.round(Number(company.issqn) * 100);
        return items.map((item) => {
            const act = byId.get(Number(item.emolumentId));
            if (!act)
                throw new BadRequestException_1.default('Ato inválido para esta empresa.', 422, 'invalid_act');
            const quantity = Number(item.qtde ?? 1);
            if (!Number.isSafeInteger(quantity) || quantity < 0) {
                throw new BadRequestException_1.default('Quantidade inválida para o ato.', 422, 'invalid_act_quantity');
            }
            const common = {
                companiesId, receiptId, serviceId, emolumentId: act.id, qtde: quantity,
            };
            if (act.type !== 'ATO') {
                return { ...common, amount: free ? 0 : Number(item.amount ?? 0) };
            }
            const saved = previousById.get(act.id);
            if (!saved && issqnRate === null) {
                throw new BadRequestException_1.default('Configure a alíquota ISSQN da empresa antes de criar recibos com atos.', 422, 'company_issqn_missing');
            }
            const source = saved?.emolument_amount !== null && saved?.emolument_amount !== undefined ? saved : act;
            const emolument = item.emolumentAmount !== undefined && act.price_released
                ? cents(item.emolumentAmount) : cents(source.emolument_amount);
            const recompe = item.recompeAmount !== undefined && act.price_released
                ? cents(item.recompeAmount) : cents(source.recompe_amount);
            const tfj = item.tfjAmount !== undefined && act.price_released
                ? cents(item.tfjAmount) : cents(source.tfj_amount);
            const emolumentChanged = saved && emolument !== cents(saved.emolument_amount);
            if (emolumentChanged && issqnRate === null) {
                throw new BadRequestException_1.default('Configure a alíquota ISSQN da empresa antes de alterar o emolumento.', 422, 'company_issqn_missing');
            }
            const issqn = saved && !emolumentChanged ? cents(saved.issqn_amount)
                : act.do_not_withhold_issqn ? 0
                    : issqnRate === null ? cents(source.issqn_amount)
                        : Math.round(emolument * issqnRate / 10000);
            const parts = [emolument, recompe, tfj, issqn];
            if (parts.some((part) => !Number.isSafeInteger(part) || part < 0) ||
                parts.reduce((sum, part) => sum + part, 0) > 9999999999) {
                throw new BadRequestException_1.default('Valores inválidos para o ato.', 422, 'invalid_act_amount');
            }
            return {
                ...common,
                amount: free ? 0 : parts.reduce((sum, part) => sum + part, 0) / 100,
                emolument_amount: free ? 0 : emolument / 100,
                recompe_amount: free ? 0 : recompe / 100,
                tfj_amount: free ? 0 : tfj / 100,
                issqn_amount: free ? 0 : issqn / 100,
                stampable: saved?.stampable ?? act.stampable,
            };
        });
    }
    async store({ auth, request, response }) {
        const authenticate = await auth.use('api').authenticate();
        const trx = await Database_1.default.transaction();
        try {
            const payload = await request.validate(ReceiptValidator_1.default);
            const { items = [], imageTypebookId, imageBook, imageSheet, imageSide, imageIndexbook, imageTerm, ...receiptData } = payload;
            const service = await Service_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id).where('id', receiptData.serviceId).firstOrFail();
            receiptData.free = !!service.free;
            if (service.free)
                items.forEach((item) => { item.amount = 0; });
            receiptData.status = receiptData.dateStamp ? 'SELADO' : 'PROTOCOLADO';
            const orderCertificate = await OrderCertificate_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id)
                .where('id', receiptData.orderCertificateId).forUpdate().firstOrFail();
            if (orderCertificate.inactive) {
                throw new BadRequestException_1.default('Formulário inativo não permite novo recibo.', 409, 'order_certificate_inactive');
            }
            await this.syncOrderImageSearch(receiptData.orderCertificateId, authenticate.companies_id, {
                imageTypebookId, imageBook, imageSheet, imageSide, imageIndexbook, imageTerm,
            }, trx);
            const activeReceiptsQuery = Receipt_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id)
                .where('order_certificate_id', receiptData.orderCertificateId)
                .where((q) => q.whereNull('status').orWhereNotIn('status', ['EXCLUIDO', 'CANCELADO']));
            const activeReceiptCount = await activeReceiptsQuery.count('* as total');
            const activeReceipts = Number(activeReceiptCount[0]?.$extras?.total ?? 0);
            const receiptLimit = Number(orderCertificate.bookId) === 2 ? 3 : 1;
            if (activeReceipts >= receiptLimit) {
                const message = receiptLimit === 3
                    ? 'Este formulário de casamento já possui o limite de 3 recibos ativos.'
                    : 'Já existe um recibo ativo para esta certidão.';
                throw new BadRequestException_1.default(message, 409, 'active_receipt_exists');
            }
            const initialVerification = await EmployeeVerification_1.default.query({ client: trx })
                .where('companiesId', authenticate.companies_id)
                .where('local', 'receipt')
                .where('ordem', 1)
                .where('inactive', false)
                .first();
            if (!initialVerification) {
                throw new BadRequestException_1.default('Configure uma conferência ativa de ordem 1 para recibos.', 422, 'receipt_initial_verification_missing');
            }
            const receipt = await Receipt_1.default.create({
                ...receiptData,
                companiesId: authenticate.companies_id,
                userId: authenticate.id,
            }, { client: trx });
            await this.validateEmolumentsInPivot({
                trx,
                companiesId: authenticate.companies_id,
                serviceId: receipt.serviceId,
                items: items,
            });
            if (items.length) {
                const prepared = await this.buildReceiptItems(trx, authenticate.companies_id, receipt.id, receipt.serviceId, items, receipt.free);
                await receipt.related('items').createMany(prepared, { client: trx });
            }
            await EmployeeVerificationXReceipt_1.default.create({
                receiptId: receipt.id,
                companiesId: authenticate.companies_id,
                employeeVerificationId: initialVerification.id,
                userId: authenticate.id,
                date: luxon_1.DateTime.now().setZone('America/Sao_Paulo'),
                item: 1,
            }, { client: trx });
            await trx.commit();
            await receipt.refresh();
            await receipt.load('service');
            await receipt.load('orderCertificate');
            await receipt.load('user');
            await receipt.load('typebook');
            await receipt.load('items', (q) => q.preload('emolument').orderBy('id', 'asc'));
            return response.status(201).send(receipt);
        }
        catch (error) {
            await trx.rollback();
            throw error;
        }
    }
    async update({ auth, request, params, response }) {
        const authenticate = await auth.use('api').authenticate();
        const trx = await Database_1.default.transaction();
        try {
            const receipt = await Receipt_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id)
                .where('id', params.id)
                .forUpdate()
                .firstOrFail();
            const previousServiceId = receipt.serviceId;
            if (receipt.status === 'CANCELADO' || receipt.status === 'EXCLUIDO') {
                await trx.rollback();
                return response.status(400).send({
                    message: 'Recibo cancelado não pode ser alterado.',
                });
            }
            const payload = await request.validate(ReceiptValidator_1.default);
            console.log(payload);
            const { items, imageTypebookId, imageBook, imageSheet, imageSide, imageIndexbook, imageTerm, financialFinalizedAt: finalizedAtInput, ...receiptData } = payload;
            if (finalizedAtInput !== undefined) {
                if (!receipt.financialFinalizedAt) {
                    throw new BadRequestException_1.default('A data do recebimento só pode ser alterada após a finalização.', 409, 'receipt_not_finalized');
                }
                const finalizedAt = luxon_1.DateTime.fromISO(finalizedAtInput, { setZone: true });
                if (!finalizedAt.isValid) {
                    throw new BadRequestException_1.default('Data de finalização inválida.', 400, 'receipt_finalized_at_invalid');
                }
                receiptData.financialFinalizedAt = finalizedAt;
                const receivedPayments = await ReceiptPayment_1.default.query({ client: trx })
                    .where('receipt_id', receipt.id).whereNull('canceled_at').whereNotNull('received_at')
                    .orderBy('received_at', 'desc').limit(2);
                const previousReceivedAt = receivedPayments[1]?.receivedAt;
                if (previousReceivedAt && finalizedAt.toMillis() < previousReceivedAt.toMillis()) {
                    throw new BadRequestException_1.default('A data do recebimento não pode ser anterior aos demais recebimentos do recibo.', 400, 'receipt_finalized_at_before_payments');
                }
                if (receivedPayments[0]) {
                    receivedPayments[0].receivedAt = finalizedAt;
                    await receivedPayments[0].save();
                    const cashEntry = await ReceiptCashEntry_1.default.query({ client: trx })
                        .where('receipt_payment_id', receivedPayments[0].id).first();
                    if (cashEntry) {
                        cashEntry.receivedAt = finalizedAt;
                        await cashEntry.save();
                    }
                }
            }
            if (receiptData.orderCertificateId !== receipt.orderCertificateId) {
                throw new BadRequestException_1.default('A certidão do recibo não pode ser alterada.', 409, 'receipt_order_change');
            }
            await this.syncOrderImageSearch(receipt.orderCertificateId, authenticate.companies_id, {
                imageTypebookId, imageBook, imageSheet, imageSide, imageIndexbook, imageTerm,
            }, trx);
            if (receiptData.status === 'CANCELADO' || receiptData.status === 'EXCLUIDO') {
                throw new BadRequestException_1.default('Use a ação de cancelamento do recibo.', 409, 'receipt_cancel_action_required');
            }
            const deliveryRecipientChanged = (receiptData.deliveryName && receiptData.deliveryName !== receipt.deliveryName) ||
                (receiptData.deliveryCpf && receiptData.deliveryCpf !== receipt.deliveryCpf);
            if (!receipt.deliveryUserId && deliveryRecipientChanged) {
                receipt.deliveryUserId = authenticate.id;
            }
            const service = await Service_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id).where('id', receiptData.serviceId).firstOrFail();
            receiptData.free = receipt.financialFinalizedAt ? receipt.free : !!service.free;
            if (receiptData.free)
                items?.forEach((item) => { item.amount = 0; });
            if (receipt.financialFinalizedAt) {
                if (receiptData.serviceId !== receipt.serviceId || receiptData.status === 'CANCELADO') {
                    await trx.rollback();
                    return response.status(409).send({ message: 'Serviço e cobrança não podem ser alterados após a finalização.' });
                }
                if (items) {
                    const savedItems = await ReceiptItem_1.default.query({ client: trx }).where('receipt_id', receipt.id);
                    const normalize = (list) => list.map((item) => [
                        Number(item.emolumentId), Number(item.qtde ?? 1), Math.round(Number(item.amount ?? 0) * 100),
                    ]).sort((a, b) => a[0] - b[0]);
                    const original = savedItems.map((item) => ({ emolumentId: item.emolumentId, qtde: item.qtde, amount: item.amount }));
                    if (JSON.stringify(normalize(items)) !== JSON.stringify(normalize(original))) {
                        await trx.rollback();
                        return response.status(409).send({ message: 'Os valores do recibo não podem ser alterados após a finalização.' });
                    }
                }
            }
            if (receipt.status !== 'REABERTO') {
                if (receiptData.dateStamp) {
                    receiptData.status = 'SELADO';
                }
                else {
                    receiptData.status = 'PROTOCOLADO';
                }
            }
            else if (receipt.status === 'REABERTO') {
                receiptData.status = 'REABERTO';
            }
            receipt.merge({
                ...receiptData,
                companiesId: authenticate.companies_id,
            });
            await receipt.save();
            if (items && !receipt.financialFinalizedAt) {
                const previousItems = await ReceiptItem_1.default.query({ client: trx })
                    .where('companies_id', authenticate.companies_id).where('receipt_id', receipt.id);
                await this.validateEmolumentsInPivot({
                    trx,
                    companiesId: authenticate.companies_id,
                    serviceId: receipt.serviceId,
                    items: items,
                    existingEmolumentIds: previousServiceId === receipt.serviceId
                        ? previousItems.map((item) => item.emolumentId) : [],
                });
                const prepared = await this.buildReceiptItems(trx, authenticate.companies_id, receipt.id, receipt.serviceId, items, receipt.free, previousItems);
                await ReceiptItem_1.default.query({ client: trx }).where('receipt_id', receipt.id).delete();
                if (items.length) {
                    await receipt.related('items').createMany(prepared, { client: trx });
                }
            }
            await trx.commit();
            await receipt.refresh();
            await receipt.load('service');
            await receipt.load('orderCertificate');
            await receipt.load('user');
            await receipt.load('deliveryUser');
            await receipt.load('typebook');
            await receipt.load('items', (q) => q.preload('emolument').orderBy('id', 'asc'));
            return response.status(200).send(receipt);
        }
        catch (error) {
            await trx.rollback();
            throw error;
        }
    }
    async cancelActivePayments(receipt, trx) {
        await ReceiptPayment_1.default.query({ client: trx })
            .where('receipt_id', receipt.id).whereNull('canceled_at')
            .update({ canceled_at: luxon_1.DateTime.local().toFormat('yyyy-LL-dd HH:mm:ss') });
        receipt.financialFinalizedAt = null;
    }
    async checkInvoice(receipt, trx) {
        const invoice = await SpedyServiceInvoice_1.default.query({ client: trx })
            .where('companies_id', receipt.companiesId).where('receipt_id', receipt.id).first();
        if (invoice) {
            throw new BadRequestException_1.default('Há uma NF vinculada a este recibo. O cancelamento com NF será tratado em uma próxima etapa.', 409, 'receipt_invoice_exists');
        }
    }
    async cancelPayments({ auth, params, response }) {
        const authenticate = await auth.use('api').authenticate();
        const trx = await Database_1.default.transaction();
        try {
            const receipt = await Receipt_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id)
                .where('id', params.id).forUpdate().firstOrFail();
            if (receipt.status === 'EXCLUIDO' || receipt.status === 'CANCELADO') {
                throw new BadRequestException_1.default('Recibo cancelado não pode ser reaberto.', 409, 'receipt_cancelled');
            }
            if (!receipt.financialFinalizedAt || receipt.free) {
                throw new BadRequestException_1.default('Este recibo não possui recebimento ativo.', 409, 'receipt_not_received');
            }
            await this.checkInvoice(receipt, trx);
            await this.cancelActivePayments(receipt, trx);
            receipt.status = 'REABERTO';
            await receipt.save();
            await trx.commit();
            return response.ok(receipt);
        }
        catch (error) {
            await trx.rollback();
            throw error;
        }
    }
    async destroy({ auth, request, params, response }) {
        const authenticate = await auth.use('api').authenticate();
        const { username, password, finalizeCancellation = false } = await request.validate({ schema: Validator_1.schema.create({
                username: Validator_1.schema.string({ trim: true }, [Validator_1.rules.maxLength(45)]),
                password: Validator_1.schema.string(),
                finalizeCancellation: Validator_1.schema.boolean.optional(),
            }) });
        const authorizer = await User_1.default.query()
            .where('companies_id', authenticate.companies_id)
            .where('username', username).where('status', true).first();
        if (!authorizer || !await Hash_1.default.verify(authorizer.password, password)) {
            throw new BadRequestException_1.default('Usuário ou senha inválidos.', 403, 'receipt_cancel_invalid_credentials');
        }
        if (!authorizer.superuser) {
            const permission = await Groupxpermission_1.default.query()
                .where('usergroup_id', authorizer.usergroup_id)
                .where('permissiongroup_id', CANCEL_RECEIPT_PERMISSION_ID)
                .where((q) => q.whereNull('companies_id').orWhere('companies_id', authenticate.companies_id))
                .first();
            if (!permission) {
                throw new BadRequestException_1.default('Usuário sem permissão para cancelar recibos.', 403, 'receipt_cancel_forbidden');
            }
        }
        const trx = await Database_1.default.transaction();
        try {
            const receipt = await Receipt_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id)
                .where('id', params.id).forUpdate().firstOrFail();
            if (receipt.status === 'EXCLUIDO' || receipt.status === 'CANCELADO') {
                throw new BadRequestException_1.default('Recibo já cancelado.', 409, 'receipt_cancelled');
            }
            await this.checkInvoice(receipt, trx);
            const previousStatus = receipt.status;
            const previousFinalizedAt = receipt.financialFinalizedAt;
            const previousDateStamp = receipt.dateStamp;
            const previousStamps = receipt.stamps;
            const previousItems = await ReceiptItem_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id)
                .where('receipt_id', receipt.id);
            if (finalizeCancellation && receipt.status !== 'REABERTO') {
                throw new BadRequestException_1.default('Reabra o recibo antes de cancelá-lo definitivamente.', 409, 'receipt_not_reopened');
            }
            await this.cancelActivePayments(receipt, trx);
            await ReceiptItem_1.default.query({ client: trx })
                .where('companies_id', authenticate.companies_id)
                .where('receipt_id', receipt.id)
                .delete();
            receipt.status = finalizeCancellation ? 'CANCELADO' : 'REABERTO';
            receipt.dateStamp = null;
            await receipt.save();
            const now = luxon_1.DateTime.local();
            await AuditLog_1.default.create({
                companiesId: authenticate.companies_id,
                userId: authorizer.id,
                action: finalizeCancellation ? 'receipt_cancel_final' : 'receipt_cancel',
                entityTable: 'receipts',
                entityId: receipt.id,
                resourceKey: `receipts:${receipt.id}`,
                description: finalizeCancellation
                    ? `Usuário ${authorizer.name || authorizer.username} cancelou definitivamente o recibo ${receipt.id}, solicitado por ${authenticate.name || authenticate.username}.`
                    : `Usuário ${authorizer.name || authorizer.username} autorizou o cancelamento do recibo ${receipt.id}, solicitado por ${authenticate.name || authenticate.username}.`,
                metadata: {
                    authorizedByUserId: authorizer.id,
                    requestedByUserId: authenticate.id,
                    requestedByUsername: authenticate.username,
                    orderCertificateId: receipt.orderCertificateId,
                    removedItems: previousItems.map((item) => ({
                        id: item.id,
                        emolumentId: item.emolumentId,
                        qtde: item.qtde,
                        amount: item.amount,
                    })),
                    previousStamps,
                },
                changedFields: ['status', 'financialFinalizedAt', 'dateStamp', 'items'],
                beforeData: {
                    status: previousStatus,
                    financialFinalizedAt: previousFinalizedAt?.toISO() ?? null,
                    dateStamp: previousDateStamp?.toISODate() ?? null,
                    stamps: previousStamps,
                    items: previousItems.map((item) => ({
                        id: item.id,
                        emolumentId: item.emolumentId,
                        qtde: item.qtde,
                        amount: item.amount,
                    })),
                },
                afterData: {
                    status: receipt.status,
                    financialFinalizedAt: null,
                    dateStamp: null,
                    stamps: receipt.stamps,
                    items: [],
                },
                occurrenceCount: 1,
                firstAt: now,
                lastAt: now,
                ip: request.ip(),
            }, { client: trx });
            await trx.commit();
            return response.ok(receipt);
        }
        catch (error) {
            await trx.rollback();
            throw error;
        }
    }
}
exports.default = ReceiptsController;
//# sourceMappingURL=ReceiptsController.js.map