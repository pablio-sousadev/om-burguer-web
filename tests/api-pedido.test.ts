import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createPedidoHandler } from "../api/pedido";

function makeRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let payload: unknown;
  const res = {
    setHeader(k: string, v: string) {
      headers[k] = v;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(data: unknown) {
      payload = data;
      return res;
    },
    end() {
      return res;
    },
  };
  return { res, getResult: () => ({ statusCode, payload, headers }) };
}

describe("POST /api/pedido", () => {
  it("responde 200 em OPTIONS e 405 em GET", async () => {
    const handler = createPedidoHandler({ env: {} });
    const opt = makeRes();
    await handler({ method: "OPTIONS" }, opt.res);
    expect(opt.getResult().statusCode).toBe(200);

    const get = makeRes();
    await handler({ method: "GET" }, get.res);
    expect(get.getResult().statusCode).toBe(405);
  });

  it("retorna 400 PAYLOAD_INVALIDO para JSON malformado ou payload vazio", async () => {
    const handler = createPedidoHandler({ env: {} });
    const badJson = makeRes();
    await handler({ method: "POST", body: "{invalido" }, badJson.res);
    expect(badJson.getResult().statusCode).toBe(400);
    expect((badJson.getResult().payload as { erro: string }).erro).toBe("PAYLOAD_INVALIDO");

    const empty = makeRes();
    await handler({ method: "POST", body: {} }, empty.res);
    expect(empty.getResult().statusCode).toBe(400);
  });

  it("retorna 400 TROCO_INVALIDO quando troco <= total", async () => {
    const handler = createPedidoHandler({ env: {} });
    const mock = makeRes();
    await handler(
      {
        method: "POST",
        body: {
          cliente: { nome: "Carlos", telefone: "89981049696", endereco: "Rua A, 10" },
          itens: [{ tipo: "hamburguer", produtoId: "om_classico", molhoId: "verde", quantidade: 1 }],
          pagamento: { forma: "dinheiro", precisaTroco: true, valorParaTroco: 20 },
        },
      },
      mock.res,
    );
    expect(mock.getResult().statusCode).toBe(400);
    expect((mock.getResult().payload as { erro: string }).erro).toBe("TROCO_INVALIDO");
  });

  it("calcula no servidor, usa envs de PIX/tempo e retorna telegramEnviado: false sem credenciais", async () => {
    const handler = createPedidoHandler({
      env: { PIX_CHAVE: "pix@omburguer.com", TEMPO_ESTIMADO: "40 minutos" },
    });
    const mock = makeRes();
    await handler(
      {
        method: "POST",
        body: {
          cliente: { nome: "Carlos", telefone: "89981049696", endereco: "Rua A, 10" },
          itens: [{ tipo: "hamburguer", produtoId: "om_duplo", molhoId: "barbecue", quantidade: 1 }],
          pagamento: { forma: "pix" },
        },
      },
      mock.res,
    );
    const { statusCode, payload } = mock.getResult();
    expect(statusCode).toBe(200);
    expect(payload).toMatchObject({
      subtotal: 30,
      taxaEntrega: 4,
      total: 34,
      troco: null,
      formaPagamento: "pix",
      pixChave: "pix@omburguer.com",
      tempoEstimado: "40 minutos",
      telegramEnviado: false,
    });
  });

  it("envia ao Telegram quando env vars estão presentes e retorna telegramEnviado: true", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const handler = createPedidoHandler({
      fetchImpl: fetchMock as unknown as typeof fetch,
      env: { TELEGRAM_BOT_TOKEN: "tok", TELEGRAM_CHAT_ID: "-999" },
    });
    const mock = makeRes();
    await handler(
      {
        method: "POST",
        body: {
          cliente: { nome: "Carlos", telefone: "89981049696", endereco: "Rua A, 10" },
          itens: [{ tipo: "bebida", produtoId: "coca_lata_310", quantidade: 2 }],
          pagamento: { forma: "cartao" },
        },
      },
      mock.res,
    );
    expect(mock.getResult().statusCode).toBe(200);
    expect((mock.getResult().payload as { telegramEnviado: boolean }).telegramEnviado).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("usa extensões .js explícitas em imports relativos do backend ESM (Vercel Node)", () => {
    const backendFiles = ["api/pedido.ts", "shared/order.ts", "shared/telegram.ts"];
    const relativeImportRe = /from\s+["'](\.[^"']+)["']/g;

    for (const relPath of backendFiles) {
      const content = readFileSync(resolve(process.cwd(), relPath), "utf-8");
      for (const match of content.matchAll(relativeImportRe)) {
        expect(match[1], `Import relativo sem .js em ${relPath}: ${match[1]}`).toMatch(/\.js$/);
      }
    }
  });
});
