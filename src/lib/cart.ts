import {
  getAdicionalById,
  getBebidaById,
  getHamburguerById,
  getMolhoById,
} from "../../shared/catalog";
import type { PedidoRequest } from "../../shared/order";

export type CartItem =
  | {
      cartKey: string;
      tipo: "hamburguer";
      produtoId: string;
      molhoId: string;
      adicionais: string[];
      observacao: string;
      quantidade: number;
      precoUnitario: number;
    }
  | {
      cartKey: string;
      tipo: "bebida";
      produtoId: string;
      quantidade: number;
      precoUnitario: number;
    };

export type NewCartItemInput =
  | {
      tipo: "hamburguer";
      produtoId: string;
      molhoId: string;
      adicionais: string[];
      observacao?: string;
      quantidade: number;
    }
  | {
      tipo: "bebida";
      produtoId: string;
      quantidade: number;
    };

export interface ClienteSalvo {
  nome: string;
  telefone: string;
  endereco: string;
  referencia: string;
}

export interface PedidoApiResponse {
  pedidoId: string;
  subtotal: number;
  taxaEntrega: number;
  total: number;
  troco: number | null;
  formaPagamento: "pix" | "cartao" | "dinheiro";
  pixChave: string;
  tempoEstimado: string;
  telegramEnviado: boolean;
}

export class PedidoApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly isNetworkOrServerError: boolean;

  constructor(message: string, status: number, code: string, isNetworkOrServerError: boolean) {
    super(message);
    this.name = "PedidoApiError";
    this.status = status;
    this.code = code;
    this.isNetworkOrServerError = isNetworkOrServerError;
  }
}

const CLIENTE_STORAGE_KEY = "om_burguer_cliente_v1";

function roundMoney(v: number): number {
  return Math.round(v * 100) / 100;
}

export function criarCartKey(item: NewCartItemInput): string {
  if (item.tipo === "bebida") {
    return `bebida::${item.produtoId}`;
  }
  const adicionaisSorted = Array.from(new Set(item.adicionais)).sort().join(",");
  const obs = (item.observacao ?? "").trim().toLowerCase();
  return `hamburguer::${item.produtoId}::${item.molhoId}::${adicionaisSorted}::${obs}`;
}

export function calcularPrecoUnitarioItem(item: NewCartItemInput): number {
  if (item.tipo === "bebida") {
    const bebida = getBebidaById(item.produtoId);
    if (!bebida) throw new Error(`Bebida desconhecida: ${item.produtoId}`);
    return bebida.preco;
  }
  const burger = getHamburguerById(item.produtoId);
  if (!burger) throw new Error(`Hambúrguer desconhecido: ${item.produtoId}`);
  if (!getMolhoById(item.molhoId)) throw new Error(`Molho desconhecido: ${item.molhoId}`);

  const uniqueAdds = Array.from(new Set(item.adicionais));
  let extras = 0;
  for (const id of uniqueAdds) {
    const add = getAdicionalById(id);
    if (!add) throw new Error(`Adicional desconhecido: ${id}`);
    extras = roundMoney(extras + add.preco);
  }
  return roundMoney(burger.preco + extras);
}

export function adicionarAoCarrinho(itens: CartItem[], novo: NewCartItemInput): CartItem[] {
  const quantidade = Math.max(1, Math.floor(novo.quantidade));
  const cartKey = criarCartKey(novo);
  const precoUnitario = calcularPrecoUnitarioItem(novo);
  const existingIdx = itens.findIndex((i) => i.cartKey === cartKey);

  if (existingIdx >= 0) {
    return itens.map((item, idx) =>
      idx === existingIdx ? { ...item, quantidade: item.quantidade + quantidade } : item,
    );
  }

  if (novo.tipo === "bebida") {
    return [
      ...itens,
      {
        cartKey,
        tipo: "bebida",
        produtoId: novo.produtoId,
        quantidade,
        precoUnitario,
      },
    ];
  }

  return [
    ...itens,
    {
      cartKey,
      tipo: "hamburguer",
      produtoId: novo.produtoId,
      molhoId: novo.molhoId,
      adicionais: Array.from(new Set(novo.adicionais)).sort(),
      observacao: (novo.observacao ?? "").trim(),
      quantidade,
      precoUnitario,
    },
  ];
}

export function atualizarQuantidadeCarrinho(
  itens: CartItem[],
  cartKey: string,
  delta: number,
): CartItem[] {
  return itens
    .map((item) =>
      item.cartKey === cartKey ? { ...item, quantidade: item.quantidade + delta } : item,
    )
    .filter((item) => item.quantidade > 0);
}

export function removerDoCarrinho(itens: CartItem[], cartKey: string): CartItem[] {
  return itens.filter((item) => item.cartKey !== cartKey);
}

export function calcularSubtotalCarrinho(itens: CartItem[]): number {
  return roundMoney(
    itens.reduce((acc, item) => acc + roundMoney(item.precoUnitario * item.quantidade), 0),
  );
}

export function contarItensCarrinho(itens: CartItem[]): number {
  return itens.reduce((acc, item) => acc + item.quantidade, 0);
}

export function converterCarrinhoParaPayload(itens: CartItem[]): PedidoRequest["itens"] {
  return itens.map((item) => {
    if (item.tipo === "bebida") {
      return {
        tipo: "bebida" as const,
        produtoId: item.produtoId,
        quantidade: item.quantidade,
      };
    }
    return {
      tipo: "hamburguer" as const,
      produtoId: item.produtoId,
      molhoId: item.molhoId,
      adicionais: item.adicionais,
      ...(item.observacao ? { observacao: item.observacao } : {}),
      quantidade: item.quantidade,
    };
  });
}

const EMPTY_CLIENTE: ClienteSalvo = {
  nome: "",
  telefone: "",
  endereco: "",
  referencia: "",
};

export function carregarClienteSalvo(storage?: Storage): ClienteSalvo {
  try {
    const store = storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
    if (!store) return { ...EMPTY_CLIENTE };
    const raw = store.getItem(CLIENTE_STORAGE_KEY);
    if (!raw) return { ...EMPTY_CLIENTE };
    const parsed = JSON.parse(raw) as Partial<ClienteSalvo>;
    return {
      nome: typeof parsed.nome === "string" ? parsed.nome : "",
      telefone: typeof parsed.telefone === "string" ? parsed.telefone : "",
      endereco: typeof parsed.endereco === "string" ? parsed.endereco : "",
      referencia: typeof parsed.referencia === "string" ? parsed.referencia : "",
    };
  } catch {
    return { ...EMPTY_CLIENTE };
  }
}

export function salvarCliente(dados: ClienteSalvo, storage?: Storage): void {
  try {
    const store = storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(CLIENTE_STORAGE_KEY, JSON.stringify(dados));
  } catch {
    // Ignorar falha de armazenamento em modo privado / quota excedida
  }
}

export function aplicarMascaraTelefoneBr(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  const hasPlus55 = raw.trim().startsWith("+55");
  if ((hasPlus55 && digits.startsWith("55")) || (digits.startsWith("55") && digits.length >= 12)) {
    digits = digits.slice(2);
  }
  const d = digits.slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export type CheckoutFieldKey = "nome" | "telefone" | "endereco" | "valorParaTroco";

const CHECKOUT_FIELD_ORDER: readonly CheckoutFieldKey[] = [
  "nome",
  "telefone",
  "endereco",
  "valorParaTroco",
];

export function encontrarPrimeiroCampoInvalido(
  errors: Record<string, string | undefined>,
): CheckoutFieldKey | null {
  for (const field of CHECKOUT_FIELD_ORDER) {
    if (errors[field]) return field;
  }
  return null;
}

export async function enviarPedidoApi(
  payload: PedidoRequest,
  fetchImpl: typeof fetch = fetch,
): Promise<PedidoApiResponse> {
  let response: Response;
  try {
    response = await fetchImpl("/api/pedido", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new PedidoApiError(
      "Sem conexão com o servidor. Você pode tentar novamente ou enviar o pedido direto no WhatsApp da loja.",
      0,
      "ERRO_REDE",
      true,
    );
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    // corpo não-JSON
  }

  if (!response.ok) {
    const code = typeof data.erro === "string" ? data.erro : `HTTP_${response.status}`;
    const mensagem =
      typeof data.mensagem === "string"
        ? data.mensagem
        : response.status >= 500
          ? "Servidor temporariamente indisponível. Tente novamente ou envie pelo WhatsApp."
          : "Verifique os dados informados e tente novamente.";
    throw new PedidoApiError(mensagem, response.status, code, response.status >= 500);
  }

  return data as unknown as PedidoApiResponse;
}
