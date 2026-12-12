import { Component, type ErrorInfo, type ReactNode } from "react";
import { ESTABELECIMENTO } from "../../shared/catalog";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Erro na interface OM Burguer:", error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="error-fallback">
          <div className="error-fallback-card">
            <h1>Ops, algo saiu do esperado</h1>
            <p>
              Recarregue a página ou faça seu pedido diretamente pelo WhatsApp da{" "}
              {ESTABELECIMENTO.nome}.
            </p>
            <div className="error-fallback-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => window.location.reload()}
              >
                Recarregar cardápio
              </button>
              <a
                className="btn-whatsapp"
                href={`https://wa.me/${ESTABELECIMENTO.whatsappDigits}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Chamar no WhatsApp
              </a>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
