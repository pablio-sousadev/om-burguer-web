import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ADICIONAIS,
  MOLHOS,
  formatBrl,
  type HamburguerCatalogItem,
} from "../../shared/catalog";
import type { NewCartItemInput } from "../lib/cart";
import { closeTopLayerDialog } from "../lib/motion";

interface BurgerModalProps {
  burger: HamburguerCatalogItem | null;
  onClose: () => void;
  onAdd: (item: NewCartItemInput) => void;
}

export function BurgerModal({ burger, onClose, onAdd }: BurgerModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();
  const obsId = useId();

  const [molhoId, setMolhoId] = useState<string>(MOLHOS[0].id);
  const [adicionais, setAdicionais] = useState<string[]>([]);
  const [observacao, setObservacao] = useState("");
  const [quantidade, setQuantidade] = useState(1);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (burger) {
      setMolhoId(MOLHOS[0].id);
      setAdicionais([]);
      setObservacao("");
      setQuantidade(1);
      dialog.removeAttribute("data-closing");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      void closeTopLayerDialog(dialog);
    }
  }, [burger]);

  function requestClose() {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      void closeTopLayerDialog(dialog);
    } else {
      onClose();
    }
  }

  const totalItem = useMemo(() => {
    if (!burger) return 0;
    const extras = adicionais.reduce((acc, id) => {
      const found = ADICIONAIS.find((a) => a.id === id);
      return acc + (found ? found.preco : 0);
    }, 0);
    return Math.round((burger.preco + extras) * quantidade * 100) / 100;
  }, [burger, adicionais, quantidade]);

  function toggleAdicional(id: string) {
    setAdicionais((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!burger) return;
    onAdd({
      tipo: "hamburguer",
      produtoId: burger.id,
      molhoId,
      adicionais,
      observacao: observacao.trim(),
      quantidade,
    });
    requestClose();
  }

  const molhoAtualNome = MOLHOS.find((m) => m.id === molhoId)?.nome ?? MOLHOS[0].nome;

  return (
    <dialog
      ref={dialogRef}
      className="sheet-dialog"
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
      {burger && (
        <form className="sheet-form" onSubmit={handleSubmit}>
          <div className="sheet-hero">
            <img
              src={burger.imagem}
              alt={burger.nome}
              className="sheet-hero-img"
              width={480}
              height={280}
            />
            <button
              type="button"
              className="sheet-close-btn"
              onClick={requestClose}
              aria-label="Fechar montagem do lanche"
            >
              ✕
            </button>
          </div>

          <div className="sheet-body">
            <div className="sheet-title-row">
              <h1 id={titleId} className="sheet-title">
                {burger.nome}
              </h1>
              <span className="sheet-base-price">{formatBrl(burger.preco)}</span>
            </div>
            <p className="sheet-desc">{burger.descricao}</p>

            <fieldset className="option-group">
              <legend className="option-legend">
                <span>Escolha seu molho</span>
                <span className="badge-required">1 grátis · {molhoAtualNome}</span>
              </legend>
              <div className="sauce-grid">
                {MOLHOS.map((molho) => {
                  const checked = molhoId === molho.id;
                  return (
                    <label
                      key={molho.id}
                      className={`option-card ${checked ? "is-selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="molho"
                        value={molho.id}
                        checked={checked}
                        onChange={() => setMolhoId(molho.id)}
                        required
                      />
                      <span className="option-name">{molho.nome}</span>
                      <span className="option-meta">Incluso</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="option-group">
              <legend className="option-legend">
                <span>Adicionais</span>
                <span className="badge-optional">Opcional</span>
              </legend>
              <div className="addons-grid">
                {ADICIONAIS.map((add) => {
                  const checked = adicionais.includes(add.id);
                  return (
                    <label
                      key={add.id}
                      className={`option-row ${checked ? "is-selected" : ""}`}
                    >
                      <span className="option-row-left">
                        <input
                          type="checkbox"
                          name="adicionais"
                          value={add.id}
                          checked={checked}
                          onChange={() => toggleAdicional(add.id)}
                        />
                        <span className="option-name">{add.nome}</span>
                      </span>
                      <span className="option-price">+ {formatBrl(add.preco)}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="field-group">
              <label htmlFor={obsId} className="field-label">
                Observação do lanche <span className="badge-optional">Opcional</span>
              </label>
              <textarea
                id={obsId}
                name="observacao"
                className="text-input textarea-input"
                rows={2}
                maxLength={160}
                placeholder="Ex.: sem cebola, sem tomate, carne bem passada..."
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
              />
              <span className="field-hint">{observacao.length}/160 caracteres</span>
            </div>
          </div>

          <div className="sheet-footer">
            <div className="qty-stepper" aria-label="Quantidade do lanche">
              <button
                type="button"
                className="qty-btn"
                onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
                aria-label="Diminuir quantidade"
              >
                −
              </button>
              <span className="qty-value" aria-live="polite">
                {quantidade}
              </span>
              <button
                type="button"
                className="qty-btn"
                onClick={() => setQuantidade((q) => Math.min(20, q + 1))}
                aria-label="Aumentar quantidade"
              >
                +
              </button>
            </div>
            <button type="submit" className="btn-primary sheet-submit-btn">
              <span>Adicionar</span>
              <span>{formatBrl(totalItem)}</span>
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
