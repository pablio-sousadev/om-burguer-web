import { describe, expect, it } from "vitest";
import { ESTABELECIMENTO, HAMBURGUERES, MOLHOS, ADICIONAIS, BEBIDAS } from "../shared/catalog";
import {
  PedidoRequestSchema,
  calcularPedido,
  gerarPedidoId,
  normalizarTelefoneBr,
  montarMensagemWhatsAppCliente,
} from "../shared/order";

describe("catálogo e domínio de pedidos", () => {
  it("expõe os 7 hambúrgueres, 4 molhos, 8 adicionais, 4 bebidas e entrega fixa R$ 4,00", () => {
    expect(ESTABELECIMENTO.taxaEntrega).toBe(4);
    expect(ESTABELECIMENTO.whatsappDigits).toBe("5589981049696");
    expect(HAMBURGUERES).toHaveLength(7);
    expect(MOLHOS).toHaveLength(4);
    expect(ADICIONAIS).toHaveLength(8);
    expect(BEBIDAS).toHaveLength(4);
  });

  it("normaliza telefone com máscara ou prefixo +55 sem duplicar DDI", () => {
    expect(normalizarTelefoneBr("(89) 98104-9696")).toBe("89981049696");
    expect(normalizarTelefoneBr("+55 (89) 98104-9696")).toBe("89981049696");
    expect(normalizarTelefoneBr("12345")).toBeNull();
  });

  it("calcula subtotal, adicionais deduplicados, entrega R$ 4,00 e troco", () => {
    const parsed = PedidoRequestSchema.parse({
      cliente: { nome: "Ana", telefone: "(89) 98104-9696", endereco: "Rua Centro, 12" },
      itens: [
        {
          tipo: "hamburguer",
          produtoId: "x_bacon",
          molhoId: "barbecue",
          adicionais: ["bacon", "bacon", "ovo"],
          observacao: "sem tomate",
          quantidade: 2,
        },
        { tipo: "bebida", produtoId: "coca_lata_310", quantidade: 1 },
      ],
      pagamento: { forma: "dinheiro", precisaTroco: true, valorParaTroco: 100 },
    });
    const calc = calcularPedido(parsed);
    // x_bacon (20) + bacon (5) + ovo (2) = 27 * 2 = 54; coca = 6 -> subtotal 60; entrega 4 -> total 64; troco 36
    expect(calc.subtotal).toBe(60);
    expect(calc.taxaEntrega).toBe(4);
    expect(calc.total).toBe(64);
    expect(calc.troco).toBe(36);
  });

  it("rejeita troco menor ou igual ao total com TROCO_INVALIDO", () => {
    const parsed = PedidoRequestSchema.parse({
      cliente: { nome: "Ana", telefone: "89981049696", endereco: "Rua Centro, 12" },
      itens: [{ tipo: "hamburguer", produtoId: "om_classico", molhoId: "verde", quantidade: 1 }],
      pagamento: { forma: "dinheiro", precisaTroco: true, valorParaTroco: 22 },
    });
    expect(() => calcularPedido(parsed)).toThrowError(/TROCO_INVALIDO/);
  });

  it("rejeita IDs desconhecidos de produto, molho ou adicional", () => {
    const parsed = PedidoRequestSchema.parse({
      cliente: { nome: "Ana", telefone: "89981049696", endereco: "Rua Centro, 12" },
      itens: [{ tipo: "hamburguer", produtoId: "inexistente", molhoId: "verde", quantidade: 1 }],
      pagamento: { forma: "pix" },
    });
    expect(() => calcularPedido(parsed)).toThrowError(/ITEM_INVALIDO/);

    const badMolho = PedidoRequestSchema.parse({
      cliente: { nome: "Ana", telefone: "89981049696", endereco: "Rua Centro, 12" },
      itens: [{ tipo: "hamburguer", produtoId: "om_classico", molhoId: "maionese_fake", quantidade: 1 }],
      pagamento: { forma: "pix" },
    });
    expect(() => calcularPedido(badMolho)).toThrowError(/ITEM_INVALIDO/);

    const badAdicional = PedidoRequestSchema.parse({
      cliente: { nome: "Ana", telefone: "89981049696", endereco: "Rua Centro, 12" },
      itens: [
        {
          tipo: "hamburguer",
          produtoId: "om_classico",
          molhoId: "verde",
          adicionais: ["trufa_inexistente"],
          quantidade: 1,
        },
      ],
      pagamento: { forma: "pix" },
    });
    expect(() => calcularPedido(badAdicional)).toThrowError(/ITEM_INVALIDO/);
  });

  it("gera pedidoId usando data de America/Sao_Paulo", () => {
    // 2026-12-13T01:30:00Z = 2026-12-12 22:30 BRT
    const id = gerarPedidoId(new Date("2026-12-13T01:30:00Z"));
    expect(id).toMatch(/^PED-20261212-[A-Z0-9]{4}$/);
  });

  it("retorna troco null para dinheiro sem troco e monta mensagem WhatsApp legível", () => {
    const parsed = PedidoRequestSchema.parse({
      cliente: { nome: "Ana", telefone: "89981049696", endereco: "Rua Centro, 12" },
      itens: [{ tipo: "hamburguer", produtoId: "om_classico", molhoId: "cheddar", quantidade: 1 }],
      pagamento: { forma: "dinheiro", precisaTroco: false, valorParaTroco: 50 },
    });
    const calc = calcularPedido(parsed);
    expect(calc.troco).toBeNull();
    const texto = montarMensagemWhatsAppCliente(calc, "PED-20261212-ABCD");
    expect(texto).toContain("OM-Clássico");
    expect(texto).toContain("Molho Cheddar");
    expect(texto).toContain("R$ 22,00");
  });
});
