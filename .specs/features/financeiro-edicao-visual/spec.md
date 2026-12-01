# Financeiro — Edição com o Tema Escuro do Painel Specification

## Problem Statement

O detalhe e o formulário de edição do financeiro usam fundo claro e cards brancos, enquanto as demais telas de edição do painel (eventos, patrimônio, liderança) usam o fundo `hero-lite-admin` e cards `hero-background-admin`. A inconsistência visual quebra a leitura do painel e faz o financeiro parecer um módulo separado.

## Goals

- [x] Aplicar ao detalhe do lançamento o mesmo fundo e card escuro das telas de edição existentes.
- [x] Aplicar ao formulário de edição o mesmo card, labels, inputs e botões do padrão escuro.
- [x] Preservar campos, ações, aviso de fechamento, RBAC e comportamento de submit.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Alterar layout, ordem ou campos do formulário | A solicitação é visual; o fluxo existente permanece |
| Alterar API, banco, RBAC ou auditoria | Nenhuma mudança funcional |
| Redesenhar o portal público ou outras telas admin | Fora do escopo desta correção |
| Criar componentes compartilhados de tema | Duas telas pequenas; o padrão já existe em classes CSS |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | --------------- | --------- | ---------- |
| Tema de referência | Telas de edição de eventos/patrimônio/liderança | Pedido explícito do operador, com print de eventos | y (pedido do usuário) |
| Escopo visual | Detalhe + formulário de edição | O print mostra a tela inteira, não só o form | y (pedido do usuário) |
| Cores e classes | Reutilizar `hero-lite-admin`, `hero-background-admin`, `text-white/*`, `bg-white/10` e `hero-background-accent` | Já são o padrão do painel; evita CSS novo | y (padrão do repo) |
| Comportamento | Inalterado | A mudança é somente de apresentação | y |

**Open questions:** none.

---

## User Stories

### P1: Editar lançamento no padrão visual do painel ⭐ MVP

**User Story**: As a FINANCEIRO, I want the financial edit screen to look like the other admin edit screens so that the panel feels consistent and the form remains easy to scan.

**Why P1**: O módulo é operacional e usado em produção; a inconsistência visual foi reportada pelo operador.

**Acceptance Criteria**:

1. WHEN a user with `financeiro:ler` opens a lançamento detail THEN the page SHALL use the `hero-lite-admin` section background and the summary card SHALL use the `hero-background-admin` dark surface.  <!-- event-driven -->
2. WHEN a writer opens the edit form THEN the form card SHALL use `hero-background-admin`, labels SHALL use light text (`text-white/80`), inputs SHALL use translucent light-on-dark styling (`bg-white/10` and `text-white/80`), and the save button SHALL use `hero-background-accent`.  <!-- event-driven -->
3. THE restyle SHALL preserve all detail fields, status/type badges, edit/cancel actions, cash-close warning, RBAC and submit behavior.  <!-- ubiquitous -->

**Independent Test**: As FINANCEIRO, open a `CONCILIADO` entry and confirm the section/card are dark; click "Editar lançamento" and confirm the form card, labels, inputs and save button use the same dark palette as "Editar evento". As SECRETARIA, confirm the form is not rendered.

---

## Edge Cases

- IF the lançamento is `CANCELADO` THEN the screen SHALL remain read-only, with no edit/cancel actions (existing FINCONC-03 behavior).
- IF the user lacks `financeiro:escrever` THEN the form SHALL not be rendered (existing RBAC behavior).
- IF the lançamento has `cash_close_id` THEN the warning SHALL remain visible and readable on the dark card.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| FINVIS-01 | P1: detalhe escuro | Execute | Verified |
| FINVIS-02 | P1: formulário escuro | Execute | Verified |
| FINVIS-03 | P1: comportamento preservado | Execute | Verified |

**Coverage:** 3 total, 3 mapped to execution plan, 0 unmapped

**Verification:** PASS em `.specs/features/financeiro-edicao-visual/validation.md` (3/3 ACs, sensor 12/12, 330/330 testes).

---

## Success Criteria

- [x] O detalhe usa `hero-lite-admin` + `hero-background-admin` e não usa `bg-bg-gray`.
- [x] O formulário usa card escuro, labels/inputs claros e botão de salvar com `hero-background-accent`.
- [x] Os testes existentes de FINCONC continuam passando e os novos asserts de estilo passam.
- [x] Gates `lint`, `typecheck`, `test:ci` e `build` passam.
