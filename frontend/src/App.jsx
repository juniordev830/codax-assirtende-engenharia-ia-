import { useEffect, useRef, useState } from "react";
import { Activity, Bot, Code2, GitFork, Mic, MicOff, Send, ShieldCheck, Wifi, WifiOff, Volume2 } from "lucide-react";
import { buildContext, clearHistory, HISTORY_PREFERENCE_KEY, loadHistory, MAX_SAVED_MESSAGES, saveHistory } from "./chatHistory.mjs";
import { downloadConversation } from "./chatExport.mjs";
import { createChatRequestGate } from "./chatRequestGate.mjs";
import { getGithubRepositories, getGithubRepository } from "./githubApi.mjs";
import CodeReviewPanel from "./CodeReviewPanel.jsx";
import MultiReviewPanel from "./MultiReviewPanel.jsx";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8765").replace(/\/$/, "");
const INITIAL_MESSAGES = [{
  role: "assistant",
  kind: "welcome",
  text: "Olá! Sou o J.A.R.V.I.S. Dev. Posso responder orientações básicas no modo local, sem chave de API. Para respostas generativas mais amplas, você pode configurar uma API de IA opcional."
}];

export default function App() {
  const [accessToken, setAccessToken] = useState("");
  const [accessStatus, setAccessStatus] = useState("");
  const [accessPending, setAccessPending] = useState(false);
  const [online, setOnline] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [assistantMode, setAssistantMode] = useState("local");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voice, setVoice] = useState(false);
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [rememberHistory, setRememberHistory] = useState(false);
  const [memoryNotice, setMemoryNotice] = useState("");
  const [activeModule, setActiveModule] = useState("assistant");
  const [githubOwner, setGithubOwner] = useState("");
  const [githubRepos, setGithubRepos] = useState([]);
  const [githubLoaded, setGithubLoaded] = useState(false);
  const [githubLoading, setGithubLoading] = useState(false);
  const [githubError, setGithubError] = useState("");
  const [githubDetails, setGithubDetails] = useState(null);
  const [githubDetailsLoading, setGithubDetailsLoading] = useState(false);
  const recognition = useRef(null);
  const voiceEnabled = useRef(false);
  const bottom = useRef(null);
  const chatRequest = useRef(null);
  if (!chatRequest.current) chatRequest.current = createChatRequestGate();

  useEffect(() => {
    try {
      const storage = window.localStorage;
      if (storage.getItem(HISTORY_PREFERENCE_KEY) === "true") {
        const saved = loadHistory(storage);
        setRememberHistory(true);
        if (saved.length) setMessages(saved);
      }
    } catch {
      setMemoryNotice("Este navegador não permite salvar o histórico.");
    }
  }, []);
  useEffect(() => {
    function onStorageChange(event) {
      if (event.storageArea !== window.localStorage) return;
      if ((event.key === HISTORY_PREFERENCE_KEY && event.newValue !== "true")
          || event.key === null) {
        setRememberHistory(false);
        setMemoryNotice("Salvamento desativado em outra aba; conversa atual continua aberta.");
      }
    }
    window.addEventListener("storage", onStorageChange);
    return () => window.removeEventListener("storage", onStorageChange);
  }, []);
  useEffect(() => {
    if (!rememberHistory) return;
    try {
      const storage = window.localStorage;
      // Storage events are asynchronous. Check the persisted opt-in before
      // each write rather than allowing a stale tab to recreate history.
      if (storage.getItem(HISTORY_PREFERENCE_KEY) !== "true") {
        setRememberHistory(false);
        setMemoryNotice("Salvamento desativado; conversa atual continua aberta.");
        return;
      }
      if (!saveHistory(storage, messages)) {
        setMemoryNotice("Não foi possível salvar o histórico neste navegador.");
      }
    } catch {
      setMemoryNotice("Não foi possível salvar o histórico neste navegador.");
    }
  }, [messages, rememberHistory]);
  useEffect(() => {
    fetch(`${API}/api/health`, {credentials: "include"})
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => { setOnline(true); setAiConfigured(Boolean(data.ai_configured)); setAssistantMode(data.ai_configured ? "openai" : "local"); })
      .catch(() => { setOnline(false); setAiConfigured(false); });
  }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);
  useEffect(() => () => {
    chatRequest.current.cancel();
    cancelSpeech();
    const rec = recognition.current;
    recognition.current = null;
    try { rec?.abort(); } catch { /* Already inactive. */ }
  }, []);

  function stopDictation() {
    const rec = recognition.current;
    recognition.current = null;
    setListening(false);
    try { rec?.abort(); } catch { /* Already inactive. */ }
  }

  function switchModule(module) {
    stopDictation();
    setActiveModule(module);
  }

  function revokeHistory() {
    // Stop future saves even if the browser refuses to change its storage.
    setRememberHistory(false);
    let removed = false;
    let preferenceSaved = false;
    try {
      const storage = window.localStorage;
      // Revoke consent before clearing so other tabs can observe it first.
      try {
        storage.setItem(HISTORY_PREFERENCE_KEY, "false");
        preferenceSaved = true;
      } catch { /* Still attempt to clear existing messages. */ }
      removed = clearHistory(storage);
    } catch { /* Report each incomplete operation below. */ }
    return { removed, preferenceSaved };
  }

  function changeHistoryPreference(enabled) {
    if (!enabled) {
      const { removed, preferenceSaved } = revokeHistory();
      setMemoryNotice(!removed
        ? "O histórico pode permanecer no navegador. Limpe os dados do site."
          + (!preferenceSaved ? " A preferência também não foi salva." : "")
        : !preferenceSaved
          ? "Histórico removido, mas a preferência não foi salva. Confira ao reabrir."
          : "Histórico local removido; conversa atual continua aberta.");
      return;
    }
    try {
      const storage = window.localStorage;
      // Persist consent before saving content. Failed storage must not opt in.
      storage.setItem(HISTORY_PREFERENCE_KEY, "true");
      if (!saveHistory(storage, messages)) {
        try { storage.setItem(HISTORY_PREFERENCE_KEY, "false"); } catch { /* Report failure. */ }
        throw new Error("storage-unavailable");
      }
      setRememberHistory(true);
      setMemoryNotice("Histórico salvo somente neste navegador.");
    } catch {
      setMemoryNotice("Não foi possível mudar a configuração de memória. Confira ao reabrir.");
    }
  }

  function resetConversation() {
    stopDictation();
    setMessage("");
    chatRequest.current.cancel();
    setBusy(false);
    cancelSpeech();
    setMessages(INITIAL_MESSAGES);
    // A clear removes persisted history and revokes saving across this origin,
    // otherwise a stale open tab could restore the previous conversation.
    const { removed, preferenceSaved } = revokeHistory();
    setMemoryNotice(!removed
      ? "Conversa atual limpa. O histórico pode permanecer no navegador. Limpe os dados do site."
        + (!preferenceSaved ? " A preferência também não foi salva." : "")
      : !preferenceSaved
        ? "Conversa atual limpa e histórico removido, mas a preferência não foi salva. Confira ao reabrir."
        : "Conversa limpa; salvamento desativado neste navegador. Outras abas mantêm as mensagens visíveis.");
  }

  function exportConversation() {
    setMemoryNotice(downloadConversation(messages)
      ? "Download iniciado. O arquivo contém a conversa exibida."
      : "Não foi possível baixar a conversa neste navegador.");
  }

  function appendMessage(turn) {
    setMessages(old => [...old, turn].slice(-MAX_SAVED_MESSAGES));
  }

  function cancelResponse() {
    if (!chatRequest.current.cancel()) return;
    setBusy(false);
    appendMessage({ role: "assistant", kind: "notice", text: "Resposta cancelada." });
  }

  async function refreshGithub() {
    setGithubLoading(true);
    setGithubError("");
    try {
      const data = await getGithubRepositories(API);
      setGithubOwner(data.owner);
      setGithubRepos(data.repositories);
      setGithubLoaded(true);
      setGithubDetails(null);
    } catch (error) {
      setGithubError(error.message || "Não foi possível consultar o GitHub.");
    } finally {
      setGithubLoading(false);
    }
  }

  function openGithub() {
    switchModule("github");
    if (!githubLoaded && !githubLoading) refreshGithub();
  }

  async function inspectGithubRepo(name) {
    setGithubDetails(null);
    setGithubDetailsLoading(true);
    setGithubError("");
    try {
      setGithubDetails(await getGithubRepository(API, name));
    } catch (error) {
      setGithubError(error.message || "Não foi possível abrir o repositório.");
    } finally {
      setGithubDetailsLoading(false);
    }
  }

  function cancelSpeech() {
    try { window.speechSynthesis?.cancel(); } catch { /* Speech is optional. */ }
  }

  function toggleVoice() {
    const enabled = !voiceEnabled.current;
    // Update synchronously so even an in-flight reply sees this preference.
    voiceEnabled.current = enabled;
    setVoice(enabled);
    if (!enabled) cancelSpeech();
  }

  function speak(text) {
    if (!voiceEnabled.current || !("speechSynthesis" in window)) return;
    try {
      cancelSpeech();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "pt-BR";
      window.speechSynthesis.speak(utterance);
    } catch { /* Optional speech must not turn a text reply into an error. */ }
  }

  async function send(text = message) {
    const value = text.trim();
    if (!value || busy) return;
    stopDictation();
    const request = chatRequest.current.start();
    if (!request) return;
    const history = buildContext(messages);
    appendMessage({ role: "user", text: value });
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(`${API}/api/chat`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: value, history }), signal: request.signal
      });
      const data = await response.json().catch(() => ({}));
      if (!chatRequest.current.isCurrent(request)) return;
      if (!response.ok) {
        if (response.status === 503 && !aiConfigured) setAiConfigured(false);
        throw new Error(typeof data?.detail === "string" ? data.detail : "Não foi possível obter resposta da IA.");
      }
      // Reject malformed success payloads before rendering, saving or speaking.
      // Do not infer a local/provider mode from an incomplete response.
      if (typeof data?.reply !== "string" || !data.reply.trim()
          || (data.mode !== "local" && data.mode !== "openai")) {
        throw new Error("Resposta inválida da API local.");
      }
      const mode = data.mode;
      setAssistantMode(mode);
      setAiConfigured(mode === "openai");
      appendMessage({ role: "assistant", text: data.reply });
      speak(data.reply);
    } catch (error) {
      if (chatRequest.current.isCurrent(request)) {
        appendMessage({ role: "assistant", kind: "notice", text: error.message || "Não consegui acessar a API local. Confira se o FastAPI está rodando na porta 8765." });
      }
    } finally {
      if (chatRequest.current.finish(request)) setBusy(false);
    }
  }

  function toggleMic() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      appendMessage({ role: "assistant", kind: "notice", text: "Reconhecimento de voz indisponível neste navegador. Tente Edge ou Chrome atualizado." });
      return;
    }
    if (recognition.current) { stopDictation(); return; }
    try {
      const rec = new SpeechRecognition();
      rec.lang = "pt-BR"; rec.continuous = false; rec.interimResults = false;
      function finish() {
        if (recognition.current !== rec) return false;
        recognition.current = null;
        setListening(false);
        return true;
      }
      rec.onresult = e => {
        if (!finish()) return;
        const transcript = e.results?.[0]?.[0]?.transcript || "";
        // Dictation is a draft; send only when the user explicitly submits.
        if (transcript) setMessage(Array.from(transcript).slice(0, 4000).join(""));
      };
      rec.onerror = () => {
        if (finish()) setMemoryNotice("Não foi possível concluir o ditado neste navegador.");
      };
      rec.onend = finish;
      recognition.current = rec;
      setListening(true);
      rec.start();
    } catch {
      stopDictation();
      setMemoryNotice("Não foi possível iniciar o ditado neste navegador.");
    }
  }

  const systemStatus = !online ? "Aguardando backend" : aiConfigured ? "IA conectada" : "Modo local · sem API paga";

  return <main className="shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><Bot size={25}/></div><div><div className="brand-name">J.A.R.V.I.S.<span> DEV</span></div><div className="sub">ASSISTENTE DE DESENVOLVIMENTO</div></div></div>
      <div className={`connection ${online ? "online" : "offline"}`}>{online ? <Wifi size={15}/> : <WifiOff size={15}/>} {online && aiConfigured ? "IA CONECTADA" : online ? "MODO LOCAL · SEM CHAVE DE API" : "SERVIÇO LOCAL DESCONECTADO"}</div>
    </header>
    <section className="hero"><div><div className="eyebrow"><span className="pulse"/> SISTEMA INICIALIZADO</div><h1>Bom dia, <span>desenvolvedor.</span></h1><p>Seu centro de comando para código, projetos e automação.</p></div><div className="orb-wrap"><div className="orb"><div className="orb-core"/><div className="orb-ring ring-a"/><div className="orb-ring ring-b"/></div></div></section>
    <section className="status-grid">
      <div className="status-card"><Activity size={18}/><div><span>STATUS DO SISTEMA</span><strong>{systemStatus}</strong></div></div>
      <div className="status-card"><Code2 size={18}/><div><span>AMBIENTE</span><strong>Windows · VS Code</strong></div></div>
      <div className="status-card"><ShieldCheck size={18}/><div><span>SEGURANÇA</span><strong>Modo protegido</strong></div></div>
    </section>
    <form className="composer" onSubmit={async e => {
      e.preventDefault();
      setAccessPending(true);
      try {
        const response = await fetch(`${API}/api/session`, {
          method: "POST", credentials: "include", headers: {"Content-Type": "application/json"},
          body: JSON.stringify({token: accessToken})
        });
        setAccessStatus(response.ok ? "Acesso autorizado por 1 hora." : "Não foi possível autorizar o acesso.");
      } catch { setAccessStatus("Servidor indisponível."); }
      finally { setAccessToken(""); setAccessPending(false); }
    }}>
      <input type="password" value={accessToken} onChange={e => setAccessToken(e.target.value)} placeholder="Token de acesso remoto (se configurado)" aria-label="Token de acesso" maxLength={512}/>
      <button type="submit" disabled={accessPending || !accessToken}>Autorizar acesso</button>
      <button type="button" disabled={accessPending} onClick={async () => {
        setAccessPending(true);
        try {
          const response = await fetch(`${API}/api/session/logout`, {method: "POST", credentials: "include"});
          setAccessStatus(response.ok ? "Sessão encerrada." : "Não foi possível encerrar a sessão.");
        } catch { setAccessStatus("Servidor indisponível."); }
        finally { setAccessPending(false); }
      }}>Encerrar sessão</button>
      <span role="status">{accessStatus}</span>
    </form>
    <section className="workspace">
      <aside className="sidebar"><div className="section-label">MÓDULOS</div><button type="button" className={`nav-item ${activeModule === "assistant" ? "active" : ""}`} onClick={() => switchModule("assistant")} aria-pressed={activeModule === "assistant"}><Bot size={17}/> Assistente</button><button type="button" className={`nav-item ${activeModule === "review" ? "active" : ""}`} onClick={() => switchModule("review")} aria-pressed={activeModule === "review"}><Code2 size={17}/> Revisão de código <small>LEITURA</small></button><button type="button" className={`nav-item ${activeModule === "multi" ? "active" : ""}`} onClick={() => switchModule("multi")} aria-pressed={activeModule === "multi"}><Code2 size={17}/> Revisão múltipla <small>DIFF</small></button><button type="button" className={`nav-item ${activeModule === "github" ? "active" : ""}`} onClick={openGithub} aria-pressed={activeModule === "github"}><GitFork size={17}/> GitHub <small>LEITURA</small></button><div className="security-note"><ShieldCheck size={18}/><div><strong>Proteção ativa</strong><p>A IA conversa e orienta, mas ainda não executa comandos nem altera arquivos.</p></div></div></aside>
      {activeModule === "assistant" ? <section className="chat-panel">
        <div className="chat-head"><div className="assistant-avatar"><Bot size={20}/></div><div><strong>J.A.R.V.I.S.</strong><span>{aiConfigured ? "IA conectada · programação em português" : assistantMode === "local" ? "Modo local · respostas básicas sem cobrança" : "Assistente de programação"}</span></div><button className={`icon-button ${voice ? "selected" : ""}`} type="button" title="Ativar/desativar respostas faladas" aria-label="Respostas faladas" aria-pressed={voice} onClick={toggleVoice}><Volume2 size={18}/></button></div>
        <div className="memory-controls">
          <label><input type="checkbox" checked={rememberHistory} onChange={e => changeHistoryPreference(e.target.checked)}/> Salvar conversa neste navegador</label>
          <button type="button" onClick={resetConversation}>Limpar conversa</button>
          <button type="button" onClick={exportConversation} disabled={busy || !messages.some(item => item.role === "user" && typeof item.text === "string" && item.text.trim())}>Baixar conversa</button>
          {busy && <button type="button" onClick={cancelResponse}>Cancelar resposta</button>}
          <span role="status">{memoryNotice}</span>
        </div>
        <div className="messages">{messages.map((item, i) => <div key={i} className={`message-row ${item.role}`}><div className="message-avatar">{item.role === "assistant" ? <Bot size={16}/> : "J"}</div><div className="bubble"><div className="bubble-label">{item.role === "assistant" ? "J.A.R.V.I.S." : "VOCÊ"}</div>{item.text}</div></div>)}{busy && <div className="typing">J.A.R.V.I.S. está pensando •••</div>}<div ref={bottom}/></div>
        <form className="composer" onSubmit={e => { e.preventDefault(); send(); }}><button type="button" className={`mic-button ${listening ? "listening" : ""}`} title="Falar em português" aria-label={listening ? "Cancelar ditado" : "Ditar mensagem"} aria-pressed={listening} onClick={toggleMic}>{listening ? <MicOff size={19}/> : <Mic size={19}/>}</button><input value={message} onChange={e => { stopDictation(); setMessage(e.target.value); }} maxLength={4000} placeholder="Digite uma instrução para o J.A.R.V.I.S..." aria-label="Mensagem"/><button className="send-button" type="submit" disabled={!message.trim() || busy} aria-label="Enviar"><Send size={17}/></button></form>
        <div className="footnote">A memória considera até 12 mensagens anteriores (12 mil caracteres) e é salva neste navegador somente com sua autorização. O ditado preenche o rascunho; respostas faladas começam desativadas. Os recursos de voz do navegador podem usar serviços externos. Não envie senhas, tokens ou chaves secretas no chat.</div>
      </section> : activeModule === "review" ? <CodeReviewPanel api={API}/> : activeModule === "multi" ? <MultiReviewPanel api={API}/> : <section className="github-panel">
        <header className="github-head">
          <div><h2>Projetos do GitHub</h2><p>Repositórios públicos de {githubOwner || "usuário configurado"} — consulta somente para leitura.</p></div>
          <button type="button" onClick={refreshGithub} disabled={githubLoading}>{githubLoading ? "Consultando..." : "Atualizar"}</button>
        </header>
        {githubError && <p className="github-error" role="alert">{githubError} Em acesso remoto, autorize a sessão na aba Assistente.</p>}
        {!githubLoading && githubLoaded && githubRepos.length === 0 && <p className="github-note">Nenhum repositório público encontrado.</p>}
        <div className="github-list" aria-label="Lista de repositórios públicos">
          {githubRepos.map(item => <button type="button" key={item.name} className={`github-repo ${githubDetails?.name === item.name ? "selected" : ""}`} onClick={() => inspectGithubRepo(item.name)} disabled={githubDetailsLoading}>
            <strong>{item.name}</strong>
            <span>{item.description || "Sem descrição"}</span>
            <small>{item.language || "Linguagem não informada"}</small>
          </button>)}
        </div>
        {githubDetailsLoading && <p className="github-note">Abrindo detalhes do repositório...</p>}
        {githubDetails && <article className="github-details">
          <h3>{githubDetails.name}</h3>
          <p>{githubDetails.description || "Sem descrição."}</p>
          <a href={githubDetails.html_url} target="_blank" rel="noopener noreferrer">Abrir repositório no GitHub</a>
          {githubDetails.codax_profile && <section className="codax-repo-profile">
            <h4>Perfil de revisão do Codax</h4>
            <p><strong>Tipo:</strong> {githubDetails.codax_profile.project_kind}</p>
            <h4>Arquivos principais</h4>
            <ul>{githubDetails.codax_profile.entry_points.map(item => <li key={item}><code>{item}</code></li>)}</ul>
            <h4>Comandos de teste (apenas referência, não são executados)</h4>
            <ul>{githubDetails.codax_profile.test_commands.map(item => <li key={item}><code>{item}</code></li>)}</ul>
            <h4>Pontos de atenção na revisão</h4>
            <ul>{githubDetails.codax_profile.review_focus.map(item => <li key={item}>{item}</li>)}</ul>
            <p className="github-note">Memória, leitura GitHub, revisão heurística e análise opcional com IA são fornecidas pelo Codax, não por este repositório. O Codax nunca executa os comandos acima.</p>
          </section>}
          <h4>Prévia do README (texto)</h4>
          {githubDetails.readme_preview ? <pre>{githubDetails.readme_preview}</pre> : <p>Este repositório não tem um README disponível para prévia.</p>}
          {githubDetails.readme_truncated && <p>Prévia limitada a 8 KB. Consulte o arquivo completo no GitHub.</p>}
        </article>}
        <p className="github-note">Esta integração não modifica arquivos, branches, issues ou pull requests. Não acessa repositórios privados.</p>
      </section>}
    </section>
    <footer>J.A.R.V.I.S. DEV <span>v0.3.0 · MODO LOCAL + IA OPCIONAL</span></footer>
  </main>;
}
