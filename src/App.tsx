import { useEffect, useMemo, useRef, useState } from "react";
import {
  BEBIDAS,
  ESTABELECIMENTO,
  HAMBURGUERES,
  formatBrl,
  type HamburguerCatalogItem,
} from "../shared/catalog";
import { BurgerModal } from "./components/BurgerModal";
import { CheckoutDrawer, type PedidoConfirmadoState } from "./components/CheckoutDrawer";
import { Header } from "./components/Header";
import { OrderConfirmation } from "./components/OrderConfirmation";
import {
  adicionarAoCarrinho,
  atualizarQuantidadeCarrinho,
  calcularSubtotalCarrinho,
  contarItensCarrinho,
  removerDoCarrinho,
  type CartItem,
  type NewCartItemInput,
} from "./lib/cart";

export function App() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedBurger, setSelectedBurger] = useState<HamburguerCatalogItem | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<PedidoConfirmadoState | null>(null);
  const [activeSection, setActiveSection] = useState<"hamburgueres" | "bebidas">("hamburgueres");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const burgersSectionRef = useRef<HTMLElement | null>(null);
  const drinksSectionRef = useRef<HTMLElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const itemCount = useMemo(() => contarItensCarrinho(cart), [cart]);
  const subtotal = useMemo(() => calcularSubtotalCarrinho(cart), [cart]);

  useEffect(() => {
    if (confirmedOrder) return;
    let rafId = 0;

    const syncActiveSection = () => {
      rafId = 0;
      const drinksEl = drinksSectionRef.current;
      if (!drinksEl) return;
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48;
      const drinksNearTop = drinksEl.getBoundingClientRect().top <= 160;
      setActiveSection(nearBottom || drinksNearTop ? "bebidas" : "hamburgueres");
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncActiveSection);
    };

    syncActiveSection();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [confirmedOrder]);

  function showToast(msg: string) {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2200);
  }

  function handleAddToCart(item: NewCartItemInput) {
    setCart((prev) => adicionarAoCarrinho(prev, item));
    if (item.tipo === "hamburguer") {
      const b = HAMBURGUERES.find((h) => h.id === item.produtoId);
      showToast(`${b?.nome ?? "Lanche"} adicionado à sacola`);
    }
  }

  function getDrinkQuantity(bebidaId: string): number {
    const key = `bebida::${bebidaId}`;
    return cart.find((i) => i.cartKey === key)?.quantidade ?? 0;
  }

  function handleSelectSection(section: "hamburgueres" | "bebidas") {
    setActiveSection(section);
    const target = section === "hamburgueres" ? burgersSectionRef.current : drinksSectionRef.current;
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleOrderSuccess(confirmed: PedidoConfirmadoState) {
    setCheckoutOpen(false);
    setCart([]);
    setConfirmedOrder(confirmed);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (confirmedOrder) {
    return (
      <div className="app-shell">
        <OrderConfirmation
          confirmed={confirmedOrder}
          onNewOrder={() => setConfirmedOrder(null)}
        />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Header
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        totalBurgers={HAMBURGUERES.length}
        totalDrinks={BEBIDAS.length}
      />

      <main className="menu-main container">
        <section
          ref={burgersSectionRef}
          id="hamburgueres"
          className="menu-section"
          aria-labelledby="heading-hamburgueres"
        >
          <div className="section-head">
            <div>
              <h2 id="heading-hamburgueres" className="section-title">
                Hambúrgueres Artesanais
              </h2>
              <p className="section-caption">
                Todos no pão brioche · Escolha 1 molho grátis em cada lanche
              </p>
            </div>
          </div>

          <div className="burger-grid">
            {HAMBURGUERES.map((burger, idx) => {
              const isFeatured = burger.id === "om_insano";
              return (
                <article
                  key={burger.id}
                  className={`burger-card ${isFeatured ? "burger-card-featured" : ""}`}
                >
                  <div className="burger-thumb-wrap">
                    <img
                      src={burger.imagem}
                      alt={burger.nome}
                      className="burger-thumb"
                      loading={idx < 2 ? "eager" : "lazy"}
                      {...(idx === 0 ? ({ fetchpriority: "high" } as Record<string, string>) : {})}
                      width={132}
                      height={132}
                    />
                    {burger.destaque && <span className="burger-tag">{burger.destaque}</span>}
                  </div>

                  <div className="burger-content">
                    <div className="burger-top">
                      <h3 className="burger-name">{burger.nome}</h3>
                      <p className="burger-desc">{burger.descricao}</p>
                    </div>

                    <div className="burger-bottom">
                      <span className="burger-price">{formatBrl(burger.preco)}</span>
                      <button
                        type="button"
                        className="btn-mount"
                        onClick={() => setSelectedBurger(burger)}
                      >
                        Montar +
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section
          ref={drinksSectionRef}
          id="bebidas"
          className="menu-section"
          aria-labelledby="heading-bebidas"
        >
          <div className="section-head">
            <div>
              <h2 id="heading-bebidas" className="section-title">
                Bebidas Geladas
              </h2>
              <p className="section-caption">Refrigerantes em lata 310ml para acompanhar</p>
            </div>
          </div>

          <div className="drink-grid">
            {BEBIDAS.map((bebida) => {
              const qty = getDrinkQuantity(bebida.id);
              const cartKey = `bebida::${bebida.id}`;
              return (
                <article key={bebida.id} className="drink-card">
                  <img
                    src={bebida.imagem}
                    alt={`${bebida.nome} ${bebida.volume}`}
                    className="drink-thumb"
                    loading="lazy"
                    width={84}
                    height={84}
                  />
                  <div className="drink-info">
                    <h3 className="drink-name">{bebida.nome}</h3>
                    <span className="drink-vol">{bebida.volume}</span>
                    <span className="drink-price">{formatBrl(bebida.preco)}</span>
                  </div>
                  <div className="drink-actions">
                    {qty === 0 ? (
                      <button
                        type="button"
                        className="btn-drink-add"
                        onClick={() =>
                          handleAddToCart({ tipo: "bebida", produtoId: bebida.id, quantidade: 1 })
                        }
                        aria-label={`Adicionar ${bebida.nome}`}
                      >
                        +
                      </button>
                    ) : (
                      <div className="drink-stepper">
                        <button
                          type="button"
                          className="mini-step-btn"
                          onClick={() => setCart((prev) => atualizarQuantidadeCarrinho(prev, cartKey, -1))}
                          aria-label={`Remover uma unidade de ${bebida.nome}`}
                        >
                          −
                        </button>
                        <span className="mini-step-qty">{qty}</span>
                        <button
                          type="button"
                          className="mini-step-btn"
                          onClick={() => setCart((prev) => atualizarQuantidadeCarrinho(prev, cartKey, 1))}
                          aria-label={`Adicionar mais uma unidade de ${bebida.nome}`}
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="site-footer container">
        <p className="footer-brand">
          <strong>{ESTABELECIMENTO.nome}</strong> · {ESTABELECIMENTO.endereco}
        </p>
        <p className="footer-links">
          <a href={ESTABELECIMENTO.instagramUrl} target="_blank" rel="noopener noreferrer">
            Instagram {ESTABELECIMENTO.instagram}
          </a>
          {" · "}
          <a
            href={`https://wa.me/${ESTABELECIMENTO.whatsappDigits}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp {ESTABELECIMENTO.whatsappDisplay}
          </a>
        </p>
      </footer>

      {toastMsg && (
        <div className="toast" role="status" aria-live="polite">
          ✓ {toastMsg}
        </div>
      )}

      {itemCount > 0 && (
        <div className="floating-cart-wrap">
          <button
            type="button"
            className="floating-cart-btn"
            onClick={() => setCheckoutOpen(true)}
          >
            <span className="floating-cart-count">{itemCount}</span>
            <span className="floating-cart-label">Ver Sacola e Finalizar</span>
            <span className="floating-cart-total">{formatBrl(subtotal)}</span>
          </button>
        </div>
      )}

      <BurgerModal
        burger={selectedBurger}
        onClose={() => setSelectedBurger(null)}
        onAdd={handleAddToCart}
      />

      <CheckoutDrawer
        open={checkoutOpen}
        items={cart}
        onClose={() => setCheckoutOpen(false)}
        onUpdateQty={(key, delta) =>
          setCart((prev) => atualizarQuantidadeCarrinho(prev, key, delta))
        }
        onRemove={(key) => setCart((prev) => removerDoCarrinho(prev, key))}
        onSuccess={handleOrderSuccess}
      />
    </div>
  );
}
