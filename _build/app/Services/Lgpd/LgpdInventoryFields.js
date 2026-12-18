"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.templates = exports.sensitiveBases = exports.legalBases = exports.recordFields = exports.activitySections = void 0;
const field = (key, label, type = 'text', options, required = false, when) => ({ key, label, type, options, required, when });
exports.activitySections = [
    { title: 'Identificação', fields: [field('description', 'Descrição', 'textarea'), field('activity_type', 'Tipo de atividade'), field('impact_assessment', 'Avaliação de impacto e justificativa de risco', 'textarea')] },
    { title: 'Finalidade e fundamento legal', fields: [field('legal_justification', 'Justificativa da base legal', 'textarea', undefined, true), field('legal_notes', 'Observações complementares', 'textarea')] },
    { title: 'Dados e titulares', fields: [
            field('subjects', 'Categorias de titulares', 'multiple', ['Clientes', 'Funcionários', 'Prestadores de serviços', 'Fornecedores', 'Usuários', 'Cidadãos', 'Outros'], true),
            field('personal_data', 'Categorias de dados pessoais', 'multiple', ['Identificação pessoal', 'Dados de contato', 'Dados cadastrais', 'Dados financeiros', 'Dados profissionais', 'Dados patrimoniais', 'Dados de localização', 'Outros dados pessoais'], true),
            field('sensitive_data', 'Dados pessoais sensíveis', 'multiple', ['Dados de saúde', 'Dados biométricos', 'Dados genéticos', 'Origem racial ou étnica', 'Convicção religiosa', 'Opinião política', 'Filiação sindical', 'Vida sexual', 'Outros dados sensíveis previstos na legislação']),
            field('sensitive_justification', 'Hipótese legal aplicável aos dados sensíveis', 'textarea', undefined, true, 'sensitive_data'),
        ] },
    { title: 'Coleta, armazenamento e compartilhamento', fields: [
            field('collection_sources', 'Origem e forma de coleta', 'multiple', ['Atendimento presencial', 'Portal eletrônico', 'Aplicativo', 'E-mail', 'Central eletrônica', 'Integração com sistemas', 'Documentos físicos', 'Outros'], true),
            field('collection_description', 'Como os dados chegam à organização', 'textarea', undefined, true),
            field('collection_frequency', 'Frequência de coleta (opcional)'),
            field('environments', 'Onde os dados ficam ou circulam', 'multiple', ['Sistema Digi3', 'Cartosoft', 'Outros sistemas internos', 'Arquivo físico', 'Servidor próprio', 'Hospedagem em nuvem', 'Outros ambientes'], true),
            field('infrastructure_supplier', 'Fornecedor de hospedagem ou infraestrutura'),
            field('has_sharing', 'Existe compartilhamento?', 'boolean'),
            field('sharing_recipient', 'Destinatário', 'text', undefined, true, 'has_sharing'),
            field('sharing_purpose', 'Finalidade do compartilhamento', 'textarea', undefined, true, 'has_sharing'),
            field('shared_data', 'Categorias compartilhadas', 'textarea', undefined, true, 'has_sharing'),
            field('recipient_type', 'Tipo de destinatário', 'text', undefined, true, 'has_sharing'),
            field('destination_country', 'País de destino', 'text', undefined, true, 'international_transfer'),
            field('transfer_mechanism', 'Mecanismo de transferência aplicável', 'textarea', undefined, true, 'international_transfer'),
        ] },
    { title: 'Retenção e destinação', fields: [
            field('retention_type', 'Tipo de retenção', 'select', ['Temporária', 'Permanente', 'Prazo determinado', 'Conforme obrigação legal', 'Conforme tabela de temporalidade', 'Outro'], true),
            field('retention_period', 'Prazo de armazenamento', 'text', undefined, true), field('retention_criteria', 'Critério para definição do prazo', 'textarea', undefined, true),
            field('disposition', 'Destinação após o prazo', 'select', ['Eliminação', 'Anonimização', 'Arquivamento', 'Conservação por obrigação legal', 'Outra destinação justificada'], true),
            field('legal_preservation', 'Existe obrigação legal de conservação?', 'boolean'), field('retention_notes', 'Observações de retenção', 'textarea'),
        ] },
    { title: 'Segurança e pendências', fields: [
            field('security_measures', 'Medidas de segurança existentes', 'multiple', ['Controle de acesso', 'Autenticação', 'Backup', 'Teste de restauração', 'Criptografia', 'Controle de permissões', 'Registro de acessos', 'Monitoramento', 'Treinamento', 'Política de segurança', 'Outras medidas']),
            field('security_description', 'Descrição das medidas e controles', 'textarea', undefined, true),
        ] },
];
exports.recordFields = {
    REQUEST: [field('received_at', 'Data de recebimento', 'date', undefined, true), field('requester', 'Identificação do solicitante', 'text', undefined, true), field('channel', 'Forma de recebimento', 'text', undefined, true), field('request_type', 'Tipo de solicitação', 'select', ['Confirmação de tratamento', 'Acesso aos dados', 'Correção', 'Anonimização', 'Bloqueio', 'Eliminação', 'Portabilidade', 'Informação sobre compartilhamento', 'Revogação de consentimento', 'Outros direitos'], true), field('identity_verification', 'Verificação de identidade', 'textarea'), field('preservation_analysis', 'Análise das obrigações de conservação (especialmente em pedidos de eliminação)', 'textarea'), field('response', 'Resposta e providências', 'textarea'), field('conclusion', 'Desfecho', 'textarea')],
    INCIDENT: [field('known_at', 'Data e hora de conhecimento', 'datetime-local', undefined, true), field('occurred_at', 'Data e hora estimada da ocorrência', 'datetime-local'), field('incident_type', 'Tipo de incidente', 'select', ['Acesso não autorizado', 'Perda de dados', 'Vazamento', 'Envio equivocado', 'Indisponibilidade', 'Alteração indevida', 'Outros'], true), field('affected_activities', 'Outras atividades afetadas', 'activities'), field('data_categories', 'Categorias de dados envolvidas', 'textarea'), field('affected_subjects', 'Titulares potencialmente afetados', 'textarea'), field('description', 'Descrição', 'textarea', undefined, true), field('containment', 'Medidas de contenção', 'textarea'), field('risk_assessment', 'Avaliação de risco', 'textarea'), field('notify_anpd', 'Comunicação à ANPD', 'select', ['Em avaliação', 'Necessária', 'Dispensada com justificativa']), field('notify_subjects', 'Comunicação aos titulares', 'select', ['Em avaliação', 'Necessária', 'Dispensada com justificativa']), field('assessment_responsible', 'Responsável pela avaliação', 'participant'), field('notification_deadline', 'Prazo de comunicação validado pelo responsável', 'date'), field('deadline_basis', 'Fundamento do prazo e avaliação de comunicação', 'textarea'), field('measures', 'Providências adotadas', 'textarea'), field('conclusion', 'Desfecho', 'textarea')],
    ACTION: [field('description', 'Descrição da pendência', 'textarea', undefined, true), field('conclusion', 'Providências e conclusão', 'textarea')],
    TRAINING: [field('training_date', 'Data do treinamento', 'date', undefined, true), field('instructor', 'Instrutor', 'text', undefined, true), field('participants', 'Participantes', 'participants', undefined, true), field('department_id', 'Setor', 'department'), field('material', 'Material utilizado', 'textarea'), field('attendance', 'Lista de presença / registro', 'textarea'), field('notes', 'Observações', 'textarea')],
};
exports.legalBases = { CONSENT: 'Consentimento', LEGAL_OBLIGATION: 'Obrigação legal ou regulatória', PUBLIC_POLICY: 'Política pública', RESEARCH: 'Pesquisa', CONTRACT: 'Contrato ou procedimentos preliminares', LEGAL_CLAIMS: 'Exercício regular de direitos', LIFE_PROTECTION: 'Proteção da vida', HEALTH_PROTECTION: 'Tutela da saúde', LEGITIMATE_INTEREST: 'Legítimo interesse', CREDIT_PROTECTION: 'Proteção do crédito', OTHER: 'Outra hipótese legalmente aplicável' };
exports.sensitiveBases = ['CONSENT', 'LEGAL_OBLIGATION', 'PUBLIC_POLICY', 'RESEARCH', 'LEGAL_CLAIMS', 'LIFE_PROTECTION', 'HEALTH_PROTECTION', 'FRAUD_PREVENTION'];
exports.templates = {
    NOTARY: ['Emissão de certidões', 'Registro de nascimento', 'Registro de casamento', 'Registro de óbito', 'Escrituras', 'Procurações', 'Reconhecimento de firma', 'Atendimento ao público', 'Gestão de funcionários', 'Gestão financeira'],
    COMPANY: ['Recursos humanos', 'Folha de pagamento', 'Atendimento', 'Cadastro de clientes', 'Comercial', 'Financeiro', 'Marketing', 'Gestão de fornecedores', 'Tecnologia da informação'],
};
//# sourceMappingURL=LgpdInventoryFields.js.map