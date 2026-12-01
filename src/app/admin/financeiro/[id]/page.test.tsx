import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import type { Lancamento } from "@/lib/admin/financeiro-types";
import LancamentoDetalhePage from "./page";

const { getClaims, can, buscarLancamento, LancamentoAcoes } = vi.hoisted(
  () => ({
    getClaims: vi.fn(),
    can: vi.fn(),
    buscarLancamento: vi.fn(),
    LancamentoAcoes: vi.fn(() => null) as Mock<
      (props: { lancamento: Lancamento }) => null
    >,
  })
);

vi.mock("@/lib/auth/claims", () => ({ getClaims }));
vi.mock("@/lib/auth/rbac", () => ({ can }));
vi.mock("@/lib/admin/financeiro", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/admin/financeiro")>();
  return { ...original, buscarLancamento };
});
vi.mock("./lancamento-acoes", () => ({ LancamentoAcoes }));
vi.mock("next/link", () => ({
  default: function LinkMock({
    href,
    children,
  }: {
    href: string;
    children?: ReactNode;
  }) {
    return <a href={href}>{children}</a>;
  },
}));

const LANCAMENTO: Lancamento = {
  id: "tx-1",
  descricao: "Dízimo",
  valor: 100,
  tipo: "RECEITA",
  metodo: "PIX",
  status: "CONCILIADO",
  categoria: null,
  observacoes: null,
  data: "2026-11-30",
  external_reference: null,
  webhook_event_id: null,
  cash_close_id: "close-1",
  created_by: null,
  created_at: "2026-11-30T10:00:00.000Z",
  updated_at: "2026-11-30T10:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  getClaims.mockResolvedValue({ role: "FINANCEIRO" });
  can.mockResolvedValue(true);
});

/**
 * FINCONC-05: CONCILIADO com cash_close_id mostra o aviso de snapshot; sem
 * vínculo não mostra. CANCELADO não exibe a faixa de edição/cancelamento.
 */
describe("/admin/financeiro/[id] — aviso de fechamento (FINCONC-05)", () => {
  it("mostra o aviso quando CONCILIADO tem cash_close_id", async () => {
    buscarLancamento.mockResolvedValue(LANCAMENTO);

    const html = renderToStaticMarkup(
      await LancamentoDetalhePage({ params: Promise.resolve({ id: "tx-1" }) })
    );

    expect(html).toContain(
      "Este lançamento faz parte de um fechamento de caixa"
    );
    expect(html).toContain("não recalcula o snapshot já registrado");
    expect(html).toMatch(/<p[^>]*class="[^"]*text-amber-300[^"]*"[^>]*>/);
  });

  it("não mostra o aviso quando cash_close_id é nulo", async () => {
    buscarLancamento.mockResolvedValue({
      ...LANCAMENTO,
      cash_close_id: null,
    });

    const html = renderToStaticMarkup(
      await LancamentoDetalhePage({ params: Promise.resolve({ id: "tx-1" }) })
    );

    expect(html).not.toContain(
      "Este lançamento faz parte de um fechamento de caixa"
    );
  });

  it("FINCONC-04: entrega o lançamento ao componente de ações", async () => {
    buscarLancamento.mockResolvedValue(LANCAMENTO);

    await renderToStaticMarkup(
      await LancamentoDetalhePage({ params: Promise.resolve({ id: "tx-1" }) })
    );

    const props = LancamentoAcoes.mock.calls[0]?.[0];

    expect(props?.lancamento).toEqual(
      expect.objectContaining({
        id: "tx-1",
        status: "CONCILIADO",
      })
    );
  });

  it("FINVIS-01: usa o fundo e o card escuros das telas de edição", async () => {
    buscarLancamento.mockResolvedValue(LANCAMENTO);

    const html = renderToStaticMarkup(
      await LancamentoDetalhePage({ params: Promise.resolve({ id: "tx-1" }) })
    );

    expect(html).toMatch(
      /<section[^>]*class="[^"]*hero-lite-admin[^"]*"/
    );
    expect(html).toMatch(
      /<div[^>]*class="[^"]*rounded-2xl[^"]*hero-background-admin[^"]*"/
    );
    expect(html).toMatch(
      /<span[^>]*class="[^"]*text-white\/60[^"]*"[^>]*>Lançamento conciliado/
    );
    expect(html).toContain("text-white/80");
    expect(html).not.toContain("bg-bg-gray");
  });

  it("FINVIS-03: mantém campos e badges do detalhe", async () => {
    buscarLancamento.mockResolvedValue(LANCAMENTO);

    const html = renderToStaticMarkup(
      await LancamentoDetalhePage({ params: Promise.resolve({ id: "tx-1" }) })
    );

    for (const rotulo of [
      "Valor",
      "Data",
      "Categoria",
      "Método",
      "Observações",
      "Criado em",
      "Atualizado em",
    ]) {
      expect(html).toContain(`>${rotulo}<`);
    }

    expect(html).toContain("Dízimo");
    expect(html).toContain(">ENTRADA<");
    expect(html).toContain(">CONCILIADO<");
    expect(html).toContain("100,00");
  });

  it("FINVIS-03: não renderiza ações para leitor sem escrita", async () => {
    can.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    buscarLancamento.mockResolvedValue(LANCAMENTO);

    const html = renderToStaticMarkup(
      await LancamentoDetalhePage({ params: Promise.resolve({ id: "tx-1" }) })
    );

    expect(LancamentoAcoes).not.toHaveBeenCalled();
    expect(html).not.toContain("edite ou cancele abaixo");
  });

  it("não mostra a faixa de edição para CANCELADO", async () => {
    buscarLancamento.mockResolvedValue({
      ...LANCAMENTO,
      status: "CANCELADO",
    });

    const html = renderToStaticMarkup(
      await LancamentoDetalhePage({ params: Promise.resolve({ id: "tx-1" }) })
    );

    expect(html).not.toContain("edite ou cancele abaixo");
  });
});
