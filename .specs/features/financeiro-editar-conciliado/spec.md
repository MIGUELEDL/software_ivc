# Financeiro — Editar e Cancelar Conciliado Specification

## Problem Statement

Lançamentos com status `CONCILIADO` são imutáveis no painel. Quando um valor, descrição, tipo, método ou data é lançado errado, o operador não consegue corrigir, e um lançamento conciliado por engano não pode ser cancelado. O ajuste acaba fora do sistema, quebrando a trilha de auditoria.

## Goals

- [x] Permitir que usuários com `financeiro:escrever` editem lançamentos `CONCILIADO` com PATCH parcial.
- [x] Permitir que usuários com `financeiro:escrever` cancelem lançamentos `CONCILIADO` (soft-delete para `CANCELADO`).
- [x] Exibir as ações de editar e cancelar no detalhe para `PENDENTE` e `CONCILIADO`, e escondê-las para `CANCELADO`.
- [x] Manter o snapshot de fechamento de caixa inalterado quando um lançamento já incluído for editado ou cancelado.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Ações de editar/cancelar para `CANCELADO` | O usuário pediu `CONCILIADO`; `CANCELADO` continua definitivo na UI |
| Hard delete de lançamentos | O módulo usa soft-delete (`CANCELADO`) por decisão anterior |
| Recálculo retroativo de fechamentos de caixa | O fechamento é snapshot imutável; o aviso na UI deixa a divergência explícita |
| Novo fluxo de conciliação ou estorno contábil | Fora do escopo desta correção operacional |
| Alteração de RLS ou da matriz de permissões | `requireEscrita("financeiro")` já cobre o controle de acesso |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | --------------- | --------- | ---------- |
| `CONCILIADO` deixa de ser estado imutável | Edição e cancelamento permitidos para escritores | Decisão do usuário: erros acontecem e precisam ser corrigidos no sistema | y (decisão do usuário) |
| `CANCELADO` continua definitivo | Cancelar de novo retorna 400; UI não mostra ações | Evita reabrir um lançamento já removido sem uma decisão explícita | y (escopo do pedido) |
| `CONCILIADO` com `cash_close_id` preenchido | Continua editável/cancelável; UI mostra aviso de que o snapshot não é recalculado | O usuário pediu que `CONCILIADO` não seja bloqueio; o fechamento é histórico | n (default do agente) |
| Edição de `CANCELADO` via API | Mantém o comportamento atual (200), mas a UI não expõe ações | Fora do pedido; mudar isso seria uma regra nova de ciclo de vida | n (default do agente) |
| Campos editáveis | Os mesmos do fluxo `PENDENTE`, inclusive `status` | Reaproveita o formulário e a validação parciais existentes | y (decisão do usuário) |

**Open questions:** none — all resolved or logged above.

---

## User Stories

### P1: Corrigir lançamento conciliado ⭐ MVP

**User Story**: As a FINANCEIRO, I want to edit or cancel a reconciled entry so that operational mistakes can be corrected without leaving the audit trail.

**Why P1**: Toda a operação financeira já está concentrada em `CONCILIADO`; sem isso, erros não têm correção dentro do painel.

**Acceptance Criteria**:

1. WHEN a user with `financeiro:escrever` edits a `CONCILIADO` transaction THEN the system SHALL persist the partial changes and return 200 with the updated entry.  <!-- event-driven -->
2. WHEN a user with `financeiro:escrever` cancels a `CONCILIADO` transaction THEN the system SHALL set its status to `CANCELADO` and return 200 with the updated entry.  <!-- event-driven -->
3. IF a user tries to cancel a `CANCELADO` transaction THEN the system SHALL return 400 with `{ error: "transacao_nao_cancelavel" }`.  <!-- unwanted-behavior -->
4. WHILE a user has `financeiro:escrever` and the transaction status is `PENDENTE` or `CONCILIADO` the detail page SHALL render the edit and cancel actions; it SHALL NOT render them for `CANCELADO`.  <!-- state-driven -->
5. IF a `CONCILIADO` transaction has a non-null `cash_close_id` THEN the detail page SHALL still render the actions and SHALL display a warning that the existing cash close snapshot is not recalculated.  <!-- unwanted-behavior -->
6. WHEN an edit or cancellation succeeds THEN the system SHALL record an audit log with action `editar` or `cancelar` and the transaction id.  <!-- event-driven -->
7. THE system SHALL authorize edits and cancellations through `requireEscrita("financeiro")`, returning 403 to users without write permission.  <!-- ubiquitous -->
8. THE PATCH response for a `CONCILIADO` transaction SHALL NOT contain the error `transacao_conciliada`.  <!-- ubiquitous -->

**Independent Test**: As FINANCEIRO, open a `CONCILIADO` entry, edit the description, see 200 and the new value; cancel it, see `CANCELADO`; open another `CONCILIADO`, cancel it and confirm `CANCELADO`. As SECRETARIA, open the same entry and confirm no actions are rendered.

---

## Edge Cases

- IF the PATCH payload has an invalid field THEN the system SHALL return 400 with `{ error: "dados_invalidos", campos: { <field>: "<message>" } }`, preserving the existing validation.
- IF the transaction id does not exist THEN the system SHALL return 404 with `{ error: "nao_encontrado" }`.
- IF a `CONCILIADO` transaction is canceled twice THEN the second request SHALL return 400 with `{ error: "transacao_nao_cancelavel" }`.
- IF a `CONCILIADO` transaction with `cash_close_id` is canceled THEN the existing cash close totals SHALL remain unchanged.
- IF a concurrent edit changes the same transaction THEN the system SHALL use last-write-wins; no optimistic lock is added in this scope.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| FINCONC-01 | P1: editar `CONCILIADO` | Execute | Verified |
| FINCONC-02 | P1: cancelar `CONCILIADO` | Execute | Verified |
| FINCONC-03 | P1: `CANCELADO` definitivo | Execute | Verified |
| FINCONC-04 | P1: ações na UI por status | Execute | Verified |
| FINCONC-05 | P1: aviso de snapshot de caixa | Execute | Verified |
| FINCONC-06 | P1: RBAC e auditoria | Execute | Verified |

**Coverage:** 6 total, 6 mapped to execution plan, 0 unmapped

**Verification:** PASS em `.specs/features/financeiro-editar-conciliado/validation.md` (8/8 ACs, sensor 8/8, 326/326 testes).

---

## Success Criteria

- [ ] Os 82 lançamentos `CONCILIADO` de produção passam a exibir editar e cancelar para ADMIN/FINANCEIRO (pendente de deploy).
- [x] Nenhuma edição de `CONCILIADO` retorna `transacao_conciliada`.
- [x] Cancelar um `CONCILIADO` retorna 200 e persiste `CANCELADO`.
- [x] `SECRETARIA`, `LIDER` e `PATRIMONIAL` continuam sem ações de escrita.
- [x] Gates `lint`, `typecheck`, `test:ci` e `build` passam; probe estático atualizado.
