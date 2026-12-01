import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

const { requireEscrita, cancelarLancamento, registrarAuditoria } = vi.hoisted(
  () => ({
    requireEscrita: vi.fn(),
    cancelarLancamento: vi.fn(),
    registrarAuditoria: vi.fn(),
  })
);

vi.mock("@/lib/admin/http", () => ({ requireEscrita }));
vi.mock("@/lib/admin/financeiro", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/admin/financeiro")>();
  return { ...original, cancelarLancamento };
});
vi.mock("@/lib/admin/auditoria", () => ({
  registrarAuditoria,
  extrairInfoRequest: vi.fn(() => ({
    ip: "127.0.0.1",
    user_agent: "vitest",
  })),
}));

const PARAMS = { params: Promise.resolve({ id: "tx-1" }) };

function fazerRequest(): Request {
  return new Request("http://localhost/api/admin/financeiro/tx-1/cancelar", {
    method: "POST",
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

/**
 * FINCONC-02/03/06: cancelar CONCILIADO passa pela guarda de escrita, grava
 * CANCELADO e audita `cancelar`; CANCELADO continua recusado.
 */
describe("POST /api/admin/financeiro/[id]/cancelar (FINCONC-02/03/06)", () => {
  it("retorna 403 sem escrita e não chama serviço nem auditoria", async () => {
    requireEscrita.mockResolvedValue(
      NextResponse.json({ error: "nao_autorizado" }, { status: 403 })
    );

    const res = await POST(fazerRequest(), PARAMS);

    expect(res.status).toBe(403);
    expect(cancelarLancamento).not.toHaveBeenCalled();
    expect(registrarAuditoria).not.toHaveBeenCalled();
  });

  it("cancela CONCILIADO e audita acao cancelar", async () => {
    requireEscrita.mockResolvedValue({ sub: "admin-1" });
    cancelarLancamento.mockResolvedValue({
      id: "tx-1",
      status: "CANCELADO",
    });

    const res = await POST(fazerRequest(), PARAMS);
    const body = (await res.json()) as {
      lancamento: { status: string };
    };

    expect(res.status).toBe(200);
    expect(body.lancamento.status).toBe("CANCELADO");
    expect(cancelarLancamento).toHaveBeenCalledWith("tx-1");
    expect(registrarAuditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        autor: "admin-1",
        acao: "cancelar",
        entidade: "financeiro",
        entidade_id: "tx-1",
      })
    );
  });

  it("recusa CANCELADO com 400 transacao_nao_cancelavel", async () => {
    const { LancamentoNaoCancelavelError } = await import(
      "@/lib/admin/financeiro"
    );
    requireEscrita.mockResolvedValue({ sub: "admin-1" });
    cancelarLancamento.mockRejectedValue(new LancamentoNaoCancelavelError());

    const res = await POST(fazerRequest(), PARAMS);
    const body = (await res.json()) as { error: string };

    expect(res.status).toBe(400);
    expect(body.error).toBe("transacao_nao_cancelavel");
  });
});
