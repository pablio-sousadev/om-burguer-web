import { ESTABELECIMENTO, formatBrl } from "./catalog.js";
import { formatarFormaPagamentoResumo, normalizarTelefoneBr, type PedidoCalculado } from "./order.js";

export interface TelegramInlineButton {
  text: string;
  url: string;
}

export interface TelegramInlineKeyboardMarkup {
  inline_keyboard: TelegramInlineButton[][];
}

export function escapeHtml(text: string | null | undefined): string {
  if (text == null) return "";
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function buildWhatsAppDigits(localOrFullDigits: string): string {
  const normalized = normalizarTelefoneBr(localOrFullDigits);
  if (normalized) return `55${normalized}`;
  const digits = localOrFullDigits.replace(/\D/g, "");
  return digits.startsWith("55") ? digits : `55${digits}`;
}

export function montarComandaTelegramHtml(pedido: PedidoCalculado, pedidoId: string): string {
  const zapDigits = buildWhatsAppDigits(pedido.cliente.telefoneDigits);
  const zapLink = `https://wa.me/${zapDigits}`;

  const linhas: string[] = [
    `🍔 <b>NOVO PEDIDO — ${escapeHtml(ESTABELECIMENTO.nome.toUpperCase())}</b>`,
    "",
    `🆔 <b>Pedido:</b> <code>${escapeHtml(pedidoId)}</code>`,
    `👤 <b>Cliente:</b> ${escapeHtml(pedido.cliente.nome)}`,
    `📱 <b>WhatsApp:</b> <a href="${zapLink}">${escapeHtml(pedido.cliente.telefoneFormatado)}</a>`,
    `📍 <b>Endereço:</b> ${escapeHtml(pedido.cliente.endereco)}`,
  ];

  if (pedido.cliente.referencia) {
    linhas.push(`📌 <b>Referência:</b> ${escapeHtml(pedido.cliente.referencia)}`);
  }

  linhas.push("", "🛒 <b>Itens do Pedido:</b>");

  for (const item of pedido.itens) {
    if (item.tipo === "hamburguer") {
      linhas.push(`• <b>${item.quantidade}x ${escapeHtml(item.nome)}</b> — ${formatBrl(item.subtotalLinha)}`);
      linhas.push(`   <i>Molho:</i> ${escapeHtml(item.molhoNome)}`);
      if (item.adicionaisNomes.length > 0) {
        linhas.push(`   <i>Adicionais:</i> ${escapeHtml(item.adicionaisNomes.join(", "))}`);
      }
      if (item.observacao) {
        linhas.push(`   <i>Obs:</i> ${escapeHtml(item.observacao)}`);
      }
    } else {
      linhas.push(
        `• <b>${item.quantidade}x ${escapeHtml(item.nome)} ${escapeHtml(item.volume)}</b> — ${formatBrl(item.subtotalLinha)}`,
      );
    }
  }

  if (pedido.observacoesGerais) {
    linhas.push("", `📝 <b>Obs. Gerais:</b> ${escapeHtml(pedido.observacoesGerais)}`);
  }

  linhas.push(
    "",
    `💳 <b>Pagamento:</b> ${escapeHtml(formatarFormaPagamentoResumo(pedido))}`,
    `Subtotal: ${formatBrl(pedido.subtotal)}`,
    `Taxa de Entrega: ${formatBrl(pedido.taxaEntrega)}`,
    `💰 <b>Total: ${formatBrl(pedido.total)}</b>`,
  );

  return linhas.join("\n");
}

export function montarInlineKeyboardTelegram(
  clienteNome: string,
  telefoneLocalDigits: string,
  pedidoId: string,
): TelegramInlineKeyboardMarkup {
  const zapDigits = buildWhatsAppDigits(telefoneLocalDigits);
  const zapLink = `https://wa.me/${zapDigits}`;

  const msgEntrega = `Olá, ${clienteNome}! 🍔 Seu pedido (${pedidoId}) na ${ESTABELECIMENTO.nome} já ficou pronto e saiu para entrega! 🛵💨 Nosso entregador já está a caminho.`;
  const msgProblema = `Olá, ${clienteNome}! Aqui é da ${ESTABELECIMENTO.nome} sobre o seu pedido (${pedidoId}). Estamos preparando agora, mas precisamos alinhar um item com você:`;

  const linkEntrega = `${zapLink}?text=${encodeURIComponent(msgEntrega)}`;
  const linkProblema = `${zapLink}?text=${encodeURIComponent(msgProblema)}`;

  return {
    inline_keyboard: [
      [{ text: "🛵 Avisar: Saiu para Entrega", url: linkEntrega }],
      [{ text: "⚠️ Faltando item / Falar com cliente", url: linkProblema }],
      [{ text: "💬 Abrir WhatsApp", url: zapLink }],
    ],
  };
}

export async function enviarPedidoTelegram(params: {
  pedido: PedidoCalculado;
  pedidoId: string;
  botToken?: string;
  chatId?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ enviado: boolean; motivo?: string }> {
  const botToken = params.botToken?.trim();
  const chatId = params.chatId?.trim();

  if (!botToken || !chatId) {
    return { enviado: false, motivo: "TELEGRAM_NAO_CONFIGURADO" };
  }

  const text = montarComandaTelegramHtml(params.pedido, params.pedidoId);
  const reply_markup = montarInlineKeyboardTelegram(
    params.pedido.cliente.nome,
    params.pedido.cliente.telefoneDigits,
    params.pedidoId,
  );
  const fetchFn = params.fetchImpl ?? fetch;

  try {
    const response = await fetchFn(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup,
      }),
      signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(8000) : undefined,
    });

    if (!response.ok) {
      console.error(`Falha ao enviar comanda para Telegram (HTTP ${response.status})`);
      return { enviado: false, motivo: `TELEGRAM_HTTP_${response.status}` };
    }

    return { enviado: true };
  } catch (err) {
    const msg = err instanceof Error ? err.name : "ERRO_REDE";
    console.error(`Erro de rede ao notificar Telegram (${msg})`);
    return { enviado: false, motivo: "TELEGRAM_ERRO_REDE" };
  }
}
