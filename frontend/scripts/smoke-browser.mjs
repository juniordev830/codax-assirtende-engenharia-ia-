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
      let delayedChat = null;
      let nextChatResult = null;
      const blocked = [];
      let delayedFiles = null;
      let delayedReview = null;
      let sourceRequests = 0;
      let failNextReview = false;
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
            assert.ok(!JSON.stringify(payload.history).includes("NOT_A_REPLY"));
            chats++;
            if (delayedChat) {
              const pending = delayedChat;
              delayedChat = null;
              pending.started();
              await pending.released;
            }
            const result = nextChatResult ?? { reply: responder, mode: "local", model: "rules" };
            nextChatResult = null;
            return route.fulfill({ headers, json: result });
          }
        }
        if (url.origin === apiOrigin && request.method() === "GET") {
          if (url.pathname === "/api/github/repos") {
            return route.fulfill({ headers, json: { owner: "fictional-owner", repositories: [
              { name: "fixture-a", description: "Projeto fictício A" },
              { name: "fixture-b", description: "Projeto fictício B" },
            ] } });
          }
          if (/^\/api\/github\/repos\/fixture-[ab]\/files$/.test(url.pathname)) {
            if (delayedFiles) {
              const pending = delayedFiles;
              delayedFiles = null;
              pending.started();
              await pending.released;
            }
            const files = url.pathname.includes("/fixture-a/") ? [{ path: "src/abandoned.py", size: 20 }] : [
              { path: "src/first.py", size: 20 }, { path: "src/second.py", size: 20 },
            ];
            return route.fulfill({ headers, json: { files, truncated: false } });
          }
          if (/^\/api\/github\/repos\/fixture-[ab]\/source$/.test(url.pathname)) {
            sourceRequests++;
            if (delayedReview) {
              const pending = delayedReview;
              delayedReview = null;
              pending.started();
              await pending.released;
            }
            if (failNextReview) {
              failNextReview = false;
              return route.fulfill({ status: 503, headers, json: { detail: "Falha fictícia de revisão." } });
            }
            const path = url.searchParams.get("path");
            return route.fulfill({ headers, json: {
              path, content: "FICTITIOUS SOURCE: " + path,
              sha: "a".repeat(40),
              review: { findings: [], disclaimer: "Fixture local." }
            } });
          }
        }
        blocked.push(request.url());
        return route.abort();
      });

      const page = await context.newPage();
      await page.addInitScript(() => {
        // Synthetic voice interfaces: neither capture audio nor speak aloud.
        window.voiceFixture = { spoken: [], cancellations: 0 };
        Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
          speak(utterance) { window.voiceFixture.spoken.push(utterance.text); },
          cancel() { window.voiceFixture.cancellations++; },
        }});
        window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
        // Synthetic recognizer: no audio capture and no speech service.
        window.SpeechRecognition = class {
          start() { window.fixtureResult = this.onresult; }
          stop() {}
          abort() {}
        };
      });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(origin, { waitUntil: "domcontentloaded" });
      await page.getByText("MODO LOCAL · SEM CHAVE DE API", { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width,
        `Horizontal overflow at ${width}px before chat`);
      const voice = page.getByTitle("Ativar/desativar respostas faladas");
      assert.equal(await voice.getAttribute("aria-pressed"), "false", "Speech requires explicit opt-in");
      const mic = page.getByTitle("Falar em português");
      const input = page.getByRole("textbox", { name: "Mensagem", exact: true });
      await mic.click();
      await page.evaluate(() => window.fixtureResult({ results: [[{ transcript: "Ajude-me com Python" }]] }));
      await page.waitForFunction(() => document.querySelector('input[aria-label="Mensagem"]').value === "Ajude-me com Python");
      assert.equal(await input.inputValue(), "Ajude-me com Python",
        "Dictation must fill the draft, not automatically send");
      assert.equal(chats, 0);
      await mic.click();
      await page.getByRole("button", { name: "Limpar conversa" }).click();
      await page.evaluate(() => window.fixtureResult({ results: [[{ transcript: "Ajude-me com Python" }]] }));
      assert.equal(await input.inputValue(), "");
      assert.equal(chats, 0, "A stale speech result must not send");
      await mic.click();
      await input.fill("Texto digitado");
      await page.evaluate(() => window.fixtureResult({ results: [[{ transcript: "Ajude-me com Python" }]] }));
      assert.equal(await input.inputValue(), "Texto digitado");
      await mic.click();
      await mic.click();
      await page.evaluate(() => window.fixtureResult({ results: [[{ transcript: "Ajude-me com Python" }]] }));
      assert.equal(await input.inputValue(), "Texto digitado");
      assert.equal(chats, 0);
      await page.getByRole("textbox", { name: "Mensagem", exact: true }).fill("Ajude-me com Python");
      await page.getByRole("button", { name: "Enviar" }).click();
      await page.locator(".bubble").filter({ hasText: responder }).waitFor();
      assert.equal(chats, 1);
      assert.deepEqual(await page.evaluate(() => window.voiceFixture.spoken), [],
        "A response must not speak by default");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width,
        `Horizontal overflow at ${width}px after chat`);
      // A browser may reject deletion even when reading and writing work.
      const remember = page.getByRole("checkbox", { name: "Salvar conversa neste navegador" });
      await remember.check();
      await page.getByText("Histórico salvo somente neste navegador.").waitFor();
      await page.evaluate(() => {
        window.realRemoveItem = Storage.prototype.removeItem;
        Storage.prototype.removeItem = function (key) {
          if (key === "codax.chat.history.v1") throw new DOMException("fixture", "SecurityError");
          return window.realRemoveItem.call(this, key);
        };
      });
      await remember.uncheck();
      await page.getByText("O histórico pode permanecer no navegador.", { exact: false }).waitFor({timeout: 3000});
      assert.equal(await remember.isChecked(), false);
      const saved = await page.evaluate(() => localStorage.getItem("codax.chat.history.v1"));
      assert.ok(saved.includes(responder));
      assert.equal(await page.evaluate(() => localStorage.getItem("codax.chat.remember.v1")), "false");
      await voice.click();
      assert.equal(await voice.getAttribute("aria-pressed"), "true");
      let started, released;
      const startedPromise = new Promise(resolve => { started = resolve; });
      const releasedPromise = new Promise(resolve => { released = resolve; });
      delayedChat = { started, released: releasedPromise };
      await page.getByRole("textbox", { name: "Mensagem", exact: true }).fill("Ajude-me com Python");
      await page.getByRole("button", { name: "Enviar" }).click();
      await startedPromise;
      const beforeCancel = await page.evaluate(() => window.voiceFixture.cancellations);
      await voice.click();
      assert.equal(await voice.getAttribute("aria-pressed"), "false");
      assert.ok(await page.evaluate(() => window.voiceFixture.cancellations) > beforeCancel,
        "Disabling speech cancels current audio immediately");
      released();
      await page.locator(".bubble").filter({ hasText: responder }).nth(1).waitFor();
      assert.equal(chats, 2);
      assert.deepEqual(await page.evaluate(() => window.voiceFixture.spoken), [],
        "A pending response must honor the current voice preference");
      assert.equal(await page.evaluate(() => localStorage.getItem("codax.chat.history.v1")), saved);
      await voice.click();
      await input.fill("Ajude-me com Python");
      await page.getByRole("button", { name: "Enviar" }).click();
      await page.locator(".bubble").filter({ hasText: responder }).nth(2).waitFor();
      assert.equal(chats, 3);
      assert.deepEqual(await page.evaluate(() => window.voiceFixture.spoken), [responder],
        "Explicit opt-in still allows speech");
      await voice.click();
      await page.getByRole("button", { name: "Limpar conversa" }).click();
      await page.getByText("O histórico pode permanecer no navegador.", { exact: false }).waitFor({timeout: 3000});
      assert.equal(await page.evaluate(() => localStorage.getItem("codax.chat.history.v1")), saved);
      await page.reload();
      assert.equal(await voice.getAttribute("aria-pressed"), "false");
      assert.equal(await remember.isChecked(), false);
      assert.equal(await page.locator(".bubble").filter({ hasText: responder }).count(), 0);
      // Disabling history in one tab must stop writes from other open tabs.
      await remember.check();
      await page.getByText("Histórico salvo somente neste navegador.").waitFor();
      const secondPage = await context.newPage();
      try {
        await secondPage.goto(origin, { waitUntil: "domcontentloaded" });
        const secondRemember = secondPage.getByRole("checkbox", { name: "Salvar conversa neste navegador" });
        await secondPage.waitForFunction(() =>
          document.querySelector('.memory-controls input[type="checkbox"]').checked);
        // Clear from one tab must not let an open tab recreate cleared history.
        await secondPage.getByRole("textbox", { name: "Mensagem", exact: true }).fill("Ajude-me com Python");
        await secondPage.getByRole("button", { name: "Enviar" }).click();
        await secondPage.locator(".bubble").filter({ hasText: responder }).waitFor();
        await page.getByRole("button", { name: "Limpar conversa" }).click();
        assert.equal(await remember.isChecked(), false, "Clearing must revoke local saving");
        await secondPage.waitForFunction(() =>
          !document.querySelector('.memory-controls input[type="checkbox"]').checked,
          undefined, { timeout: 2500 });
        assert.equal(await secondPage.evaluate(() => localStorage.getItem("codax.chat.history.v1")), null);
        await secondPage.getByRole("textbox", { name: "Mensagem", exact: true }).fill("Ajude-me com Python");
        await secondPage.getByRole("button", { name: "Enviar" }).click();
        await secondPage.locator(".bubble").filter({ hasText: responder }).nth(1).waitFor();
        assert.equal(await secondPage.evaluate(() => localStorage.getItem("codax.chat.history.v1")), null,
          "Clearing must not allow a stale tab to restore conversation history");
        // The opt-out checkbox retains its independently tested behavior.
        await remember.check();
        await secondPage.reload();
        await secondPage.waitForFunction(() =>
          document.querySelector('.memory-controls input[type="checkbox"]').checked);
        await remember.uncheck();
        await secondPage.waitForFunction(() =>
          !document.querySelector('.memory-controls input[type="checkbox"]').checked,
          undefined, { timeout: 2500 });
        assert.equal(await secondRemember.isChecked(), false);
        assert.equal(await secondPage.evaluate(() => localStorage.getItem("codax.chat.history.v1")), null);
        await secondPage.getByRole("textbox", { name: "Mensagem", exact: true }).fill("Ajude-me com Python");
        await secondPage.getByRole("button", { name: "Enviar" }).click();
        await secondPage.locator(".bubble").filter({ hasText: responder }).waitFor();
        assert.equal(await secondPage.evaluate(() => localStorage.getItem("codax.chat.history.v1")), null,
          "Another tab must not recreate deleted history after opt-out");
      } finally {
        await secondPage.close();
      }
      // Preference writes may also fail. The visible opt-out must still stop saving.
      await remember.check();
      await page.getByText("Histórico salvo somente neste navegador.").waitFor();
      await page.evaluate(() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === "codax.chat.remember.v1") throw new DOMException("fixture", "SecurityError");
          return original.call(this, key, value);
        };
      });
      await remember.uncheck();
      await page.getByText("Histórico removido, mas a preferência não foi salva.", { exact: false }).waitFor();
      assert.equal(await remember.isChecked(), false);
      assert.equal(await page.evaluate(() => localStorage.getItem("codax.chat.history.v1")), null);
      // A malformed successful response must not reach React rendering, speech
      // or conversation context. A later valid response still works.
      await page.getByRole("button", { name: "Limpar conversa" }).click();
      await voice.click();
      const spokenBefore = await page.evaluate(() => window.voiceFixture.spoken.length);
      let malformedCount = 0;
      for (const malformed of [
        { reply: { fixture: "NOT_A_REPLY" }, mode: "local" },
        { reply: "  ", mode: "local" },
        { reply: "NOT_A_REPLY", mode: "unexpected" },
        {},
      ]) {
        nextChatResult = malformed;
        await input.fill("Ajude-me com Python");
        await page.getByRole("button", { name: "Enviar" }).click();
        await page.locator(".bubble").filter({ hasText: "Resposta inválida da API local." }).nth(malformedCount++).waitFor({ timeout: 3000 });
        assert.equal(await page.getByText("NOT_A_REPLY", { exact: true }).count(), 0);
        assert.equal(await page.evaluate(() => window.voiceFixture.spoken.length), spokenBefore);
      }
      await input.fill("Ajude-me com Python");
      await page.getByRole("button", { name: "Enviar" }).click();
      await page.locator(".bubble").filter({ hasText: responder }).waitFor();
      assert.equal(await page.evaluate(() => window.voiceFixture.spoken.length), spokenBefore + 1);
      // While reviewing a file, keep the visible selection stable so an old
      // response can never be displayed under or authorized for another path.
      await page.getByRole("button", { name: "Revisão de código", exact: false }).click();
      const repo = page.getByLabel("Repositório público", { exact: true });
      const file = page.getByLabel("Arquivo de código", { exact: true });
      await repo.locator('option[value="fixture-a"]').waitFor({ state: "attached" });
      let filesStarted, filesRelease;
      const filesStartedPromise = new Promise(resolve => { filesStarted = resolve; });
      const filesReleasedPromise = new Promise(resolve => { filesRelease = resolve; });
      delayedFiles = { started: filesStarted, released: filesReleasedPromise };
      await repo.selectOption("fixture-a");
      await filesStartedPromise;
      await repo.selectOption("");
      // Clearing a selection during a listing must not keep its loading
      // placeholder indefinitely, even if an abandoned response arrives later.
      await page.waitForFunction(() => document.querySelector("#codax-review-file option").textContent === "Selecione um arquivo", undefined, {timeout: 2500});
      filesRelease();
      await repo.selectOption("fixture-b");
      await file.locator('option[value="src/second.py"]').waitFor({ state: "attached" });
      assert.equal(await file.locator('option[value="src/abandoned.py"]').count(), 0,
        "An abandoned listing must not populate another repository");
      await file.selectOption("src/first.py");
      let sourceStarted, sourceRelease;
      const sourceStartedPromise = new Promise(resolve => { sourceStarted = resolve; });
      const sourceReleasedPromise = new Promise(resolve => { sourceRelease = resolve; });
      delayedReview = { started: sourceStarted, released: sourceReleasedPromise };
      await page.getByRole("button", { name: "Revisar arquivo selecionado" }).click();
      await sourceStartedPromise;
      assert.equal(await repo.isDisabled(), true, "Repository must not change during a pending local review");
      assert.equal(await file.isDisabled(), true, "Source path must not change during a pending local review");
      sourceRelease();
      await page.locator(".code-review-source").filter({ hasText: "FICTITIOUS SOURCE: src/first.py" }).waitFor();
      assert.equal(await repo.isEnabled(), true);
      assert.equal(await file.isEnabled(), true);
      await file.selectOption("src/second.py");
      assert.equal(await page.locator(".code-review-source").count(), 0);
      assert.equal(await page.getByRole("button", { name: "Solicitar análise com IA" }).count(), 0);
      assert.equal(sourceRequests, 1, "No source is opened automatically after selection changes");
      failNextReview = true;
      await page.getByRole("button", { name: "Revisar arquivo selecionado" }).click();
      await page.getByRole("alert").filter({ hasText: "Falha fictícia de revisão." }).waitFor();
      assert.equal(await repo.isEnabled(), true);
      assert.equal(await file.isEnabled(), true);
      assert.equal(await page.locator(".code-review-source").count(), 0);
      assert.equal(await page.getByRole("button", { name: "Solicitar análise com IA" }).count(), 0);
      await page.getByRole("button", { name: "Revisar arquivo selecionado" }).click();
      await page.locator(".code-review-source").filter({ hasText: "FICTITIOUS SOURCE: src/second.py" }).waitFor();
      assert.equal(sourceRequests, 3);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.deepEqual(errors, []);
      assert.deepEqual(blocked, [], "Unexpected connection attempted");
      console.log(`${width}px: local chat, opt-in speech, draft-only dictation, stale callbacks, history failures, malformed replies and stable review selection; no overflow or errors`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
}
