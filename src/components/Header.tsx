import { ESTABELECIMENTO, formatBrl } from "../../shared/catalog";

interface HeaderProps {
  activeSection: "hamburgueres" | "bebidas";
  onSelectSection: (section: "hamburgueres" | "bebidas") => void;
  totalBurgers: number;
  totalDrinks: number;
}

export function Header({
  activeSection,
  onSelectSection,
  totalBurgers,
  totalDrinks,
}: HeaderProps) {
  return (
    <>
      <header className="hero-header">
        <div className="hero-inner container">
          <div className="hero-brand-col">
            <div className="hero-logo-wrap">
              <img
                src="/logo-oficial.jpg"
                alt="Logo oficial OM Burguer Delivery"
                className="brand-logo"
                width={136}
                height={136}
              />
            </div>

            <div className="hero-copy">
              <span className="hero-eyebrow">
                <span className="chip-dot" aria-hidden="true" />
                {ESTABELECIMENTO.horario} · SOMENTE DELIVERY EM CURIMATÁ-PI
              </span>
              <h1 className="hero-headline">{ESTABELECIMENTO.slogan}</h1>
              <p className="hero-subtitle">{ESTABELECIMENTO.subtitulo}</p>

              <div className="hero-meta-row">
                <span className="hero-meta-pill">
                  🛵 Entrega fixa <strong>{formatBrl(ESTABELECIMENTO.taxaEntrega)}</strong>
                </span>
                <span className="hero-meta-pill">📍 {ESTABELECIMENTO.endereco}</span>
                <a
                  className="hero-meta-pill hero-meta-link"
                  href={ESTABELECIMENTO.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  📸 {ESTABELECIMENTO.instagram}
                </a>
              </div>
            </div>
          </div>
        </div>
      </header>

      <nav className="brand-nav" aria-label="Categorias do cardápio">
        <div className="brand-nav-inner container">
          <div className="brand-nav-tabs">
            <button
              type="button"
              className={`nav-pill ${activeSection === "hamburgueres" ? "is-active" : ""}`}
              aria-current={activeSection === "hamburgueres" ? "true" : undefined}
              onClick={() => onSelectSection("hamburgueres")}
            >
              🍔 Hambúrgueres <span className="nav-count">{totalBurgers}</span>
            </button>
            <button
              type="button"
              className={`nav-pill ${activeSection === "bebidas" ? "is-active" : ""}`}
              aria-current={activeSection === "bebidas" ? "true" : undefined}
              onClick={() => onSelectSection("bebidas")}
            >
              🥤 Bebidas <span className="nav-count">{totalDrinks}</span>
            </button>
          </div>
          <span className="brand-nav-promise">Pão brioche · Carne 130g · 1 molho grátis</span>
        </div>
      </nav>
    </>
  );
}
