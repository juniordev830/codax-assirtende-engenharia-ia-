// Browser regression test of the built client with synthetic HTTP API responses.
// No credentials, real provider calls, or GitHub requests are allowed here.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

const responder = "Resposta local de teste: confira a versão do Python.";
const apiOrigin = "http://127.0.0.1:8765";
const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
const address = server.httpServer.address();
const origin = `http://127.0.0.1:${address.port}`;
let browser;

try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-background-networking"],
  });
  for (const width of [320, 390, 768, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    try {
      let chats = 0;
      const blocked = [];
      await context.route("**/*", async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin === origin) return route.continue();

        const headers = {
          "access-control-allow-origin": origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "Content-Type",
        };
        if (url.origin === apiOrigin && url.pathname === "/api/health" && request.method() === "GET") {
          return route.fulfill({ headers, json: { status: "ok", ai_configured: false, model: "rules" } });
        }
        if (url.origin === apiOrigin && url.pathname === "/api/chat") {
          if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
          if (request.method() === "POST") {
            const payload = request.postDataJSON();
            assert.equal(payload.message, "Ajude-me com Python");
            assert.ok(Array.isArray(payload.history));
            chats++;
            return route.fulfill({ headers, json: { reply: responder, mode: "local", model: "rules" } });
          }
        }
        blocked.push(request.url());
        return route.abort();
      });

      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(origin, { waitUntil: "domcontentloaded" });
      await page.getByText("MODO LOCAL · SEM CHAVE DE API", { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width,
        `Horizontal overflow at ${width}px before chat`);
      await page.getByTitle("Ativar/desativar respostas faladas").click();
      await page.getByRole("textbox", { name: "Mensagem", exact: true }).fill("Ajude-me com Python");
      await page.getByRole("button", { name: "Enviar" }).click();
      await page.locator(".bubble").filter({ hasText: responder }).waitFor();
      assert.equal(chats, 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width,
        `Horizontal overflow at ${width}px after chat`);
      assert.deepEqual(errors, []);
      assert.deepEqual(blocked, [], "Unexpected connection attempted");
      console.log(`${width}px: rendered local mode and chat, no horizontal overflow or browser errors`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
}
