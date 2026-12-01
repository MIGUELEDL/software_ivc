import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PATCH } from "./route";

const { requireEscrita, atualizarLancamento, registrarAuditoria } = vi.hoisted(
  () => ({
    requireEscrita: vi.fn(),
    atualizarLancamento: vi.fn(),
    registrarAuditoria: vi.fn(),
  })
);

vi.mock("@/lib/admin/http", () => ({ requireEscrita, authAdmin: vi.fn() }));
vi.mock("@/lib/admin/financeiro", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/admin/financeiro")>();
  return { ...original, atualizarLancamento };
});
vi.mock("@/lib/admin/auditoria", () => ({
  registrarAuditoria,
  extrairInfoRequest: vi.fn(() => ({
    ip: "127.0.0.1",
    user_agent: "vitest",
  })),
}));

const PARAMS = { params: Promise.resolve({ id: "tx-1" }) };

function fazerRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/admin/financeiro/tx-1", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

/**
 * FINCONC-01/06: PATCH de CONCILIADO passa pela guarda de escrita e audita
 * `editar` com o id do lançamento. A troca para `authAdmin` ou de `acao` para
 * `criar` quebra estes asserts.
 */
describe("PATCH /api/admin/financeiro/[id] (FINCONC-01/06)", () => {
  it("retorna 403 sem escrita e não chama serviço nem auditoria", async () => {
    requireEscrita.mockResolvedValue(
      NextResponse.json({ error: "nao_autorizado" }, { status: 403 })
    );

    const res = await PATCH(fazerRequest({ descricao: "Corrigido" }), PARAMS);

    expect(res.status).toBe(403);
    expect(atualizarLancamento).not.toHaveBeenCalled();
    expect(registrarAuditoria).not.toHaveBeenCalled();
  });

  it("edita CONCILIADO e audita acao editar", async () => {
    requireEscrita.mockResolvedValue({ sub: "admin-1" });
    atualizarLancamento.mockResolvedValue({
      id: "tx-1",
      status: "CONCILIADO",
      descricao: "Corrigido",
    });

    const res = await PATCH(fazerRequest({ descricao: "Corrigido" }), PARAMS);
    const body = (await res.json()) as {
      lancamento: { status: string; descricao: string };
    };

    expect(res.status).toBe(200);
    expect(body.lancamento.status).toBe("CONCILIADO");
    expect(body.lancamento.descricao).toBe("Corrigido");
    expect(atualizarLancamento).toHaveBeenCalledWith("tx-1", {
      descricao: "Corrigido",
    });
    expect(registrarAuditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        autor: "admin-1",
        acao: "editar",
        entidade: "financeiro",
        entidade_id: "tx-1",
        payload: { descricao: "Corrigido" },
      })
    );
  });

  it("mantém 404 nao_encontrado", async () => {
    const { LancamentoNaoEncontradoError } = await import(
      "@/lib/admin/financeiro"
    );
    requireEscrita.mockResolvedValue({ sub: "admin-1" });
    atualizarLancamento.mockRejectedValue(new LancamentoNaoEncontradoError());

    const res = await PATCH(fazerRequest({ descricao: "Corrigido" }), PARAMS);
    const body = (await res.json()) as { error: string };

    expect(res.status).toBe(404);
    expect(body.error).toBe("nao_encontrado");
  });
});
