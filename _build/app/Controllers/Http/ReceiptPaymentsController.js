"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Validator_1 = global[Symbol.for('ioc.use')]("Adonis/Core/Validator");
const Database_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Database"));
const luxon_1 = require("luxon");
const BadRequestException_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Exceptions/BadRequestException"));
const Receipt_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Receipt"));
const ReceiptPayment_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/ReceiptPayment"));
const ReceiptCashEntry_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/ReceiptCashEntry"));
const ReceiptItem_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/ReceiptItem"));
const FinPaymentMethod_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/FinPaymentMethod"));
const Groupxpermission_1 = __importDefault(global[Symbol.for('ioc.use')]("App/Models/Groupxpermission"));
const planSchema = Validator_1.schema.create({
    payments: Validator_1.schema.array([Validator_1.rules.minLength(1)]).members(Validator_1.schema.object().members({
        methodId: Validator_1.schema.number([Validator_1.rules.unsigned()]),
        amount: Validator_1.schema.number(),
        installments: Validator_1.schema.number([Validator_1.rules.range(1, 24)]),
        firstDueDate: Validator_1.schema.date({ format: 'yyyy-MM-dd' }),
    })),
});
const cents = (amount) => Math.round(Number(amount) * 100);
const error = (message, status = 400) => new BadRequestException_1.default(message, status, 'RECEIPT_PAYMENT_ERROR');
const getReceivedAtRange = (dateFrom, dateTo) => {
    const parseDate = (value) => {
        if (!value)
            return null;
        const date = String(value);
        const parsed = luxon_1.DateTime.fromISO(date);
        if (!parsed.isValid || !/^\d{4}-\d{2}-\d{2}$/.test(date))
            throw error('Período inválido.');
        return parsed.startOf('day');
    };
    const from = parseDate(dateFrom);
    const to = parseDate(dateTo);
    if (from && to && from.toMillis() > to.toMillis())
        throw error('A data inicial não pode ser posterior à data final.');
    return { start: from?.toSQL(), end: to?.plus({ days: 1 }).startOf('day').toSQL() };
};
class ReceiptPaymentsController {
    async ensureReceivablesPermission(user) {
        if (user.superuser)
            return;
        const permission = await Groupxpermission_1.default.query()
            .where('usergroup_id', user.usergroup_id)
            .where('permissiongroup_id', 48)
            .where((q) => q.whereNull('companies_id').orWhere('companies_id', user.companies_id))
            .first();
        if (!permission)
            throw error('Usuário sem permissão para acessar recebimentos.', 403);
    }
    async index({ auth, request, response }) {
        const user = await auth.use('api').authenticate();
        const receiptId = Number(request.input('receiptId'));
        if (!receiptId)
            await this.ensureReceivablesPermission(user);
        const query = ReceiptPayment_1.default.query()
            .where('companies_id', user.companies_id)
            .whereNull('canceled_at')
            .preload('paymentMethod')
            .preload('receipt')
            .orderBy('due_date', 'asc')
            .orderBy('id', 'asc');
        if (receiptId)
            query.where('receipt_id', receiptId);
        const preAttendanceIds = String(request.input('preAttendanceIds', ''))
            .split(',').map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0);
        if (preAttendanceIds.length) {
            query.whereHas('receipt', (receipt) => receipt.whereHas('orderCertificate', (order) => {
                order.whereIn('book_id', preAttendanceIds);
            }));
        }
        const status = request.input('status');
        if (status === 'pending')
            query.whereNull('received_at');
        if (status === 'received')
            query.whereNotNull('received_at');
        const paymentMethodId = Number(request.input('paymentMethodId'));
        if (Number.isInteger(paymentMethodId) && paymentMethodId > 0) {
            query.where('fin_paymentmethod_id', paymentMethodId);
        }
        const receivedAtRange = getReceivedAtRange(request.input('dateFrom'), request.input('dateTo'));
        if (receivedAtRange.start)
            query.where('received_at', '>=', receivedAtRange.start);
        if (receivedAtRange.end)
            query.where('received_at', '<', receivedAtRange.end);
        const paymentMethodSummary = await query.clone().clearOrder()
            .select('fin_paymentmethod_id').groupBy('fin_paymentmethod_id')
            .count('* as quantity').sum('amount as totalAmount').pojo();
        const methods = await FinPaymentMethod_1.default.query().where('companies_id', user.companies_id)
            .whereIn('id', paymentMethodSummary.map((item) => item.fin_paymentmethod_id));
        const summary = paymentMethodSummary.map((item) => ({
            ...item,
            description: methods.find((method) => method.id === Number(item.fin_paymentmethod_id))?.description ?? 'Forma não informada',
        }));
        const totalAmount = paymentMethodSummary.reduce((sum, item) => sum + Number(item.totalAmount), 0);
        const totalCount = paymentMethodSummary.reduce((sum, item) => sum + Number(item.quantity), 0);
        const page = Math.max(1, Number(request.input('page', 1)) || 1);
        const perPage = Math.min(100, Math.max(1, Number(request.input('perPage', 50)) || 50));
        const result = await query.paginate(page, perPage);
        return response.ok({ ...result.serialize(), totalAmount, totalCount, paymentMethodSummary: summary });
    }
    async cash({ auth, request, response }) {
        const user = await auth.use('api').authenticate();
        await this.ensureReceivablesPermission(user);
        const query = Receipt_1.default.query()
            .where('companies_id', user.companies_id)
            .whereNotNull('financial_finalized_at')
            .whereHas('payments', (payment) => payment.whereNull('canceled_at'))
            .preload('payments', (payment) => payment.whereNull('canceled_at').preload('paymentMethod'))
            .orderBy('financial_finalized_at', 'desc');
        const preAttendanceIds = String(request.input('preAttendanceIds', ''))
            .split(',').map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0);
        if (preAttendanceIds.length) {
            query.whereHas('orderCertificate', (order) => order.whereIn('book_id', preAttendanceIds));
        }
        const paymentMethodId = Number(request.input('paymentMethodId'));
        if (Number.isInteger(paymentMethodId) && paymentMethodId > 0) {
            query.whereHas('payments', (payment) => payment.whereNull('canceled_at').where('fin_paymentmethod_id', paymentMethodId));
        }
        const date = request.input('date');
        const receivedAtRange = date
            ? (() => {
                const day = luxon_1.DateTime.fromISO(String(date));
                if (!day.isValid || !/^\d{4}-\d{2}-\d{2}$/.test(String(date)))
                    throw error('Data inválida.');
                return { start: day.startOf('day').toSQL(), end: day.plus({ days: 1 }).startOf('day').toSQL() };
            })()
            : getReceivedAtRange(request.input('dateFrom'), request.input('dateTo'));
        if (receivedAtRange.start)
            query.where('financial_finalized_at', '>=', receivedAtRange.start);
        if (receivedAtRange.end)
            query.where('financial_finalized_at', '<', receivedAtRange.end);
        const page = Math.max(1, Number(request.input('page', 1)) || 1);
        const perPage = Math.min(100, Math.max(1, Number(request.input('perPage', 50)) || 50));
        const result = await query.paginate(page, perPage);
        const totalQuery = ReceiptPayment_1.default.query().where('companies_id', user.companies_id).whereNull('canceled_at')
            .whereHas('receipt', (receipt) => {
            receipt.whereNotNull('financial_finalized_at');
            if (receivedAtRange.start)
                receipt.where('financial_finalized_at', '>=', receivedAtRange.start);
            if (receivedAtRange.end)
                receipt.where('financial_finalized_at', '<', receivedAtRange.end);
            if (preAttendanceIds.length)
                receipt.whereHas('orderCertificate', (order) => order.whereIn('book_id', preAttendanceIds));
        });
        if (Number.isInteger(paymentMethodId) && paymentMethodId > 0)
            totalQuery.where('fin_paymentmethod_id', paymentMethodId);
        const paymentMethodSummary = await totalQuery
            .select('fin_paymentmethod_id').groupBy('fin_paymentmethod_id')
            .count('* as quantity').sum('amount as totalAmount').pojo();
        const methods = await FinPaymentMethod_1.default.query().where('companies_id', user.companies_id)
            .whereIn('id', paymentMethodSummary.map((item) => item.fin_paymentmethod_id));
        const summary = paymentMethodSummary.map((item) => ({
            ...item,
            description: methods.find((method) => method.id === Number(item.fin_paymentmethod_id))?.description ?? 'Forma não informada',
        }));
        const totalAmount = paymentMethodSummary.reduce((sum, item) => sum + Number(item.totalAmount), 0);
        const totalCount = paymentMethodSummary.reduce((sum, item) => sum + Number(item.quantity), 0);
        return response.ok({ ...result.serialize(), totalAmount, totalCount, paymentMethodSummary: summary });
    }
    async finalizeFree({ auth, params, response }) {
        const user = await auth.use('api').authenticate();
        const trx = await Database_1.default.transaction();
        try {
            const receipt = await Receipt_1.default.query({ client: trx })
                .where('companies_id', user.companies_id).where('id', params.id)
                .preload('service').forUpdate().firstOrFail();
            if (!receipt.service.free)
                throw error('Este recibo não é gratuito.');
            if (receipt.status === 'CANCELADO' || receipt.status === 'EXCLUIDO')
                throw error('Recibo cancelado não pode ser finalizado.');
            if (receipt.financialFinalizedAt)
                throw error('Recibo já finalizado.', 409);
            receipt.free = true;
            await ReceiptItem_1.default.query({ client: trx }).where('receipt_id', receipt.id).update({ amount: 0 });
            receipt.financialFinalizedAt = luxon_1.DateTime.now().setZone('America/Sao_Paulo');
            await receipt.save();
            await trx.commit();
            return response.ok(receipt);
        }
        catch (e) {
            await trx.rollback();
            throw e;
        }
    }
    async store({ auth, request, params, response }) {
        const user = await auth.use('api').authenticate();
        const payload = await request.validate({ schema: planSchema });
        const trx = await Database_1.default.transaction();
        try {
            const receipt = await Receipt_1.default.query({ client: trx })
                .where('companies_id', user.companies_id).where('id', params.id)
                .preload('service').preload('items').forUpdate().firstOrFail();
            if (receipt.free || receipt.service.free)
                throw error('Recibo gratuito não gera recebimentos.');
            if (receipt.status === 'CANCELADO' || receipt.status === 'EXCLUIDO')
                throw error('Recibo cancelado não pode gerar recebimentos.');
            if (receipt.financialFinalizedAt)
                throw error('Recebimento já confirmado para este recibo.', 409);
            if (await ReceiptPayment_1.default.query({ client: trx }).where('receipt_id', receipt.id).whereNull('canceled_at').first()) {
                throw error('Já existem parcelas para este recibo.', 409);
            }
            const previousPayment = await ReceiptPayment_1.default.query({ client: trx })
                .where('receipt_id', receipt.id).orderBy('payment_group', 'desc').first();
            const firstGroup = Number(previousPayment?.paymentGroup ?? 0);
            const total = receipt.items.reduce((sum, item) => sum + cents(item.amount) * Number(item.qtde), 0);
            if (!Number.isSafeInteger(total) || total <= 0)
                throw error('O recibo precisa ter valor válido maior que zero.');
            if (payload.payments.reduce((sum, line) => sum + cents(line.amount), 0) !== total) {
                throw error('A soma das formas de pagamento deve ser igual ao total salvo do recibo.');
            }
            let distributed = 0;
            const now = luxon_1.DateTime.now().setZone('America/Sao_Paulo');
            for (const [group, line] of payload.payments.entries()) {
                const lineCents = cents(line.amount);
                if (!Number.isFinite(line.amount) || lineCents <= 0 || Math.abs(line.amount * 100 - lineCents) > 0.001) {
                    throw error('Informe valores positivos com até duas casas decimais.');
                }
                if (!Number.isInteger(line.installments) || lineCents < line.installments) {
                    throw error('Quantidade de parcelas inválida para o valor.');
                }
                distributed += lineCents;
                const method = await FinPaymentMethod_1.default.query({ client: trx })
                    .where('companies_id', user.companies_id)
                    .where('id', line.methodId)
                    .where('excluded', false).first();
                if (!method)
                    throw error('Forma de pagamento não encontrada para esta empresa.');
                if (method.receipt_immediate && line.installments !== 1) {
                    throw error('Forma de recebimento imediato não pode ser parcelada.');
                }
                const base = Math.floor(lineCents / line.installments);
                const remainder = lineCents % line.installments;
                for (let installment = 1; installment <= line.installments; installment++) {
                    const amount = (base + (installment <= remainder ? 1 : 0)) / 100;
                    const payment = await ReceiptPayment_1.default.create({
                        companiesId: user.companies_id,
                        receiptId: receipt.id,
                        finPaymentmethodId: method.id,
                        paymentGroup: firstGroup + group + 1,
                        installmentNumber: installment,
                        installmentCount: line.installments,
                        amount,
                        dueDate: line.firstDueDate.plus({ months: installment - 1 }),
                        receivedAt: method.receipt_immediate ? now : null,
                        receivedBy: method.receipt_immediate ? user.id : null,
                    }, { client: trx });
                    if (method.receipt_immediate) {
                        await ReceiptCashEntry_1.default.create({
                            companiesId: user.companies_id,
                            receiptPaymentId: payment.id,
                            amount,
                            receivedAt: now,
                            userId: user.id,
                        }, { client: trx });
                    }
                }
            }
            if (distributed !== total)
                throw error('A soma das formas de pagamento deve ser igual ao total salvo do recibo.');
            receipt.financialFinalizedAt = now;
            receipt.status = receipt.dateStamp ? 'SELADO' : 'PROTOCOLADO';
            await receipt.save();
            await trx.commit();
            return response.status(201).send({ receiptId: receipt.id, total: total / 100 });
        }
        catch (e) {
            await trx.rollback();
            throw e;
        }
    }
    async settle({ auth, params, response }) {
        const user = await auth.use('api').authenticate();
        await this.ensureReceivablesPermission(user);
        const trx = await Database_1.default.transaction();
        try {
            const selectedPayment = await ReceiptPayment_1.default.query({ client: trx })
                .where('companies_id', user.companies_id).where('id', params.id).firstOrFail();
            const receipt = await Receipt_1.default.query({ client: trx })
                .where('companies_id', user.companies_id).where('id', selectedPayment.receiptId)
                .forUpdate().firstOrFail();
            const payment = await ReceiptPayment_1.default.query({ client: trx })
                .where('companies_id', user.companies_id).where('id', params.id)
                .forUpdate().firstOrFail();
            if (payment.canceledAt || !receipt.financialFinalizedAt || receipt.status === 'EXCLUIDO' || receipt.status === 'CANCELADO') {
                throw error('Parcela cancelada.', 409);
            }
            if (payment.receivedAt)
                throw error('Parcela já recebida.', 409);
            const now = luxon_1.DateTime.now().setZone('America/Sao_Paulo');
            payment.receivedAt = now;
            payment.receivedBy = user.id;
            await payment.save();
            receipt.financialFinalizedAt = now;
            await receipt.save();
            await ReceiptCashEntry_1.default.create({
                companiesId: user.companies_id,
                receiptPaymentId: payment.id,
                amount: payment.amount,
                receivedAt: now,
                userId: user.id,
            }, { client: trx });
            await trx.commit();
            return response.ok(payment);
        }
        catch (e) {
            await trx.rollback();
            throw e;
        }
    }
}
exports.default = ReceiptPaymentsController;
//# sourceMappingURL=ReceiptPaymentsController.js.map