"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
const Database_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Database"));
const componentTypes = ['EMOLUMENTOS', 'RECOMP', 'TAXA_FISCALIZACAO', 'ISSQN'];
class default_1 extends Schema_1.default {
    async up() {
        await Database_1.default.transaction(async (trx) => {
            const legacy = await Database_1.default.from('emoluments').useTransaction(trx).whereNot('type', 'ATO').orderBy('id');
            const groups = new Map();
            for (const row of legacy) {
                const key = JSON.stringify([
                    row.companies_id, row.code, row.name, row.transfer_of_found, row.inactive,
                    row.price_released, row.arquivamento,
                    componentTypes.includes(row.type) ? null : row.id,
                ]);
                groups.set(key, [...(groups.get(key) ?? []), row]);
            }
            for (const rows of groups.values()) {
                const first = rows[0];
                const amounts = {
                    EMOLUMENTOS: 0, RECOMP: 0, TAXA_FISCALIZACAO: 0, ISSQN: 0,
                };
                const seen = new Map();
                for (const row of rows) {
                    const type = componentTypes.includes(row.type) ? row.type : 'EMOLUMENTOS';
                    const cents = Math.round(Number(row.price ?? 0) * 100);
                    if (!Number.isSafeInteger(cents) || cents < 0)
                        throw new Error(`Valor inválido no emolumento ${row.id}`);
                    if (seen.has(type) && seen.get(type) !== cents) {
                        throw new Error(`Valores conflitantes para o ato ${first.name} (${first.code ?? '-'})`);
                    }
                    seen.set(type, cents);
                    amounts[type] = cents;
                }
                const ids = rows.map((row) => row.id);
                const linked = await Database_1.default.from('emolument_service').useTransaction(trx).whereIn('emolument_id', ids);
                const total = Object.values(amounts).reduce((sum, cents) => sum + cents, 0);
                const now = new Date();
                const [actId] = await Database_1.default.table('emoluments').useTransaction(trx).insert({
                    companies_id: first.companies_id,
                    name: first.name,
                    description: first.description,
                    code: first.code,
                    type: 'ATO',
                    price: (total / 100).toFixed(2),
                    emolument_amount: (amounts.EMOLUMENTOS / 100).toFixed(2),
                    recompe_amount: (amounts.RECOMP / 100).toFixed(2),
                    tfj_amount: (amounts.TAXA_FISCALIZACAO / 100).toFixed(2),
                    issqn_amount: (amounts.ISSQN / 100).toFixed(2),
                    stampable: rows.some((row) => row.type === 'EMOLUMENTOS'),
                    transfer_of_found: first.transfer_of_found,
                    inactive: first.inactive,
                    price_released: first.price_released,
                    arquivamento: first.arquivamento,
                    created_at: now,
                    updated_at: now,
                });
                for (const serviceId of new Set(linked.map((row) => row.service_id))) {
                    await Database_1.default.table('emolument_service').useTransaction(trx).insert({
                        companies_id: first.companies_id,
                        service_id: serviceId,
                        emolument_id: actId,
                        created_at: now,
                        updated_at: now,
                    });
                }
                await Database_1.default.from('services').useTransaction(trx)
                    .where('companies_id', first.companies_id).whereIn('main_emolument_id', ids)
                    .update({ main_emolument_id: actId });
                await Database_1.default.from('emolument_service').useTransaction(trx).whereIn('emolument_id', ids).delete();
            }
        });
    }
    async down() {
        throw new Error('A conversão de atos altera vínculos de serviços; restaure o backup para revertê-la.');
    }
}
exports.default = default_1;
//# sourceMappingURL=1795800000001_convert_emoluments_to_acts.js.map