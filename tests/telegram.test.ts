import { describe, expect, it, vi } from "vitest";
import { PedidoRequestSchema, calcularPedido } from "../shared/order";
import {
  escapeHtml,
  montarComandaTelegramHtml,
  montarInlineKeyboardTelegram,
  enviarPedidoTelegram,
} from "../shared/telegram";

describe("notificação Telegram da cozinha", () => {
  const pedidoBase = calcularPedido(
    PedidoRequestSchema.parse({
      cliente: {
        nome: "João <Admin> & Cia",
        telefone: "+55 (89) 98104-9696",
        endereco: "Rua José Torres, 55",
        referencia: "Perto da praça",
      },
      itens: [
        {
          tipo: "hamburguer",
          produtoId: "om_insano",
          molhoId: "mostarda_mel",
          adicionais: ["bacon"],
          observacao: "sem <cebola> & pouco sal",
          quantidade: 1,
        },
        { tipo: "bebida", produtoId: "guarana_zero_lata_310", quantidade: 2 },
      ],
      pagamento: { forma: "dinheiro", precisaTroco: true, valorParaTroco: 100 },
      observacoesGerais: "Tocar campainha",
    }),
  );

  it("escapa caracteres HTML sem quebrar parse_mode HTML", () => {
    expect(escapeHtml("<a>&\"")).toBe("&lt;a&gt;&amp;\"");
    const html = montarComandaTelegramHtml(pedidoBase, "PED-20261212-AB12");
    expect(html).toContain("João &lt;Admin&gt; &amp; Cia");
    expect(html).toContain("sem &lt;cebola&gt; &amp; pouco sal");
    expect(html).toContain("Molho Mostarda e Mel");
    expect(html).toContain("Bacon");
    expect(html).toContain("Taxa de Entrega: R$ 4,00");
    expect(html).toContain("Troco para R$ 100,00");
  });

  it("monta os 3 botões de entrega, falta de item e WhatsApp sem duplicar DDI 55", () => {
    const markup = montarInlineKeyboardTelegram("João", "89981049696", "PED-20261212-AB12");
    expect(markup.inline_keyboard).toHaveLength(3);
    const [entrega, problema, zap] = markup.inline_keyboard.map((row) => row[0]);
    expect(entrega.text).toContain("Saiu para Entrega");
    expect(entrega.url).toMatch(/^https:\/\/wa\.me\/5589981049696\?text=/);
    expect(decodeURIComponent(entrega.url)).toContain("PED-20261212-AB12");
    expect(problema.text).toContain("Faltando item");
    expect(problema.url).toMatch(/^https:\/\/wa\.me\/5589981049696\?text=/);
    expect(decodeURIComponent(problema.url)).toContain("alinhar um item");
    expect(zap.url).toBe("https://wa.me/5589981049696");
  });

  it("retorna enviado: false quando botToken ou chatId não estão configurados", async () => {
    const res = await enviarPedidoTelegram({ pedido: pedidoBase, pedidoId: "PED-20261212-AB12" });
    expect(res.enviado).toBe(false);
  });

  it("captura erro HTTP da API do Telegram sem lançar exceção", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const res = await enviarPedidoTelegram({
      pedido: pedidoBase,
      pedidoId: "PED-20261212-AB12",
      botToken: "fake-token",
      chatId: "-123",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(res.enviado).toBe(false);
  });
});
