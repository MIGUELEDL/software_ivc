/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

  it("FINVIS-02: formulário usa card, labels e inputs do tema escuro", () => {
    const { container } = render(<LancamentoAcoes lancamento={BASE} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Editar lançamento" })
    );

    const form = container.querySelector("form");
    expect(form?.className).toContain("hero-background-admin");

    for (const rotulo of [
      "Descrição",
      "Valor (R$)",
      "Data",
      "Tipo",
      "Método de pagamento",
      "Status",
      "Categoria — opcional",
      "Observações — opcional",
    ]) {
      expect(screen.getByText(rotulo).className).toContain("text-white/80");
    }

    for (const id of [
      "descricao",
      "valor",
      "data",
      "tipo",
      "metodo",
      "status",
      "categoria",
      "observacoes",
    ]) {
      const controle = container.querySelector(`#${id}`);
      expect(controle?.className).toContain("bg-white/10");
      expect(controle?.className).toContain("text-white/80");
    }

    expect(
      screen.getByRole("button", { name: "Salvar alterações" }).className
    ).toContain("hero-background-accent");
  });

  it("não renderiza nada para CANCELADO", () => {
    const { container } = render(
      <LancamentoAcoes lancamento={{ ...BASE, status: "CANCELADO" }} />
    );

    expect(container.innerHTML).toBe("");
  });
});
