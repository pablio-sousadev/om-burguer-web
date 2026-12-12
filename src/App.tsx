import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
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
import { useRevealOnce } from "./lib/motion";

export function App() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedBurger, setSelectedBurger] = useState<HamburguerCatalogItem | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<PedidoConfirmadoState | null>(null);
  const [activeSection, setActiveSection] = useState<"hamburgueres" | "bebidas">("hamburgueres");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [cartBumpTick, setCartBumpTick] = useState(0);

  const burgersSectionRef = useRef<HTMLElement | null>(null);
  const drinksSectionRef = useRef<HTMLElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const featuredReveal = useRevealOnce<HTMLElement>();
  const burgerGridReveal = useRevealOnce<HTMLDivElement>();
  const drinkGridReveal = useRevealOnce<HTMLDivElement>();

  const featuredBurger = useMemo(
    () => HAMBURGUERES.find((b) => b.id === "om_insano") ?? HAMBURGUERES[0],
    [],
  );
  const gridBurgers = useMemo(
    () => HAMBURGUERES.filter((b) => b.id !== featuredBurger.id),
    [featuredBurger.id],
  );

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
    setCartBumpTick((t) => t + 1);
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
      <div className="app-shell app-shell-dark">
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

      <main className="menu-main">
        <section
          ref={burgersSectionRef}
          id="hamburgueres"
          className="burgers-band"
          aria-labelledby="heading-hamburgueres"
        >
          <div className="container">
            <div className="section-head">
              <div>
                <h2 id="heading-hamburgueres" className="section-title section-title-light">
                  Hambúrgueres Artesanais
                </h2>
                <p className="section-caption section-caption-light">
                  Feitos na hora no pão brioche. Escolha 1 molho grátis em cada lanche.
                </p>
              </div>
              <span className="section-ribbon-badge">1 MOLHO GRÁTIS</span>
            </div>

            {/* Flagship Split Feature: OM-Insano */}
            <article
              ref={featuredReveal.ref}
              className={`featured-split reveal-block ${featuredReveal.revealed ? "is-revealed" : ""}`}
              aria-label={`Destaque: ${featuredBurger.nome}`}
            >
              <div className="featured-media">
                <img
                  src={featuredBurger.imagem}
                  alt={featuredBurger.nome}
                  className="featured-photo"
                  loading="eager"
                  {...({ fetchpriority: "high" } as Record<string, string>)}
                  width={640}
                  height={480}
                />
                <span className="featured-stamp">DESTAQUE DA CHAPA</span>
              </div>

              <div className="featured-body">
                <span className="featured-kicker">ESPECIAL DA CASA</span>
                <h3 className="featured-name">{featuredBurger.nome}</h3>
                <p className="featured-desc">{featuredBurger.descricao}</p>

                <div className="featured-actions">
                  <div className="featured-price-block">
                    <span className="featured-price-label">A partir de</span>
                    <span className="featured-price">{formatBrl(featuredBurger.preco)}</span>
                  </div>
                  <button
                    type="button"
                    className="btn-primary featured-cta"
                    onClick={() => setSelectedBurger(featuredBurger)}
                  >
                    Montar {featuredBurger.nome} +
                  </button>
                </div>
              </div>
            </article>

            {/* Balanced 6-item grid (3x2 desktop, 2x3 tablet, 1x6 mobile) */}
            <div
              ref={burgerGridReveal.ref}
              className={`burger-grid reveal-stagger ${burgerGridReveal.revealed ? "is-revealed" : ""}`}
            >
              {gridBurgers.map((burger, idx) => (
                <article
                  key={burger.id}
                  className="burger-card reveal-card"
                  style={{ "--i": idx } as CSSProperties}
                >
                  <div className="burger-media">
                    <img
                      src={burger.imagem}
                      alt={burger.nome}
                      className="burger-photo"
                      loading={idx < 2 ? "eager" : "lazy"}
                      width={480}
                      height={340}
                    />
                    {burger.destaque && <span className="burger-badge">{burger.destaque}</span>}
                  </div>

                  <div className="burger-body">
                    <h3 className="burger-name">{burger.nome}</h3>
                    <p className="burger-desc">{burger.descricao}</p>

                    <div className="burger-footer">
                      <span className="burger-price">{formatBrl(burger.preco)}</span>
                      <button
                        type="button"
                        className="btn-card-mount"
                        onClick={() => setSelectedBurger(burger)}
                      >
                        Montar +
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          ref={drinksSectionRef}
          id="bebidas"
          className="drinks-band"
          aria-labelledby="heading-bebidas"
        >
          <div className="container">
            <div className="section-head">
              <div>
                <h2 id="heading-bebidas" className="section-title section-title-dark">
                  Bebidas Geladas
                </h2>
                <p className="section-caption section-caption-dark">
                  Refrigerantes em lata 310ml para acompanhar seu artesanal.
                </p>
              </div>
            </div>

            <div
              ref={drinkGridReveal.ref}
              className={`drink-grid reveal-stagger ${drinkGridReveal.revealed ? "is-revealed" : ""}`}
            >
              {BEBIDAS.map((bebida, idx) => {
                const qty = getDrinkQuantity(bebida.id);
                const cartKey = `bebida::${bebida.id}`;
                return (
                  <article
                    key={bebida.id}
                    className="drink-card reveal-card"
                    style={{ "--i": idx } as CSSProperties}
                  >
                    <img
                      src={bebida.imagem}
                      alt={`${bebida.nome} ${bebida.volume}`}
                      className="drink-thumb"
                      loading="lazy"
                      width={88}
                      height={88}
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
                            onClick={() =>
                              setCart((prev) => atualizarQuantidadeCarrinho(prev, cartKey, -1))
                            }
                            aria-label={`Remover uma unidade de ${bebida.nome}`}
                          >
                            −
                          </button>
                          <span className="mini-step-qty">{qty}</span>
                          <button
                            type="button"
                            className="mini-step-btn"
                            onClick={() => {
                              setCart((prev) => atualizarQuantidadeCarrinho(prev, cartKey, 1));
                              setCartBumpTick((t) => t + 1);
                            }}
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
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <img
            src="/logo-oficial.jpg"
            alt="OM Burguer"
            className="footer-logo"
            width={54}
            height={54}
          />
          <div className="footer-copy">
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
          </div>
        </div>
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
            <span key={`cnt-${cartBumpTick}`} className="floating-cart-count is-popping">
              {itemCount}
            </span>
            <span className="floating-cart-label">Ver Sacola e Finalizar</span>
            <span key={`tot-${cartBumpTick}`} className="floating-cart-total is-popping">
              {formatBrl(subtotal)}
            </span>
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
