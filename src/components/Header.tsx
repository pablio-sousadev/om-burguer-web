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
          <div className="brand-row">
            <img
              src="/logo.png"
              alt="Selo OM Burguer"
              className="brand-logo"
              width={76}
              height={76}
            />
            <div className="brand-copy">
              <span className="brand-kicker">CURIMATÁ-PI · SOMENTE DELIVERY</span>
              <h1 className="brand-title">{ESTABELECIMENTO.nome}</h1>
              <p className="brand-subtitle">{ESTABELECIMENTO.subtitulo}</p>
            </div>
          </div>

          <div className="info-strip" aria-label="Informações da loja">
            <span className="info-chip">
              <span className="chip-dot" aria-hidden="true" />
              {ESTABELECIMENTO.horario}
            </span>
            <span className="info-chip info-chip-highlight">
              🛵 Delivery fixo {formatBrl(ESTABELECIMENTO.taxaEntrega)}
            </span>
            <span className="info-chip">📍 {ESTABELECIMENTO.endereco}</span>
          </div>
        </div>
      </header>

      <nav className="section-nav" aria-label="Categorias do cardápio">
        <div className="section-nav-inner container">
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
      </nav>
    </>
  );
}
