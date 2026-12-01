/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Lancamento } from "@/lib/admin/financeiro-types";
import { LancamentoAcoes } from "./lancamento-acoes";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

afterEach(cleanup);

const BASE: Lancamento = {
  id: "tx-1",
  descricao: "Dízimo",
  valor: 100,
  tipo: "RECEITA",
  metodo: "PIX",
  status: "PENDENTE",
  categoria: null,
  observacoes: null,
  data: "2026-11-30",
  external_reference: null,
  webhook_event_id: null,
  cash_close_id: null,
  created_by: null,
  created_at: "2026-11-30T10:00:00.000Z",
  updated_at: "2026-11-30T10:00:00.000Z",
};

/**
 * FINCONC-04: as ações de escrita existem para PENDENTE e CONCILIADO e
 * desaparecem para CANCELADO. Reverter a guarda para `!== "PENDENTE"` ou
 * `=== "CANCELADO"` quebra um dos lados.
 */
describe("LancamentoAcoes — ações por status (FINCONC-04)", () => {
  it.each(["PENDENTE", "CONCILIADO"] as const)(
    "renderiza editar e cancelar para %s",
    (status) => {
      render(<LancamentoAcoes lancamento={{ ...BASE, status }} />);

      expect(
        screen.getByRole("button", { name: "Editar lançamento" })
      ).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Cancelar lançamento" })
      ).toBeTruthy();
    }
  );

  it("não renderiza nada para CANCELADO", () => {
    const { container } = render(
      <LancamentoAcoes lancamento={{ ...BASE, status: "CANCELADO" }} />
    );

    expect(container.innerHTML).toBe("");
  });
});
