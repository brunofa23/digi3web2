# Inventário e gestão LGPD

## Fluxo e compatibilidade

O acesso principal é `/lgpd` (rota `lgpdInventory`). A atividade é permanente e seus vínculos usam `lgpd_participant_activities`. O acompanhamento mensal permanece em `/lgpd/planilha`; os cadastros compartilhados continuam disponíveis em `/lgpd/cadastros`.

Os registros mensais e seus parâmetros antigos permanecem intactos. Não há conversão automática de opções semanticamente ambíguas. A inspeção dos cadastros encontrou `Consentimento` e `Obrigação Legal` como dados sensíveis, `Permanente` como tratamento e nomenclaturas diferentes por organização. O novo inventário usa um catálogo comum, separado por finalidade, sem alterar esses registros antigos. Informações mensais históricas continuam acessíveis no acompanhamento mensal.

## Arquivos principais

- `app/Controllers/Http/LgpdInventoryController.ts`: API autenticada, consultas por organização, transações, vínculos, histórico, documentos, painel e exportações.
- `app/Services/Lgpd/LgpdInventoryService.ts`: validações substantivas e condicionais dos ciclos de vida.
- `app/Services/Lgpd/LgpdInventoryFields.ts`: seis seções, categorias, modelos iniciais e campos dos atendimentos; o catálogo é retornado à interface pela API.
- Models `LgpdActivity`, `LgpdParticipant`, `LgpdSetting`, `LgpdDpo`, `LgpdRecord`, `LgpdChange`, `LgpdDocument`.
- `LgpdController.ts`: compatibilidade com os cadastros anteriores, perfil, terceiros e designação de encarregado.
- `LgpdPeriodsController.ts`, `LgpdEntry.ts`: persistência da frequência e dos seis locais; revisão mensal exige informação substantiva.
- Frontend: `src/views/lgpd/LgpdInventory.vue`, `LgpdBasics.vue`, `LgpdMonthly.vue`, `src/plugins/router.js`, `src/components/menu/DefaultMenu.vue`.

Uma nova tela é necessária porque o inventário e os ciclos próprios de solicitações/incidentes não cabem no contrato da planilha mensal. O service concentra a regra de validação; os novos models representam registros persistidos, histórico transacional e evidências. Não há novo componente global.

## Banco e documentos

As migrations 1796900000012–14 são aditivas. A 0011 já existente também é necessária para `collection_notes`. As tabelas novas são `lgpd_records`, `lgpd_changes` e `lgpd_documents`; os cadastros existentes recebem atributos complementares. Há índices por organização/situação/setor, organização/tipo/situação e organização/prazo.

`lgpd_records.kind` distingue solicitação, incidente, ação e treinamento. Cada tipo tem campos validados próprios. Ações referenciam atividade e/ou solicitação/incidente. Não há exclusão automática de dados de titulares. Histórico guarda autor, data, campos alterados e valores completos na mesma transação da alteração.

Anexos de até 10 MB usam a integração Google Drive já existente, em `Digi3/LGPD/<organização>`, com arquivo temporário removido após envio. Os IDs do Drive ficam no banco e nunca são expostos na listagem. A API de download verifica organização e permissão. Uma evidência pode ter vários vínculos sem reenviar o arquivo. Há compatibilidade de leitura com eventuais documentos locais anteriores. A configuração de cloud da organização precisa estar operacional, como nos demais documentos do projeto.

Para aplicar exclusivamente as migrations desta evolução, sem executar outras pendências:

```sh
node scripts/migrate-lgpd-inventory.cjs          # conferência sem mutações
node scripts/migrate-lgpd-inventory.cjs --apply
```

O script usa a seleção restrita de arquivos do migrador Lucid. Não altera `.env` nem a configuração persistida de migrations. Não executar rollback em uma base com dados novos sem avaliar o impacto: o método down remove tabelas/campos novos.

## Critérios de preenchimento

Rascunho exige nome. Completo/revisado exige finalidade, setor, responsável vinculado, categoria, justificativa legal, categorias de titulares e dados, descrição da coleta, ambientes, retenção e descrição de segurança. Dados sensíveis exigem hipótese e justificativa; compartilhamento e transferência internacional exigem os respectivos campos. A frequência é opcional. Quantidade de opções selecionadas não gera índice de conformidade.

Solicitações/incidentes/ações exigem responsável e prazo. A conclusão exige evidência e desfecho; solicitações exigem resposta e verificação de identidade. Eliminação exige análise da conservação. Incidentes exigem avaliação de risco e decisão fundamentada sobre comunicação. Quando necessária, é exigido o prazo validado pelo responsável. Treinamentos são cadastrados por turma com participantes existentes e evidências.

O prazo é informado e validado pelo responsável. Não há calendário automático de feriados, decisão automática de comunicação nem concessão automática de simplificações a pequenas empresas. Os alertas mostram prazos vencidos e próximos de vencer (sete dias). Os modelos iniciais sugerem nomes de atividades e não preenchem justificativas legais ou declarações de conformidade.

Referências consultadas:

- [CNJ: Código Nacional de Normas, arts. 79–86](https://atos.cnj.jus.br/atos/detalhar/5243).
- [ANPD: comunicação de incidente](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis).
- [ANPD: agentes de pequeno porte](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022).

## Testes automatizados

Backend:

```sh
node tests/unit/lgpd_inventory.test.cjs
node tests/unit/lgpd_participant_details.test.cjs
node tests/integration/lgpd_inventory.cjs
node tests/integration/lgpd_inventory.cjs --live-drive
```

O teste de integração usa MySQL com transação global e rollback obrigatório; testa cadastro/recuperação, três participantes, revisão, histórico, solicitações, incidentes, ações, treinamento, anexos, exportação, permissão e isolamento. Por padrão simula apenas o transporte do Drive. `--live-drive` envia um arquivo genérico sem dados pessoais, confere o download e remove o arquivo ao final. As pastas de organização criadas pelo fluxo normal podem permanecer. Não executa migrations nem deixa registros de demonstração.

Frontend:

```sh
node tests/lgpd-inventory.test.mjs
node tests/lgpd-monthly-layout.test.mjs
node tests/lgpd-workforce.test.mjs
npm run build
```

## Validação manual dos três cenários

1. Em Configurações LGPD, selecionar Cartório. Em Nova atividade, usar o modelo de certidões, indicar setor/responsável e vincular três colaboradores existentes. Preencher as seis etapas, salvar, fechar e reabrir. Conferir participantes/cargos, categorias, locais, base legal e retenção. Alterar e conferir autor e campos no histórico. Duplicar e conferir que a cópia inicia como rascunho e não herda evidências como se fossem novas.
2. Registrar solicitação, atribuir responsável e prazo, salvar, anexar resposta/evidência e concluir. Em eliminação, verificar a exigência da análise de conservação. Registrar incidente, avaliar risco e comunicação, definir o prazo aplicável e criar ação vinculada. Concluir com evidência e justificativa. Acessar Documentos e vincular uma evidência existente a outro registro permitido.
3. Abrir Visão geral, filtrar período/setor e conferir atividades aguardando revisão, solicitações, incidentes e ações. Exportar inventário filtrado em CSV/JSON, abrir o arquivo e conferir organização, geração, responsáveis, participantes e revisão. Conferir separadamente a frequência e os seis locais ao salvar/reabrir um registro mensal.

A compilação do frontend e os testes de formulário não substituem uma inspeção visual no navegador. A checagem global TypeScript do backend ainda aponta erros preexistentes em outros módulos; os arquivos LGPD alterados devem ser conferidos separadamente nessa saída.
