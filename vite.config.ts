import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function localPedidoApiPlugin(env: Record<string, string>): Plugin {
  return {
    name: "local-pedido-api",
    configureServer(server) {
      server.middlewares.use("/api/pedido", async (req, res, next) => {
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const rawBody = Buffer.concat(chunks).toString("utf-8");
          const mod = await server.ssrLoadModule("/api/pedido.ts");
          const createHandler = mod.createPedidoHandler as (deps?: {
            env?: Record<string, string | undefined>;
          }) => (r: { method?: string; body?: unknown }, s: unknown) => Promise<unknown>;
          const handler = createHandler({ env: { ...process.env, ...env } });

          const vercelRes = {
            setHeader(name: string, value: string) {
              res.setHeader(name, value);
            },
            status(code: number) {
              res.statusCode = code;
              return vercelRes;
            },
            json(data: unknown) {
              if (!res.getHeader("Content-Type")) {
                res.setHeader("Content-Type", "application/json; charset=utf-8");
              }
              res.end(JSON.stringify(data));
              return vercelRes;
            },
            end() {
              res.end();
              return vercelRes;
            },
          };

          await handler({ method: req.method, body: rawBody }, vercelRes);
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), localPedidoApiPlugin(env)],
    server: {
      host: "127.0.0.1",
      port: 5173,
    },
  };
});
