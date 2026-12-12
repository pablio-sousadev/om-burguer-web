import { describe, expect, it } from "vitest";
import {
  adicionarAoCarrinho,
  aplicarMascaraTelefoneBr,
  atualizarQuantidadeCarrinho,
  calcularSubtotalCarrinho,
  carregarClienteSalvo,
  converterCarrinhoParaPayload,
  encontrarPrimeiroCampoInvalido,
  salvarCliente,
} from "../src/lib/cart";

describe("lógica pura do carrinho", () => {
  it("agrupa hambúrguer idêntico mesmo com adicionais em ordem diferente", () => {
    let cart = adicionarAoCarrinho([], {
      tipo: "hamburguer",
      produtoId: "x_bacon",
      molhoId: "barbecue",
      adicionais: ["ovo", "bacon"],
      observacao: "sem tomate",
      quantidade: 1,
    });
    cart = adicionarAoCarrinho(cart, {
      tipo: "hamburguer",
      produtoId: "x_bacon",
      molhoId: "barbecue",
      adicionais: ["bacon", "ovo"],
      observacao: "sem tomate",
      quantidade: 2,
    });
    expect(cart).toHaveLength(1);
    expect(cart[0].quantidade).toBe(3);
    // (20 + 5 + 2) * 3 = 81
    expect(calcularSubtotalCarrinho(cart)).toBe(81);
  });

  it("mantém separados hambúrgueres com molhos ou observações diferentes", () => {
    let cart = adicionarAoCarrinho([], {
      tipo: "hamburguer",
      produtoId: "om_classico",
      molhoId: "verde",
      adicionais: [],
      observacao: "",
      quantidade: 1,
    });
    cart = adicionarAoCarrinho(cart, {
      tipo: "hamburguer",
      produtoId: "om_classico",
      molhoId: "cheddar",
      adicionais: [],
      observacao: "",
      quantidade: 1,
    });
    expect(cart).toHaveLength(2);
  });

  it("remove item quando quantidade chega a zero e converte para payload da API", () => {
    const cart = adicionarAoCarrinho([], { tipo: "bebida", produtoId: "coca_lata_310", quantidade: 2 });
    const payload = converterCarrinhoParaPayload(cart);
    expect(payload).toEqual([{ tipo: "bebida", produtoId: "coca_lata_310", quantidade: 2 }]);
    expect(atualizarQuantidadeCarrinho(cart, cart[0].cartKey, -2)).toEqual([]);
  });

  it("salva e carrega dados do cliente com fallback seguro se localStorage falhar", () => {
    const map = new Map<string, string>();
    const okStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    } as unknown as Storage;

    salvarCliente(
      { nome: "Maria", telefone: "(89) 98104-9696", endereco: "Rua B, 40", referencia: "Casa azul" },
      okStorage,
    );
    expect(carregarClienteSalvo(okStorage)).toEqual({
      nome: "Maria",
      telefone: "(89) 98104-9696",
      endereco: "Rua B, 40",
      referencia: "Casa azul",
    });

    const brokenStorage = {
      getItem() {
        throw new Error("quota");
      },
      setItem() {
        throw new Error("quota");
      },
    } as unknown as Storage;
    expect(carregarClienteSalvo(brokenStorage)).toEqual({
      nome: "",
      telefone: "",
      endereco: "",
      referencia: "",
    });
    expect(() =>
      salvarCliente({ nome: "A", telefone: "", endereco: "", referencia: "" }, brokenStorage),
    ).not.toThrow();
  });

  it("remove DDI +55/55 ao colar ou autocompletar telefone sem corromper DDD 55", () => {
    expect(aplicarMascaraTelefoneBr("+55 (89) 98104-9696")).toBe("(89) 98104-9696");
    expect(aplicarMascaraTelefoneBr("5589981049696")).toBe("(89) 98104-9696");
    expect(aplicarMascaraTelefoneBr("558981049696")).toBe("(89) 8104-9696");
    expect(aplicarMascaraTelefoneBr("55981049696")).toBe("(55) 98104-9696");
  });

  it("identifica o primeiro campo inválido na ordem visual do checkout", () => {
    expect(encontrarPrimeiroCampoInvalido({ endereco: "erro", telefone: "erro" })).toBe("telefone");
    expect(encontrarPrimeiroCampoInvalido({ valorParaTroco: "erro" })).toBe("valorParaTroco");
    expect(encontrarPrimeiroCampoInvalido({})).toBeNull();
  });
});
