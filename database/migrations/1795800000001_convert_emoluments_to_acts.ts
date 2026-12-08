import BaseSchema from '@ioc:Adonis/Lucid/Schema'
import Database from '@ioc:Adonis/Lucid/Database'

const componentTypes = ['EMOLUMENTOS', 'RECOMP', 'TAXA_FISCALIZACAO', 'ISSQN']

export default class extends BaseSchema {
  public async up() {
    await Database.transaction(async (trx) => {
      const legacy = await Database.from('emoluments').useTransaction(trx).whereNot('type', 'ATO').orderBy('id')
      const groups = new Map<string, any[]>()

      for (const row of legacy) {
        const key = JSON.stringify([
          row.companies_id, row.code, row.name, row.transfer_of_found, row.inactive,
          row.price_released, row.arquivamento,
          componentTypes.includes(row.type) ? null : row.id,
        ])
        groups.set(key, [...(groups.get(key) ?? []), row])
      }

      for (const rows of groups.values()) {
        const first = rows[0]
        const amounts: Record<string, number> = {
          EMOLUMENTOS: 0, RECOMP: 0, TAXA_FISCALIZACAO: 0, ISSQN: 0,
        }
        const seen = new Map<string, number>()
        for (const row of rows) {
          const type = componentTypes.includes(row.type) ? row.type : 'EMOLUMENTOS'
          const cents = Math.round(Number(row.price ?? 0) * 100)
          if (!Number.isSafeInteger(cents) || cents < 0) throw new Error(`Valor inválido no emolumento ${row.id}`)
          if (seen.has(type) && seen.get(type) !== cents) {
            throw new Error(`Valores conflitantes para o ato ${first.name} (${first.code ?? '-'})`)
          }
          seen.set(type, cents)
          amounts[type] = cents
        }

        const ids = rows.map((row) => row.id)
        const linked = await Database.from('emolument_service').useTransaction(trx).whereIn('emolument_id', ids)
        const total = Object.values(amounts).reduce((sum, cents) => sum + cents, 0)
        const now = new Date()
        const [actId] = await Database.table('emoluments').useTransaction(trx).insert({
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
        })

        for (const serviceId of new Set(linked.map((row) => row.service_id))) {
          await Database.table('emolument_service').useTransaction(trx).insert({
            companies_id: first.companies_id,
            service_id: serviceId,
            emolument_id: actId,
            created_at: now,
            updated_at: now,
          })
        }
        await Database.from('services').useTransaction(trx)
          .where('companies_id', first.companies_id).whereIn('main_emolument_id', ids)
          .update({ main_emolument_id: actId })
        await Database.from('emolument_service').useTransaction(trx).whereIn('emolument_id', ids).delete()
      }
    })
  }

  public async down() {
    throw new Error('A conversão de atos altera vínculos de serviços; restaure o backup para revertê-la.')
  }
}
