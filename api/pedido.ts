import { ESTABELECIMENTO } from "../shared/catalog.js";
import {
  PedidoDomainError,
  PedidoRequestSchema,
  calcularPedido,
  gerarPedidoId,
} from "../shared/order.js";
import { enviarPedidoTelegram } from "../shared/telegram.js";

export interface ApiRequestLike {
  method?: string;
  body?: unknown;
}

export interface ApiResponseLike {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponseLike;
  json(data: unknown): ApiResponseLike;
  end(): ApiResponseLike;
}

export interface PedidoHandlerDeps {
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
}

export function createPedidoHandler(deps: PedidoHandlerDeps = {}) {
  return async function handler(req: ApiRequestLike, res: ApiResponseLike) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      return res.status(200).end();
    }

    if (req.method !== "POST") {
      return res.status(405).json({ erro: "METODO_NAO_PERMITIDO" });
    }

    let rawBody: unknown = req.body;
    if (typeof rawBody === "string") {
      try {
        rawBody = rawBody.trim() ? JSON.parse(rawBody) : null;
      } catch {
        return res.status(400).json({
          erro: "PAYLOAD_INVALIDO",
          mensagem: "JSON inválido no corpo da requisição.",
        });
      }
    }

    const parsed = PedidoRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return res.status(400).json({
        erro: "PAYLOAD_INVALIDO",
        mensagem: parsed.error.issues[0]?.message ?? "Dados do pedido inválidos.",
        campos: parsed.error.issues.map((issue) => ({
          campo: issue.path.join("."),
          mensagem: issue.message,
        })),
      });
    }

    try {
      const pedido = calcularPedido(parsed.data);
      const pedidoId = gerarPedidoId();
      const env = deps.env ?? process.env;

      const telegramResult = await enviarPedidoTelegram({
        pedido,
        pedidoId,
        botToken: env.TELEGRAM_BOT_TOKEN,
        chatId: env.TELEGRAM_CHAT_ID,
        fetchImpl: deps.fetchImpl,
      });

      const pixChave = env.PIX_CHAVE?.trim() || ESTABELECIMENTO.pixChavePadrao;
      const tempoEstimado = env.TEMPO_ESTIMADO?.trim() || ESTABELECIMENTO.tempoEstimadoPadrao;

      return res.status(200).json({
        pedidoId,
        subtotal: pedido.subtotal,
        taxaEntrega: pedido.taxaEntrega,
        total: pedido.total,
        troco: pedido.troco,
        formaPagamento: pedido.pagamento.forma,
        pixChave,
        tempoEstimado,
        telegramEnviado: telegramResult.enviado,
      });
    } catch (err) {
      if (err instanceof PedidoDomainError) {
        return res.status(400).json({
          erro: err.code,
          mensagem: err.message.replace(`${err.code}: `, ""),
          campos: [{ campo: err.campo, mensagem: err.message.replace(`${err.code}: `, "") }],
        });
      }
      console.error("Erro interno ao processar pedido");
      return res.status(500).json({
        erro: "ERRO_INTERNO",
        mensagem: "Não foi possível processar o pedido agora. Tente novamente.",
      });
    }
  };
}

export default createPedidoHandler();
