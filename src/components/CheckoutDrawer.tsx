import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ESTABELECIMENTO,
  formatBrl,
  getAdicionalById,
  getBebidaById,
  getHamburguerById,
  getMolhoById,
} from "../../shared/catalog";
import {
  PedidoRequestSchema,
  calcularPedido,
  montarMensagemWhatsAppCliente,
  normalizarTelefoneBr,
  type PedidoCalculado,
  type PedidoRequest,
} from "../../shared/order";
import {
  PedidoApiError,
  aplicarMascaraTelefoneBr,
  calcularSubtotalCarrinho,
  carregarClienteSalvo,
  converterCarrinhoParaPayload,
  encontrarPrimeiroCampoInvalido,
  enviarPedidoApi,
  salvarCliente,
  type CartItem,
  type CheckoutFieldKey,
  type PedidoApiResponse,
} from "../lib/cart";
import { closeTopLayerDialog } from "../lib/motion";

export interface PedidoConfirmadoState {
  api: PedidoApiResponse;
  calculado: PedidoCalculado;
}

interface CheckoutDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemove: (cartKey: string) => void;
  onSuccess: (confirmed: PedidoConfirmadoState) => void;
}

function parseBrlInput(raw: string): number {
  const normalized = raw.replace(/[^\d.,]/g, "").replace(",", ".");
  const value = Number(normalized);
  return Number.isFinite(value) ? value : NaN;
}

export function CheckoutDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemove,
  onSuccess,
}: CheckoutDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);
  const nomeInputRef = useRef<HTMLInputElement | null>(null);
  const telInputRef = useRef<HTMLInputElement | null>(null);
  const endInputRef = useRef<HTMLInputElement | null>(null);
  const trocoInputRef = useRef<HTMLInputElement | null>(null);
  const alertRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const nomeId = useId();
  const telId = useId();
  const endId = useId();
  const refId = useId();
  const trocoId = useId();
  const obsGeralId = useId();

  const saved = useMemo(() => carregarClienteSalvo(), []);
  const [nome, setNome] = useState(saved.nome);
  const [telefone, setTelefone] = useState(saved.telefone);
  const [endereco, setEndereco] = useState(saved.endereco);
  const [referencia, setReferencia] = useState(saved.referencia);
  const [formaPagamento, setFormaPagamento] = useState<"pix" | "cartao" | "dinheiro">("pix");
  const [precisaTroco, setPrecisaTroco] = useState(false);
  const [valorParaTroco, setValorParaTroco] = useState("");
  const [observacoesGerais, setObservacoesGerais] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [networkError, setNetworkError] = useState<{
    message: string;
    whatsappUrl: string | null;
  } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setNetworkError(null);
      setFieldErrors({});
      dialog.removeAttribute("data-closing");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      void closeTopLayerDialog(dialog);
    }
  }, [open]);

  function requestClose() {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      void closeTopLayerDialog(dialog);
    } else {
      onClose();
    }
  }

  useEffect(() => {
    setNetworkError(null);
  }, [items, nome, telefone, endereco, referencia, formaPagamento, precisaTroco, valorParaTroco, observacoesGerais]);

  const subtotal = useMemo(() => calcularSubtotalCarrinho(items), [items]);
  const total = useMemo(
    () => Math.round((subtotal + ESTABELECIMENTO.taxaEntrega) * 100) / 100,
    [subtotal],
  );

  function clearFieldError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validateForm(): { payload: PedidoRequest; calculado: PedidoCalculado } | null {
    const errors: Record<string, string> = {};
    if (nome.trim().length < 2) errors.nome = "Informe seu nome completo.";
    if (!normalizarTelefoneBr(telefone)) {
      errors.telefone = "Informe um WhatsApp válido com DDD (ex.: (89) 98104-9696).";
    }
    if (endereco.trim().length < 5) {
      errors.endereco = "Informe rua, número e bairro em Curimatá-PI.";
    }

    let parsedTroco: number | undefined = undefined;
    if (formaPagamento === "dinheiro" && precisaTroco) {
      parsedTroco = parseBrlInput(valorParaTroco);
      if (!Number.isFinite(parsedTroco) || parsedTroco <= total) {
        errors.valorParaTroco = `Informe um valor maior que ${formatBrl(total)}.`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstInvalid = encontrarPrimeiroCampoInvalido(errors);
      if (firstInvalid) {
        const refMap: Record<CheckoutFieldKey, React.RefObject<HTMLInputElement | null>> = {
          nome: nomeInputRef,
          telefone: telInputRef,
          endereco: endInputRef,
          valorParaTroco: trocoInputRef,
        };
        const el = refMap[firstInvalid].current;
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus({ preventScroll: true });
        }
      }
      return null;
    }

    const rawPayload: PedidoRequest = {
      cliente: {
        nome: nome.trim(),
        telefone: telefone.trim(),
        endereco: endereco.trim(),
        ...(referencia.trim() ? { referencia: referencia.trim() } : {}),
      },
      itens: converterCarrinhoParaPayload(items),
      pagamento: {
        forma: formaPagamento,
        precisaTroco: formaPagamento === "dinheiro" ? precisaTroco : false,
        ...(formaPagamento === "dinheiro" && precisaTroco && parsedTroco !== undefined
          ? { valorParaTroco: parsedTroco }
          : {}),
      },
      ...(observacoesGerais.trim() ? { observacoesGerais: observacoesGerais.trim() } : {}),
    };

    const parsed = PedidoRequestSchema.safeParse(rawPayload);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message ?? "Revise os campos do formulário.";
      setFieldErrors({ form: firstMsg });
      return null;
    }

    const calculado = calcularPedido(parsed.data);
    return { payload: parsed.data, calculado };
  }

  async function submitOrder() {
    if (submitting || items.length === 0) return;
    setNetworkError(null);

    const valid = validateForm();
    if (!valid) return;

    salvarCliente({
      nome: nome.trim(),
      telefone: telefone.trim(),
      endereco: endereco.trim(),
      referencia: referencia.trim(),
    });

    setSubmitting(true);
    try {
      const apiResp = await enviarPedidoApi(valid.payload);
      onSuccess({ api: apiResp, calculado: valid.calculado });
    } catch (err) {
      if (err instanceof PedidoApiError && !err.isNetworkOrServerError) {
        setFieldErrors({ form: err.message });
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : "Não conseguimos falar com o servidor agora. Tente novamente ou envie direto no WhatsApp.";
        const textoZap = montarMensagemWhatsAppCliente(valid.calculado);
        const whatsappUrl = `https://wa.me/${ESTABELECIMENTO.whatsappDigits}?text=${encodeURIComponent(textoZap)}`;
        setNetworkError({ message: msg, whatsappUrl });
      }
      window.requestAnimationFrame(() => {
        alertRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitOrder();
  }

  function isPointerOutside(e: React.PointerEvent<HTMLDialogElement>): boolean {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  }

  return (
    <dialog
      ref={dialogRef}
      className="drawer-dialog"
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isPointerOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isPointerOutside(e)) {
          requestClose();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div className="drawer-shell">
        <div className="drawer-header">
          <div>
            <h1 id={titleId} className="drawer-title">
              Sua Sacola
            </h1>
            <p className="drawer-subtitle">Delivery em Curimatá-PI · {formatBrl(ESTABELECIMENTO.taxaEntrega)}</p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={requestClose}
            aria-label="Fechar sacola"
          >
            ✕
          </button>
        </div>

        {items.length === 0 ? (
          <div className="empty-cart">
            <p className="empty-cart-title">Sua sacola está vazia</p>
            <p className="empty-cart-desc">Escolha um hambúrguer artesanal ou bebida para começar.</p>
            <button type="button" className="btn-primary" onClick={requestClose}>
              Ver cardápio
            </button>
          </div>
        ) : (
          <form className="drawer-form" onSubmit={handleSubmit} noValidate>
            <div className="drawer-scroll">
              <section className="drawer-section" aria-label="Itens selecionados">
                <h2 className="drawer-section-title">Itens do pedido</h2>
                <ul className="cart-list">
                  {items.map((item) => {
                    const linhaTotal = Math.round(item.precoUnitario * item.quantidade * 100) / 100;
                    if (item.tipo === "hamburguer") {
                      const burger = getHamburguerById(item.produtoId);
                      const molho = getMolhoById(item.molhoId);
                      const addNomes = item.adicionais
                        .map((id) => getAdicionalById(id)?.nome)
                        .filter(Boolean)
                        .join(", ");
                      return (
                        <li key={item.cartKey} className="cart-item">
                          <div className="cart-item-info">
                            <strong>{burger?.nome ?? item.produtoId}</strong>
                            <span className="cart-item-meta">Molho: {molho?.nome}</span>
                            {addNomes && <span className="cart-item-meta">+ {addNomes}</span>}
                            {item.observacao && (
                              <span className="cart-item-obs">Obs: {item.observacao}</span>
                            )}
                            <span className="cart-item-price">{formatBrl(linhaTotal)}</span>
                          </div>
                          <div className="cart-item-controls">
                            <div className="cart-stepper-row">
                              <button
                                type="button"
                                className="mini-step-btn"
                                onClick={() => onUpdateQty(item.cartKey, -1)}
                                aria-label={`Diminuir ${burger?.nome ?? "lanche"}`}
                              >
                                −
                              </button>
                              <span className="mini-step-qty">{item.quantidade}</span>
                              <button
                                type="button"
                                className="mini-step-btn"
                                onClick={() => onUpdateQty(item.cartKey, 1)}
                                aria-label={`Aumentar ${burger?.nome ?? "lanche"}`}
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              className="remove-link-btn"
                              onClick={() => onRemove(item.cartKey)}
                              aria-label={`Remover ${burger?.nome ?? "lanche"}`}
                            >
                              Remover
                            </button>
                          </div>
                        </li>
                      );
                    }
                    const bebida = getBebidaById(item.produtoId);
                    return (
                      <li key={item.cartKey} className="cart-item">
                        <div className="cart-item-info">
                          <strong>
                            {bebida?.nome ?? item.produtoId} {bebida?.volume}
                          </strong>
                          <span className="cart-item-price">{formatBrl(linhaTotal)}</span>
                        </div>
                        <div className="cart-item-controls">
                          <div className="cart-stepper-row">
                            <button
                              type="button"
                              className="mini-step-btn"
                              onClick={() => onUpdateQty(item.cartKey, -1)}
                              aria-label={`Diminuir ${bebida?.nome ?? "bebida"}`}
                            >
                              −
                            </button>
                            <span className="mini-step-qty">{item.quantidade}</span>
                            <button
                              type="button"
                              className="mini-step-btn"
                              onClick={() => onUpdateQty(item.cartKey, 1)}
                              aria-label={`Aumentar ${bebida?.nome ?? "bebida"}`}
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            className="remove-link-btn"
                            onClick={() => onRemove(item.cartKey)}
                            aria-label={`Remover ${bebida?.nome ?? "bebida"}`}
                          >
                            Remover
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section className="drawer-section" aria-label="Dados para entrega">
                <h2 className="drawer-section-title">Dados para entrega</h2>

                <div className="field-group">
                  <label htmlFor={nomeId} className="field-label">
                    Seu nome <span aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={nomeInputRef}
                    id={nomeId}
                    name="nome"
                    type="text"
                    className="text-input"
                    autoComplete="name"
                    enterKeyHint="next"
                    required
                    maxLength={80}
                    value={nome}
                    aria-invalid={Boolean(fieldErrors.nome)}
                    aria-describedby={fieldErrors.nome ? `${nomeId}-err` : undefined}
                    onChange={(e) => {
                      setNome(e.target.value);
                      clearFieldError("nome");
                    }}
                    placeholder="Ex.: Maria Silva"
                  />
                  {fieldErrors.nome && (
                    <span id={`${nomeId}-err`} className="field-error" role="alert">
                      {fieldErrors.nome}
                    </span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor={telId} className="field-label">
                    WhatsApp com DDD <span aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={telInputRef}
                    id={telId}
                    name="telefone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    enterKeyHint="next"
                    className="text-input"
                    required
                    value={telefone}
                    aria-invalid={Boolean(fieldErrors.telefone)}
                    aria-describedby={fieldErrors.telefone ? `${telId}-err` : undefined}
                    onChange={(e) => {
                      setTelefone(aplicarMascaraTelefoneBr(e.target.value));
                      clearFieldError("telefone");
                    }}
                    placeholder="(89) 98104-9696"
                  />
                  {fieldErrors.telefone && (
                    <span id={`${telId}-err`} className="field-error" role="alert">
                      {fieldErrors.telefone}
                    </span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor={endId} className="field-label">
                    Endereço completo em Curimatá-PI <span aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={endInputRef}
                    id={endId}
                    name="endereco"
                    type="text"
                    autoComplete="street-address"
                    enterKeyHint="next"
                    className="text-input"
                    required
                    maxLength={200}
                    value={endereco}
                    aria-invalid={Boolean(fieldErrors.endereco)}
                    aria-describedby={fieldErrors.endereco ? `${endId}-err` : undefined}
                    onChange={(e) => {
                      setEndereco(e.target.value);
                      clearFieldError("endereco");
                    }}
                    placeholder="Rua, número e bairro"
                  />
                  {fieldErrors.endereco && (
                    <span id={`${endId}-err`} className="field-error" role="alert">
                      {fieldErrors.endereco}
                    </span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor={refId} className="field-label">
                    Ponto de referência <span className="badge-optional">Opcional</span>
                  </label>
                  <input
                    id={refId}
                    name="referencia"
                    type="text"
                    enterKeyHint="next"
                    className="text-input"
                    maxLength={120}
                    value={referencia}
                    onChange={(e) => setReferencia(e.target.value)}
                    placeholder="Ex.: Próximo à praça, casa de muro amarelo"
                  />
                </div>
              </section>

              <section className="drawer-section" aria-label="Pagamento">
                <fieldset className="option-group">
                  <legend className="drawer-section-title">Forma de pagamento</legend>
                  <div className="payment-grid">
                    {(
                      [
                        { id: "pix", label: "PIX", desc: "Chave exibida após finalizar" },
                        { id: "cartao", label: "Cartão", desc: "Maquininha na entrega" },
                        { id: "dinheiro", label: "Dinheiro", desc: "Opção de troco" },
                      ] as const
                    ).map((opt) => (
                      <label
                        key={opt.id}
                        className={`payment-card ${formaPagamento === opt.id ? "is-selected" : ""}`}
                      >
                        <input
                          type="radio"
                          name="formaPagamento"
                          value={opt.id}
                          checked={formaPagamento === opt.id}
                          onChange={() => {
                            setFormaPagamento(opt.id);
                            clearFieldError("valorParaTroco");
                          }}
                        />
                        <span className="payment-label">{opt.label}</span>
                        <span className="payment-desc">{opt.desc}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                {formaPagamento === "dinheiro" && (
                  <div className="troco-box">
                    <label className="troco-toggle">
                      <input
                        type="checkbox"
                        checked={precisaTroco}
                        onChange={(e) => {
                          setPrecisaTroco(e.target.checked);
                          clearFieldError("valorParaTroco");
                        }}
                      />
                      <span>Preciso de troco</span>
                    </label>

                    {precisaTroco && (
                      <div className="field-group troco-input-group">
                        <label htmlFor={trocoId} className="field-label">
                          Troco para quanto? (R$) <span aria-hidden="true">*</span>
                        </label>
                        <input
                          ref={trocoInputRef}
                          id={trocoId}
                          name="valorParaTroco"
                          type="text"
                          inputMode="decimal"
                          enterKeyHint="done"
                          className="text-input"
                          value={valorParaTroco}
                          aria-invalid={Boolean(fieldErrors.valorParaTroco)}
                          aria-describedby={fieldErrors.valorParaTroco ? `${trocoId}-err` : undefined}
                          onChange={(e) => {
                            setValorParaTroco(e.target.value);
                            clearFieldError("valorParaTroco");
                          }}
                          placeholder={`Acima de ${formatBrl(total)} (ex.: 50 ou 100)`}
                        />
                        {fieldErrors.valorParaTroco && (
                          <span id={`${trocoId}-err`} className="field-error" role="alert">
                            {fieldErrors.valorParaTroco}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="field-group">
                  <label htmlFor={obsGeralId} className="field-label">
                    Observação geral <span className="badge-optional">Opcional</span>
                  </label>
                  <textarea
                    id={obsGeralId}
                    name="observacoesGerais"
                    className="text-input textarea-input"
                    rows={2}
                    maxLength={300}
                    value={observacoesGerais}
                    onChange={(e) => setObservacoesGerais(e.target.value)}
                    placeholder="Ex.: mandar sachês extras, chamar no portão..."
                  />
                </div>
              </section>

              <section className="totals-section" aria-label="Resumo financeiro">
                <div className="totals-row">
                  <span>Subtotal</span>
                  <span>{formatBrl(subtotal)}</span>
                </div>
                <div className="totals-row">
                  <span>Taxa de entrega (Curimatá-PI)</span>
                  <span>{formatBrl(ESTABELECIMENTO.taxaEntrega)}</span>
                </div>
                <div className="totals-row totals-final">
                  <strong>Total</strong>
                  <strong>{formatBrl(total)}</strong>
                </div>
              </section>

              {fieldErrors.form && (
                <div ref={alertRef} className="alert-box alert-error" role="alert">
                  {fieldErrors.form}
                </div>
              )}

              {networkError && (
                <div ref={alertRef} className="alert-box alert-warning" role="alert">
                  <p>{networkError.message}</p>
                  <div className="alert-actions">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => void submitOrder()}
                      disabled={submitting}
                    >
                      Tentar novamente
                    </button>
                    {networkError.whatsappUrl && (
                      <a
                        className="btn-whatsapp"
                        href={networkError.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Enviar Pedido no WhatsApp da Loja
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="drawer-footer">
              <button
                type="submit"
                className="btn-primary drawer-submit-btn"
                disabled={submitting}
              >
                {submitting ? "Enviando pedido..." : `Finalizar Pedido · ${formatBrl(total)}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
