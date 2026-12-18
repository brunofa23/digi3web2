"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const Schema_1 = __importDefault(global[Symbol.for('ioc.use')]("Adonis/Lucid/Schema"));
class FinEntityInvoiceDocuments extends Schema_1.default {
    async up() {
        this.defer(async (db) => {
            if (!await db.schema.hasColumn('fin_entities', 'invoice_document_type')) {
                await db.schema.alterTable('fin_entities', (table) => {
                    table.string('cpf', 11).nullable().after('cpf_cnpj');
                    table.string('cnpj', 14).nullable().after('cpf');
                    table.enum('invoice_document_type', ['cpf', 'cnpj']).nullable().after('cnpj');
                });
            }
            if (!await db.schema.hasColumn('spedy_service_invoices', 'fin_entity_id')) {
                await db.rawQuery(`
          ALTER TABLE spedy_service_invoices
          ADD fin_entity_id INT UNSIGNED NULL AFTER fin_account_id,
          ADD CONSTRAINT spedy_service_invoices_fin_entity_id_foreign FOREIGN KEY (fin_entity_id)
            REFERENCES fin_entities(id) ON DELETE SET NULL
        `);
            }
            const digits = "REGEXP_REPLACE(cpf_cnpj, '[./[:space:]-]', '')";
            await db.rawQuery(`
        UPDATE fin_entities
        SET cpf = IF(${digits} REGEXP '^[0-9]{11}$', ${digits}, NULL),
            cnpj = IF(${digits} REGEXP '^[0-9]{14}$', ${digits}, NULL),
            invoice_document_type = CASE WHEN cpf IS NOT NULL THEN 'cpf' WHEN cnpj IS NOT NULL THEN 'cnpj' END
        WHERE cpf_cnpj IS NOT NULL AND cpf IS NULL AND cnpj IS NULL AND invoice_document_type IS NULL
      `);
            await db.rawQuery(`
        UPDATE spedy_service_invoices i
        JOIN fin_accounts a ON a.id = i.fin_account_id AND a.companies_id = i.companies_id
        JOIN fin_entities e ON e.id = a.entity_id AND e.companies_id = i.companies_id
        SET i.fin_entity_id = e.id WHERE i.fin_entity_id IS NULL
      `);
        });
    }
    async down() {
        this.defer(async (db) => {
            if (await db.schema.hasColumn('spedy_service_invoices', 'fin_entity_id')) {
                await db.rawQuery(`
          ALTER TABLE spedy_service_invoices
          DROP FOREIGN KEY spedy_service_invoices_fin_entity_id_foreign, DROP COLUMN fin_entity_id
        `);
            }
            if (await db.schema.hasColumn('fin_entities', 'invoice_document_type')) {
                await db.schema.alterTable('fin_entities', (table) => {
                    table.dropColumns('invoice_document_type', 'cnpj', 'cpf');
                });
            }
        });
    }
}
exports.default = FinEntityInvoiceDocuments;
//# sourceMappingURL=1797465600000_fin_entity_invoice_documents.js.map