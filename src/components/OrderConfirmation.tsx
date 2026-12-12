import { useRef, useState } from "react";
import { ESTABELECIMENTO, formatBrl } from "../../shared/catalog";
import {
  formatarFormaPagamentoResumo,
  montarMensagemWhatsAppCliente,
} from "../../shared/order";
import type { PedidoConfirmadoState } from "./CheckoutDrawer";

interface OrderConfirmationProps {
  confirmed: PedidoConfirmadoState;
  onNewOrder: () => void;
}

function copiarViaTextareaFallback(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function OrderConfirmation({ confirmed, onNewOrder }: OrderConfirmationProps) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const pixKeyRef = useRef<HTMLElement | null>(null);
  const { api, calculado } = confirmed;

  const textoComprovante = `Olá, ${ESTABELECIMENTO.nome}! Segue o comprovante PIX: Pedido ${api.pedidoId} (${formatBrl(api.total)}).`;
  const linkComprovante = `https://wa.me/${ESTABELECIMENTO.whatsappDigits}?text=${encodeURIComponent(textoComprovante)}`;

  const textoFallback = montarMensagemWhatsAppCliente(calculado, api.pedidoId);
  const linkFallback = `https://wa.me/${ESTABELECIMENTO.whatsappDigits}?text=${encodeURIComponent(textoFallback)}`;

  async function copiarChavePix() {
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(api.pixChave);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      copied = copiarViaTextareaFallback(api.pixChave);
    }

    if (copied) {
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 2600);
    } else {
      setCopyState("manual");
      if (pixKeyRef.current && window.getSelection) {
        const range = document.createRange();
        range.selectNodeContents(pixKeyRef.current);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }
  }

  return (
    <main className="confirmation-page container">
      <section className="confirmation-card" aria-labelledby="confirm-heading">
        <div className="confirm-header">
          <div className="confirm-badge" aria-hidden="true">
            <svg
              className="confirm-check-svg"
              viewBox="0 0 28 28"
              width="28"
              height="28"
              fill="none"
            >
              <path
                className="confirm-check-path"
                d="M6.5 14.5L11.5 19.5L21.5 9"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="confirm-kicker">PEDIDO RECEBIDO</span>
          <h1 id="confirm-heading" className="confirm-title">
            Valeu, {calculado.cliente.nome}!
          </h1>
          <p className="confirm-subtitle">
            Código do pedido: <strong className="confirm-code">{api.pedidoId}</strong>
          </p>
          <p className="confirm-eta">⏱️ Tempo estimado de entrega: {api.tempoEstimado}</p>
        </div>

        {!api.telegramEnviado && (
          <div className="confirm-fallback-strip" role="status">
            <p>
              <strong>Modo prévia (Telegram da cozinha ainda não conectado):</strong> envie a
              comanda pronta abaixo direto para o WhatsApp da loja.
            </p>
            <a
              className="btn-whatsapp"
              href={linkFallback}
              target="_blank"
              rel="noopener noreferrer"
            >
              📲 Enviar Pedido no WhatsApp da Loja
            </a>
          </div>
        )}

        {api.formaPagamento === "pix" && (
          <div className="pix-box">
            <div className="pix-header">
              <span className="pix-title">Pagamento via PIX</span>
              <strong className="pix-amount">{formatBrl(api.total)}</strong>
            </div>
            <p className="pix-desc">Copie a chave abaixo e envie o comprovante no WhatsApp da loja:</p>
            <div className="pix-key-row">
              <code ref={pixKeyRef} className="pix-key">
                {api.pixChave}
              </code>
              <button type="button" className="btn-secondary pix-copy-btn" onClick={copiarChavePix}>
                {copyState === "copied" ? "Copiado ✓" : "Copiar chave"}
              </button>
            </div>
            {copyState === "manual" && (
              <p className="pix-copy-hint" role="status">
                Toque e segure na chave selecionada acima para copiar manualmente.
              </p>
            )}
            <a
              className="btn-whatsapp pix-proof-btn"
              href={linkComprovante}
              target="_blank"
              rel="noopener noreferrer"
            >
              📎 Enviar Comprovante no WhatsApp
            </a>
          </div>
        )}

        <div className="confirm-summary">
          <h2>Resumo do pedido</h2>
          <ul className="confirm-items">
            {calculado.itens.map((item, idx) => (
              <li key={`${item.produtoId}-${idx}`} className="confirm-item">
                <div>
                  <strong>
                    {item.quantidade}x {item.nome}
                    {item.tipo === "bebida" ? ` ${item.volume}` : ""}
                  </strong>
                  {item.tipo === "hamburguer" && (
                    <span className="confirm-item-meta">
                      Molho: {item.molhoNome}
                      {item.adicionaisNomes.length > 0 ? ` · + ${item.adicionaisNomes.join(", ")}` : ""}
                      {item.observacao ? ` · Obs: ${item.observacao}` : ""}
                    </span>
                  )}
                </div>
                <span>{formatBrl(item.subtotalLinha)}</span>
              </li>
            ))}
          </ul>

          <div className="confirm-meta-grid">
            <div>
              <span className="meta-label">Entrega</span>
              <span>
                {calculado.cliente.endereco}
                {calculado.cliente.referencia ? ` (${calculado.cliente.referencia})` : ""}
              </span>
            </div>
            <div>
              <span className="meta-label">Pagamento</span>
              <span>{formatarFormaPagamentoResumo(calculado)}</span>
            </div>
          </div>

          <div className="totals-section">
            <div className="totals-row">
              <span>Subtotal</span>
              <span>{formatBrl(api.subtotal)}</span>
            </div>
            <div className="totals-row">
              <span>Taxa de entrega</span>
              <span>{formatBrl(api.taxaEntrega)}</span>
            </div>
            <div className="totals-row totals-final">
              <strong>Total</strong>
              <strong>{formatBrl(api.total)}</strong>
            </div>
          </div>
        </div>

        <button type="button" className="btn-secondary confirm-new-btn" onClick={onNewOrder}>
          Fazer outro pedido
        </button>
      </section>
    </main>
  );
}
