import { z } from "zod";
import {
  ESTABELECIMENTO,
  formatBrl,
  getAdicionalById,
  getBebidaById,
  getHamburguerById,
  getMolhoById,
} from "./catalog.js";

export type PedidoErrorCode = "ITEM_INVALIDO" | "TROCO_INVALIDO";

export class PedidoDomainError extends Error {
  readonly code: PedidoErrorCode;
  readonly campo: string;

  constructor(code: PedidoErrorCode, campo: string, message: string) {
    super(`${code}: ${message}`);
    this.name = "PedidoDomainError";
    this.code = code;
    this.campo = campo;
  }
}

export function normalizarTelefoneBr(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }
  if (digits.length === 10 || digits.length === 11) {
    return digits;
  }
  return null;
}

export function formatarTelefoneBr(digits: string): string {
  const clean = normalizarTelefoneBr(digits) ?? digits.replace(/\D/g, "");
  if (clean.length === 11) {
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
  }
  if (clean.length === 10) {
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 6)}-${clean.slice(6)}`;
  }
  return digits;
}

export const ClienteSchema = z.object({
  nome: z.string().trim().min(2, "Informe seu nome").max(80, "Nome muito longo"),
  telefone: z
    .string()
    .trim()
    .refine((val) => normalizarTelefoneBr(val) !== null, "Informe um WhatsApp válido com DDD"),
  endereco: z.string().trim().min(5, "Informe o endereço completo").max(200, "Endereço muito longo"),
  referencia: z.string().trim().max(120, "Referência muito longa").optional(),
});

export const ItemHamburguerSchema = z.object({
  tipo: z.literal("hamburguer"),
  produtoId: z.string().trim().min(1),
  molhoId: z.string().trim().min(1, "Escolha 1 molho"),
  adicionais: z.array(z.string().trim().min(1)).optional().default([]),
  observacao: z.string().trim().max(160, "Observação do lanche muito longa").optional(),
  quantidade: z.number().int().min(1).max(20),
});

export const ItemBebidaSchema = z.object({
  tipo: z.literal("bebida"),
  produtoId: z.string().trim().min(1),
  quantidade: z.number().int().min(1).max(30),
});

export const ItemPedidoSchema = z.discriminatedUnion("tipo", [
  ItemHamburguerSchema,
  ItemBebidaSchema,
]);

export const PagamentoSchema = z.object({
  forma: z.enum(["pix", "cartao", "dinheiro"]),
  precisaTroco: z.boolean().optional().default(false),
  valorParaTroco: z.number().finite().positive().optional(),
});

export const PedidoRequestSchema = z.object({
  cliente: ClienteSchema,
  itens: z.array(ItemPedidoSchema).min(1, "Adicione ao menos 1 item ao pedido"),
  pagamento: PagamentoSchema,
  observacoesGerais: z.string().trim().max(300, "Observação geral muito longa").optional(),
});

export type PedidoRequest = z.infer<typeof PedidoRequestSchema>;

export type ItemCalculado =
  | {
      tipo: "hamburguer";
      produtoId: string;
      nome: string;
      quantidade: number;
      precoUnitario: number;
      subtotalLinha: number;
      molhoNome: string;
      adicionaisNomes: string[];
      observacao?: string;
    }
  | {
      tipo: "bebida";
      produtoId: string;
      nome: string;
      volume: string;
      quantidade: number;
      precoUnitario: number;
      subtotalLinha: number;
    };

export interface PedidoCalculado {
  cliente: {
    nome: string;
    telefoneDigits: string;
    telefoneFormatado: string;
    endereco: string;
    referencia?: string;
  };
  itens: ItemCalculado[];
  pagamento: {
    forma: "pix" | "cartao" | "dinheiro";
    precisaTroco: boolean;
    valorParaTroco: number | null;
  };
  observacoesGerais?: string;
  subtotal: number;
  taxaEntrega: number;
  total: number;
  troco: number | null;
}

function roundMoney(v: number): number {
  return Math.round(v * 100) / 100;
}

export function calcularPedido(req: PedidoRequest): PedidoCalculado {
  const telefoneDigits = normalizarTelefoneBr(req.cliente.telefone);
  if (!telefoneDigits) {
    throw new PedidoDomainError("ITEM_INVALIDO", "cliente.telefone", "Telefone inválido");
  }

  let subtotal = 0;
  const itensCalculados: ItemCalculado[] = [];

  for (const item of req.itens) {
    if (item.tipo === "hamburguer") {
      const produto = getHamburguerById(item.produtoId);
      if (!produto) {
        throw new PedidoDomainError("ITEM_INVALIDO", "itens", `Hambúrguer inválido: ${item.produtoId}`);
      }
      const molho = getMolhoById(item.molhoId);
      if (!molho) {
        throw new PedidoDomainError("ITEM_INVALIDO", "itens", `Molho inválido: ${item.molhoId}`);
      }

      const adicionaisUnicos = Array.from(new Set(item.adicionais ?? []));
      let somaAdicionais = 0;
      const adicionaisNomes: string[] = [];

      for (const addId of adicionaisUnicos) {
        const adicional = getAdicionalById(addId);
        if (!adicional) {
          throw new PedidoDomainError("ITEM_INVALIDO", "itens", `Adicional inválido: ${addId}`);
        }
        somaAdicionais = roundMoney(somaAdicionais + adicional.preco);
        adicionaisNomes.push(adicional.nome);
      }

      const precoUnitario = roundMoney(produto.preco + somaAdicionais);
      const subtotalLinha = roundMoney(precoUnitario * item.quantidade);
      subtotal = roundMoney(subtotal + subtotalLinha);

      itensCalculados.push({
        tipo: "hamburguer",
        produtoId: produto.id,
        nome: produto.nome,
        quantidade: item.quantidade,
        precoUnitario,
        subtotalLinha,
        molhoNome: molho.nome,
        adicionaisNomes,
        observacao: item.observacao?.trim() || undefined,
      });
    } else {
      const bebida = getBebidaById(item.produtoId);
      if (!bebida) {
        throw new PedidoDomainError("ITEM_INVALIDO", "itens", `Bebida inválida: ${item.produtoId}`);
      }
      const subtotalLinha = roundMoney(bebida.preco * item.quantidade);
      subtotal = roundMoney(subtotal + subtotalLinha);

      itensCalculados.push({
        tipo: "bebida",
        produtoId: bebida.id,
        nome: bebida.nome,
        volume: bebida.volume,
        quantidade: item.quantidade,
        precoUnitario: bebida.preco,
        subtotalLinha,
      });
    }
  }

  const taxaEntrega = ESTABELECIMENTO.taxaEntrega;
  const total = roundMoney(subtotal + taxaEntrega);

  const isDinheiro = req.pagamento.forma === "dinheiro";
  const precisaTroco = isDinheiro && Boolean(req.pagamento.precisaTroco);
  let valorParaTroco: number | null = null;
  let troco: number | null = null;

  if (precisaTroco) {
    const informado = req.pagamento.valorParaTroco;
    if (informado === undefined || !Number.isFinite(informado) || informado <= total) {
      throw new PedidoDomainError(
        "TROCO_INVALIDO",
        "pagamento.valorParaTroco",
        `O valor para troco deve ser maior que o total do pedido (${formatBrl(total)}).`,
      );
    }
    valorParaTroco = roundMoney(informado);
    troco = roundMoney(valorParaTroco - total);
  }

  return {
    cliente: {
      nome: req.cliente.nome.trim(),
      telefoneDigits,
      telefoneFormatado: formatarTelefoneBr(telefoneDigits),
      endereco: req.cliente.endereco.trim(),
      referencia: req.cliente.referencia?.trim() || undefined,
    },
    itens: itensCalculados,
    pagamento: {
      forma: req.pagamento.forma,
      precisaTroco,
      valorParaTroco,
    },
    observacoesGerais: req.observacoesGerais?.trim() || undefined,
    subtotal,
    taxaEntrega,
    total,
    troco,
  };
}

export function gerarPedidoId(agora: Date = new Date()): string {
  const dataSp = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
  const dataCompacta = dataSp.replace(/-/g, "");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let sufixo = "";
  for (let i = 0; i < 4; i++) {
    sufixo += chars[Math.floor(Math.random() * chars.length)];
  }
  return `PED-${dataCompacta}-${sufixo}`;
}

export function formatarFormaPagamentoResumo(pedido: PedidoCalculado): string {
  if (pedido.pagamento.forma === "pix") return "PIX";
  if (pedido.pagamento.forma === "cartao") return "Cartão na entrega";
  if (pedido.pagamento.precisaTroco && pedido.pagamento.valorParaTroco !== null && pedido.troco !== null) {
    return `Dinheiro — Troco para ${formatBrl(pedido.pagamento.valorParaTroco)} (levar ${formatBrl(pedido.troco)})`;
  }
  return "Dinheiro — Não precisa de troco";
}

export function montarMensagemWhatsAppCliente(pedido: PedidoCalculado, pedidoId?: string): string {
  const linhas: string[] = [
    `🍔 *NOVO PEDIDO — ${ESTABELECIMENTO.nome.toUpperCase()}*`,
    ...(pedidoId ? [`🆔 *Pedido:* ${pedidoId}`] : []),
    `👤 *Cliente:* ${pedido.cliente.nome}`,
    `📱 *WhatsApp:* ${pedido.cliente.telefoneFormatado}`,
    `📍 *Endereço:* ${pedido.cliente.endereco}`,
    ...(pedido.cliente.referencia ? [`📌 *Referência:* ${pedido.cliente.referencia}`] : []),
    "",
    "🛒 *Itens:*",
  ];

  for (const item of pedido.itens) {
    if (item.tipo === "hamburguer") {
      linhas.push(`• ${item.quantidade}x ${item.nome} — ${formatBrl(item.subtotalLinha)}`);
      linhas.push(`   Molho: ${item.molhoNome}`);
      if (item.adicionaisNomes.length > 0) {
        linhas.push(`   Adicionais: ${item.adicionaisNomes.join(", ")}`);
      }
      if (item.observacao) {
        linhas.push(`   Obs: ${item.observacao}`);
      }
    } else {
      linhas.push(`• ${item.quantidade}x ${item.nome} ${item.volume} — ${formatBrl(item.subtotalLinha)}`);
    }
  }

  if (pedido.observacoesGerais) {
    linhas.push("", `📝 *Obs. gerais:* ${pedido.observacoesGerais}`);
  }

  linhas.push(
    "",
    `💳 *Pagamento:* ${formatarFormaPagamentoResumo(pedido)}`,
    `Subtotal: ${formatBrl(pedido.subtotal)}`,
    `Taxa de Entrega: ${formatBrl(pedido.taxaEntrega)}`,
    `💰 *Total:* ${formatBrl(pedido.total)}`,
  );

  return linhas.join("\n");
}
