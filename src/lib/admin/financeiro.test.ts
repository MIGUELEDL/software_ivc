import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  atualizarLancamento,
  cancelarLancamento,
  LancamentoNaoCancelavelError,
} from "./financeiro";

const { createServerClient } = vi.hoisted(() => ({
  createServerClient: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createServerClient }));

type Existente = { id: string; status: string } | null;

function montarCliente(options: {
  existente: Existente;
  atualizado: Record<string, unknown>;
}) {
  const maybeSingle = vi.fn().mockResolvedValue({
    data: options.existente,
    error: null,
  });
  const eqLeitura = vi.fn(() => ({ maybeSingle }));
  const selectLeitura = vi.fn(() => ({ eq: eqLeitura }));

  const single = vi.fn().mockResolvedValue({
    data: options.atualizado,
    error: null,
  });
  const selectAtualizacao = vi.fn(() => ({ single }));
  const eqAtualizacao = vi.fn(() => ({ select: selectAtualizacao }));
  const update = vi.fn(() => ({ eq: eqAtualizacao }));

  const from = vi.fn(() => ({
    select: selectLeitura,
    update,
  }));

  createServerClient.mockResolvedValue({ from });

  return { from, update, eqAtualizacao, single };
}

beforeEach(() => {
  vi.clearAllMocks();
});

/**
 * FINCONC-01/02/03: o serviço não bloqueia CONCILIADO e só recusa cancelar
 * CANCELADO. Os stubs devolvem o status real para que a guarda antiga
 * (`status === "CONCILIADO"` ou `status !== "PENDENTE"`) falhe o teste.
 */
describe("financeiro — edição e cancelamento de CONCILIADO", () => {
  it("FINCONC-01: atualiza lançamento CONCILIADO e persiste os campos", async () => {
    const cliente = montarCliente({
      existente: { id: "tx-1", status: "CONCILIADO" },
      atualizado: {
        id: "tx-1",
        status: "CONCILIADO",
        descricao: "Corrigido",
      },
    });

    const lancamento = await atualizarLancamento("tx-1", {
      descricao: "Corrigido",
    });

    expect(lancamento.status).toBe("CONCILIADO");
    expect(lancamento.descricao).toBe("Corrigido");
    expect(cliente.update).toHaveBeenCalledWith(
      expect.objectContaining({
        descricao: "Corrigido",
        updated_at: expect.any(String),
      })
    );
    expect(cliente.eqAtualizacao).toHaveBeenCalledWith("id", "tx-1");
  });

  it("FINCONC-02: cancela lançamento CONCILIADO e grava CANCELADO", async () => {
    const cliente = montarCliente({
      existente: { id: "tx-1", status: "CONCILIADO" },
      atualizado: { id: "tx-1", status: "CANCELADO" },
    });

    const lancamento = await cancelarLancamento("tx-1");

    expect(lancamento.status).toBe("CANCELADO");
    expect(cliente.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "CANCELADO",
        updated_at: expect.any(String),
      })
    );
  });

  it("FINCONC-03: recusa cancelar CANCELADO sem tocar no banco", async () => {
    const cliente = montarCliente({
      existente: { id: "tx-1", status: "CANCELADO" },
      atualizado: { id: "tx-1", status: "CANCELADO" },
    });

    await expect(cancelarLancamento("tx-1")).rejects.toBeInstanceOf(
      LancamentoNaoCancelavelError
    );
    expect(cliente.update).not.toHaveBeenCalled();
  });
});
