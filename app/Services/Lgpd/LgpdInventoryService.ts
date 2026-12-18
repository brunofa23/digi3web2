import BadRequest from 'App/Exceptions/BadRequestException'
import { activitySections, recordFields, legalBases, sensitiveBases } from './LgpdInventoryFields'

const fail = (message: string) => { throw new BadRequest(message, 422, 'lgpd_inventory_validation') }
export default class LgpdInventoryService {
  public static entryComplete(entry: any) {
    let locations: any[] = []
    try { locations = JSON.parse(entry.document_locations || '[]') } catch { return false }
    return Boolean(entry.collection_notes?.trim() && entry.retention_type && entry.retention_type !== 'UNDEFINED' && (entry.physical_document || entry.digital_document || locations.length))
  }
  public static object(value: any) {
    if (value == null) return {}
    if (typeof value === 'string') { try { value = JSON.parse(value) } catch { fail('Informações complementares inválidas.') } }
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Informações complementares inválidas.')
    return value
  }
  public static text(value: any, label: string, required = false, max = 5000) {
    if (value == null || value === '') { if (required) fail(`Informe ${label}.`); return null }
    if (typeof value !== 'string' || value.trim().length > max) fail(`Valor inválido para ${label}.`)
    if (required && !value.trim()) fail(`Informe ${label}.`)
    return value.trim() || null
  }
  public static id(value: any, label: string, required = false) {
    if (value == null || value === '') { if (required) fail(`Informe ${label}.`); return null }
    if (!Number.isSafeInteger(value) || value <= 0) fail(`Identificador inválido: ${label}.`)
    return value as number
  }
  public static date(value: any, label: string, required = false, datetime = false) {
    const text = this.text(value, label, required, 30)
    if (text && (!(datetime ? /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/ : /^\d{4}-\d{2}-\d{2}$/).test(text) || Number.isNaN(Date.parse(text)) || new Date(text).toISOString().slice(0, 10) !== text.slice(0, 10))) fail(`Data inválida: ${label}.`)
    return text
  }
  public static ids(value: any, label: string) {
    if (!Array.isArray(value) || value.length > 1000) fail(`Lista inválida: ${label}.`)
    return [...new Set<number>(value.map((id: any) => this.id(id, label, true)!))]
  }
  public static details(value: any, fields: any[], complete = false, context: any = {}) {
    const input = this.object(value)
    const output: any = {}
    for (const key of Object.keys(input)) if (!fields.some(field => field.key === key)) fail(`Campo complementar desconhecido: ${key}.`)
    for (const field of fields) {
      const raw = input[field.key]
      const visible = !field.when || (Array.isArray(input[field.when]) ? input[field.when].length > 0 : Boolean(input[field.when] ?? context[field.when]))
      const required = complete && field.required && visible
      if (field.type === 'boolean') {
        if (raw !== undefined && typeof raw !== 'boolean') fail(`Valor inválido: ${field.label}.`)
        output[field.key] = raw ?? false
      } else if (['multiple', 'participants', 'activities'].includes(field.type)) {
        if (raw !== undefined && (!Array.isArray(raw) || raw.length > 1000)) fail(`Lista inválida: ${field.label}.`)
        const list = raw || []
        if (required && !list.length) fail(`Informe ${field.label}.`)
        if (field.options && list.some((item: any) => !field.options.includes(item))) fail(`Opção inválida: ${field.label}.`)
        output[field.key] = field.type === 'multiple' ? [...new Set(list)] : this.ids(list, field.label)
      } else if (['participant', 'department'].includes(field.type)) output[field.key] = this.id(raw, field.label, required)
      else if (['date', 'datetime-local'].includes(field.type)) output[field.key] = this.date(raw, field.label, required, field.type === 'datetime-local')
      else {
        output[field.key] = this.text(raw, field.label, required)
        if (output[field.key] && field.options && !field.options.includes(output[field.key])) fail(`Opção inválida: ${field.label}.`)
      }
    }
    return output
  }
  public static activity(body: any) {
    const status = body.status || 'DRAFT'
    if (!['DRAFT', 'COMPLETE', 'REVIEWED'].includes(status)) fail('Situação da atividade inválida.')
    const complete = status !== 'DRAFT'
    const legal = this.text(body.legal_basis, 'base legal', complete, 40)
    if (legal && !Object.hasOwnProperty.call(legalBases, legal)) fail('Base legal inválida.')
    const sensitive = this.text(body.sensitive_legal_basis, 'base legal sensível', false, 40)
    if (sensitive && !sensitiveBases.includes(sensitive)) fail('Base legal sensível inválida.')
    if (body.international_transfer !== undefined && typeof body.international_transfer !== 'boolean') fail('Transferência internacional inválida.')
    if (body.active !== undefined && typeof body.active !== 'boolean') fail('Situação de atividade inválida.')
    const details = this.details(body.details, activitySections.flatMap(section => section.fields), complete, body)
    if (complete && details.sensitive_data.length && !sensitive) fail('Informe a base legal para dados sensíveis.')
    return {
      name: this.text(body.name, 'nome da atividade', true, 180)!, purpose: this.text(body.purpose, 'finalidade', complete) || '',
      legal_basis: legal, sensitive_legal_basis: sensitive, data_subject_category: details.subjects.join(', ').slice(0, 120) || this.text(body.data_subject_category, 'categoria de titulares', false, 120) || '',
      retention_rule: this.text(body.retention_rule, 'regra de retenção'), sharing_description: this.text(body.sharing_description, 'descrição do compartilhamento'),
      international_transfer: body.international_transfer ?? false, active: body.active ?? true,
      department_id: this.id(body.department_id, 'setor', complete), responsible_id: this.id(body.responsible_id, 'responsável', complete),
      category: this.text(body.category, 'categoria', complete, 120), status, details: JSON.stringify(details),
    }
  }
  public static record(kind: string, body: any) {
    if (!Object.hasOwnProperty.call(recordFields, kind)) fail('Tipo de registro inválido.')
    const statuses = kind === 'ACTION' ? ['OPEN', 'IN_PROGRESS', 'WAITING', 'COMPLETED', 'CANCELLED'] : ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']
    if (!statuses.includes(body.status || 'OPEN')) fail('Situação inválida.')
    if (!['LOW', 'NORMAL', 'HIGH', 'URGENT'].includes(body.priority || 'NORMAL')) fail('Prioridade inválida.')
    const details = this.details(body.details, recordFields[kind], true)
    if (body.status === 'COMPLETED') {
      this.text(details.conclusion || details.attendance, 'conclusão ou registro de presença', true)
      if (kind === 'REQUEST') {
        this.text(details.response, 'resposta fornecida', true)
        this.text(details.identity_verification, 'verificação de identidade', true)
        if (details.request_type === 'Eliminação') this.text(details.preservation_analysis, 'análise da obrigação de conservação', true)
      }
      if (kind === 'INCIDENT') {
        this.text(details.risk_assessment, 'avaliação de risco', true)
        if (!details.assessment_responsible || !details.notify_anpd || !details.notify_subjects || details.notify_anpd === 'Em avaliação' || details.notify_subjects === 'Em avaliação') fail('Conclua a avaliação de comunicação do incidente.')
        this.text(details.deadline_basis, 'fundamento da avaliação e do prazo', true)
      }
    }
    if (kind === 'INCIDENT' && (details.notify_anpd === 'Necessária' || details.notify_subjects === 'Necessária') && (!details.notification_deadline || !details.deadline_basis)) fail('Informe o prazo de comunicação e seu fundamento.')
    return {
      kind, title: this.text(body.title, 'título', true, 180)!, status: body.status || 'OPEN',
      responsible_id: this.id(body.responsible_id, 'responsável', true), activity_id: this.id(body.activity_id, 'atividade'), origin_id: this.id(body.origin_id, 'origem'),
      due_date: this.date(body.due_date, 'prazo', kind !== 'TRAINING'), priority: body.priority || 'NORMAL', details: JSON.stringify(details),
    }
  }
}
