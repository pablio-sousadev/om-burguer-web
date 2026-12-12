# OM Burguer — Cardápio Digital & Comanda Telegram

Cardápio online mobile-first da **OM Burguer** (Curimatá-PI), hospedado 100% gratuitamente na Vercel (React + Vite + Vercel Serverless Function `api/pedido.ts`), enviando pedidos estruturados direto para o **Telegram da cozinha** com botões de ação rápida para o WhatsApp do cliente.

## Recursos

- **Catálogo único (`shared/catalog.ts`)** compartilhado entre frontend e API (preços e totais sempre recalculados no servidor).
- **Personalização por lanche:** escolha obrigatória de 1 molho grátis (Mostarda e Mel, Verde, Barbecue ou Cheddar), 8 adicionais pagos e campo de observação por lanche.
- **Delivery fixo (`R$ 4,00`)** em Curimatá-PI, com pagamento em PIX (chave copiável + envio de comprovante), Cartão na entrega ou Dinheiro (com opção de troco validada no servidor).
- **Botões rápidos no Telegram da cozinha:**
  - `🛵 Avisar: Saiu para Entrega`
  - `⚠️ Faltando item / Falar com cliente`
  - `💬 Abrir WhatsApp`
- **Fallback resiliente:** se o bot do Telegram não estiver configurado na prévia (ou houver erro de rede), o cliente consegue enviar a comanda formatada direto no WhatsApp oficial `(89) 98104-9696`.

## Como rodar localmente

```bash
npm install
npm test
npm run dev
```

O servidor local (`http://127.0.0.1:5173`) também expõe `/api/pedido` em desenvolvimento para testar o fluxo completo ponta a ponta.

## Variáveis de ambiente na Vercel

Configure em **Project Settings → Environment Variables** (nunca commite valores reais):

| Variável | Obrigatória | Descrição |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Sim (em produção) | Token do bot criado no `@BotFather` |
| `TELEGRAM_CHAT_ID` | Sim (em produção) | ID do chat/grupo da cozinha no Telegram |
| `PIX_CHAVE` | Opcional | Sobrescreve a chave PIX padrão (`89981049696`) |
| `TEMPO_ESTIMADO` | Opcional | Sobrescreve o tempo estimado exibido (`35 a 55 minutos`) |
