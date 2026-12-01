# Financeiro — Editar e Cancelar Conciliado Validation

**Date**: 2026-11-30
**Spec**: `.specs/features/financeiro-editar-conciliado/spec.md`
**Diff range**: `c1c5518..working tree` (uncommitted; 5 new test files are untracked)
**Verifier**: independent sub-agent (author ≠ verifier)

## Validation: PASS

The iteration-2 AC4/AC5 gap is closed and the iteration-3 typecheck blocker is fixed. All 8
acceptance criteria have spec-anchored evidence, all four build gates pass, and all 8 sensor
mutations are killed.

---

## Scope Note

No `tasks.md` exists for this feature; validation is anchored directly to the 8 acceptance
criteria in the spec. The working tree adds 16 Vitest tests; the new test files remain untracked
and must be staged in the feature commit.

---

## Spec-Anchored Acceptance Criteria

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| AC1: writer edits `CONCILIADO` | persist partial changes, return 200 with updated entry | `src/lib/admin/financeiro.test.ts:56-79` — `update` called with `descricao`; `src/app/api/admin/financeiro/[id]/route.test.ts:60-88` — `res.status === 200`, body has `CONCILIADO` + `Corrigido` | ✅ PASS |
| AC2: writer cancels `CONCILIADO` | status `CANCELADO`, return 200 with updated entry | `src/lib/admin/financeiro.test.ts:81-96` — `update` called with `status: "CANCELADO"`; `src/app/api/admin/financeiro/[id]/cancelar/route.test.ts:57-80` — 200 + `CANCELADO` | ✅ PASS |
| AC3: cancel a `CANCELADO` | 400 `{ error: "transacao_nao_cancelavel" }` | `src/lib/admin/financeiro.test.ts:98-108` — rejects `LancamentoNaoCancelavelError`, no update; `src/app/api/admin/financeiro/[id]/cancelar/route.test.ts:82-94` — 400 + exact error | ✅ PASS |
| AC4: writer + `PENDENTE`/`CONCILIADO` detail page renders actions; `CANCELADO` does not | detail page renders edit/cancel for PENDENTE/CONCILIADO, not for CANCELADO | component: `src/app/admin/financeiro/[id]/lancamento-acoes.test.tsx:38-50` (PENDENTE/CONCILIADO buttons), `:52-58` (CANCELADO empty); page inclusion: `src/app/admin/financeiro/[id]/page.test.tsx:97-111` — `LancamentoAcoes.mock.calls[0][0].lancamento` has `id: "tx-1"`, `status: "CONCILIADO"`; page strip: `page.test.tsx:114-125` (CANCELADO no strip); probe `scripts/probes-admin-financeiro.sh:305-313` requires `<LancamentoAcoes` in `$DETALHE` | ✅ PASS |
| AC5: `CONCILIADO` with non-null `cash_close_id` | still render actions and show non-recalculation warning | warning: `src/app/admin/financeiro/[id]/page.test.tsx:69-80` (warning present), `:82-95` (absent when null); actions: `page.test.tsx:97-111` delivers the `CONCILIADO` lançamento (with `cash_close_id: "close-1"`) to `LancamentoAcoes`; probe `scripts/probes-admin-financeiro.sh:305-313` | ✅ PASS |
| AC6: successful edit/cancel | audit action `editar`/`cancelar` + transaction id | `src/app/api/admin/financeiro/[id]/route.test.ts:79-87` — `acao: "editar"`, `entidade_id: "tx-1"`, `autor`, `payload`; `src/app/api/admin/financeiro/[id]/cancelar/route.test.ts:72-79` — `acao: "cancelar"`, `entidade_id: "tx-1"` | ✅ PASS |
| AC7: authorize via `requireEscrita("financeiro")`, 403 without write | 403 and no service/audit call | `src/app/api/admin/financeiro/[id]/route.test.ts:48-58` — 403, service/audit not called; `src/app/api/admin/financeiro/[id]/cancelar/route.test.ts:45-55` — same; source `route.ts:51`, `cancelar/route.ts:21`; probe `scripts/probes-admin-financeiro.sh:279-280`, `:290-292` | ✅ PASS |
| AC8: PATCH response for `CONCILIADO` | no `transacao_conciliada` error | `src/app/api/admin/financeiro/[id]/route.test.ts:60-88` — 200 + updated body; probe `scripts/probes-admin-financeiro.sh:279-288` — negative grep for `LancamentoConciliadoError`/`transacao_conciliada`; service `financeiro.test.ts:56-79` proves update persists | ✅ PASS |

**Status**: ✅ All 8 ACs covered; 0 spec-precision gaps.

---

## Gate Results

| Gate | Command | Result |
| ---- | ------- | ------ |
| Tests | `npm run test:ci` | ✅ 35 files, 326/326 passed |
| Lint | `npm run lint` | ✅ 0 errors, 5 pre-existing warnings (none in feature files) |
| Typecheck | `npm run typecheck` | ✅ pass (`tsc --noEmit`, exit 0) |
| Build | `npm run build` | ✅ pass |
| Auditoria probe | `npm run probe:admin-auditoria` | ✅ 74 ok, 0 fail |
| Financeiro static probe | `bash scripts/probes-admin-financeiro.sh` (static section) | ⚠️ 50 ok, 3 pre-existing dashboard failures (unrelated: `src/app/admin/page.tsx` no longer has the Financeiro card/resumo/hrefs); all FINCONC checks pass |

Runtime probe was **not** executed: no local server and the dev Supabase project is INACTIVE;
production execution is forbidden. This remains a documented environment-gated caveat.

---

## Discrimination Sensor

Scratch: temporary worktree at `c1c5518` + working-tree diff + untracked test files; each mutation
was applied to a pristine copy and `npm run test:ci` was run. Real-tree `git status --porcelain`
matched the pre-sensor baseline after cleanup.

| Mutation | File:line | Description | Killed? |
| -------- | --------- | ----------- | ------- |
| M1 | `src/lib/admin/financeiro.ts:191-202` | Re-added `CONCILIADO` edit guard | ✅ Killed by `financeiro.test.ts:56` |
| M2 | `src/lib/admin/financeiro.ts:254-256` | Cancel guard changed from `=== "CANCELADO"` to `!== "PENDENTE"` | ✅ Killed by `financeiro.test.ts:81` |
| M3 | `src/app/admin/financeiro/[id]/page.tsx:222` | Detail strip guard reverted to `=== "PENDENTE"` | ✅ Killed by `page.test.tsx:69` |
| M4 | `src/app/admin/financeiro/[id]/lancamento-acoes.tsx:29-31` | Component guard reverted to `!== "PENDENTE"` | ✅ Killed by `lancamento-acoes.test.tsx:38` |
| M5 | `src/app/admin/financeiro/[id]/page.tsx:235-236` | `cash_close_id` warning condition inverted | ✅ Killed by `page.test.tsx:69` |
| M6 | `[id]/route.ts:81`, `cancelar/route.ts:33` | Audit actions changed (`editar`→`criar`, `cancelar`→`excluir`) | ✅ Killed by `route.test.ts:60` and `cancelar/route.test.ts:57` |
| M7 | `[id]/route.ts:51` | PATCH guard `requireEscrita("financeiro")` → `authAdmin("financeiro")` | ✅ Killed by `route.test.ts:48` and `:60` (500 vs 403/200) |
| M8 | `src/app/admin/financeiro/[id]/page.tsx:254` | Removed required side effect `<LancamentoAcoes lancamento={lancamento} />` | ✅ Killed by `page.test.tsx:97-111` (`mock.calls[0]` undefined → `props?.lancamento` undefined → assertion fails) |

**Sensor depth**: P0/full (8 mutations, all required branches + one required side effect)
**Sensor outcome**: 8/8 killed — ✅ PASS

---

## Remaining Caveats (non-blocking)

1. **Runtime probe environment-gated:** FINCONC-01/02/03 runtime HTTP checks were not executed
   (no local server; dev Supabase INACTIVE; production forbidden). Service + route Vitest layers
   and the static probe provide the current evidence.
2. **Untracked tests:** the 5 new test files are untracked and must be staged in the feature commit.
3. **Pre-existing static probe noise:** the financeiro static probe still exits non-zero on 3 stale
   dashboard checks unrelated to this feature; every FINCONC static check passes.
