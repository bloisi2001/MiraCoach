"use strict";
const tela = document.getElementById("tela"), recado = document.getElementById("recado");
let E = null, conversa = [], some = 0, erroIA = "", pensando = "";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const n = (v, u = "") => (v === null || v === undefined ? "–" : String(v).replace(".", ",") + u);
const quando = (t) => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const avisar = (t) => { recado.textContent = t; recado.classList.add("on"); clearTimeout(some); some = setTimeout(() => recado.classList.remove("on"), 6000); };
async function api(rota, corpo) {
  const r = await fetch("/coach/api/" + rota, corpo === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json", "X-MiraCoach": "1" }, body: JSON.stringify(corpo) });
  const j = await r.json(); if (!r.ok) throw new Error(j.erro || "Algo deu errado."); return j;
}
function jogar(codigo) { sessionStorage.setItem("review-play", codigo); location.assign("/aim"); } // o trainer abre o treino com este código
const btn = (c, t = "Jogar", cl = "leve") => `<button class="${cl}" data-jogar="${esc(c)}">${esc(t)}</button>`;

const telas = {
  hoje() {
    const p = E.plano, prox = p.itens.find((i) => i.feitas < i.vezes), total = p.itens.reduce((a, i) => a + i.vezes, 0), feitas = p.itens.reduce((a, i) => a + i.feitas, 0);
    return `${E.motor.modo === "web" || E.motor.aviso ? `<div class="motor"><p>${esc(E.motor.texto)}${E.motor.modo === "web" ? ` <span class="calmo">Até lá, as rodadas usam o motor antigo do trainer.</span>` : ""}</p><a class="botao leve" href="#ajustes">Resolver</a></div>` : ""}
    <div class="abertura"><div><h1>${esc(prox ? p.titulo : "Treino de hoje feito")}</h1><p>${esc(prox ? p.porque : "Agora jogue uma partida e importe depois para ver se melhorou.")}</p>
      <div class="acoes">${prox ? btn(prox.codigo, feitas ? "Continuar treino" : "Começar", "") : `<a class="botao" href="#partidas">Ver partidas</a>`}<span class="calmo">${feitas} de ${total} rodadas</span></div></div>
      <ol class="lista">${p.itens.map((i) => `<li class="${i.feitas >= i.vezes ? "feito" : ""}"><div><h3>${esc(i.nome)}</h3><span class="calmo pequeno">${esc(i.motivo[0].toUpperCase() + i.motivo.slice(1))}</span></div><span class="pinos" role="img" aria-label="${i.feitas} de ${i.vezes}">${Array.from({ length: i.vezes }, (_, k) => `<i class="${k < i.feitas ? "on" : ""}"></i>`).join("")}</span>${btn(i.codigo)}</li>`).join("")}</ol></div>
    <section><h2>Últimas rodadas</h2>${E.rodadas.length ? `<div class="rodadas">${E.rodadas.slice(0, 6).map((r) => `<div><span class="calmo">${quando(r.em)}</span><span>${esc(r.nome)}</span><span class="calmo">${esc(r.dica)}</span></div>`).join("")}</div>` : `<p class="vazio">As rodadas do trainer aparecem aqui assim que você terminar a primeira.</p>`}</section>`;
  },
  habilidades() {
    const hs = Object.values(E.notas.habilidades), ev = E.evolucao;
    return `<h1>Habilidades</h1><p class="calmo">Cada número é uma porcentagem medida no trainer nos últimos 14 dias. O risco branco é a meta inicial do MiraCoach, não a média de outros jogadores.</p>
    <section>${hs.map((h) => `<div class="hab"><div><h3>${esc(h.nome)}</h3><span class="calmo pequeno">${esc(h.mede)}</span></div><div class="trilho" role="img" aria-label="${n(h.valor, "%")}, meta ${h.meta}%">${h.valor !== null ? `<i class="${h.valor >= h.meta ? "ok" : ""}" style="width:${Math.min(100, h.valor)}%"></i>` : ""}<b style="left:${h.meta}%"></b></div><span class="valor">${h.valor === null ? "–" : Math.round(h.valor) + "%"}</span><span class="calmo pequeno">${h.valor === null ? "sem dados" : `confiança ${esc(h.confianca)}<br>${h.amostra} ${esc(h.unidade)}`}</span></div>`).join("")}</section>
    ${E.notas.abateMs ? `<section><h2>Tempo até matar</h2><p class="valor">${E.notas.abateMs} ms</p></section>` : ""}
    <section><h2>Dia a dia</h2>${ev.length > 1 ? `<div class="rolar"><table><thead><tr><th>Dia</th>${hs.map((h) => `<th>${esc(h.nome)}</th>`).join("")}</tr></thead><tbody>${ev.slice().reverse().map((d) => `<tr><td>${new Date(d.em).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</td>${hs.map((h) => `<td>${d.valores[h.id] === null ? "–" : Math.round(d.valores[h.id]) + "%"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<p class="vazio">Treine em dois dias diferentes para comparar.</p>`}</section>`;
  },
  partidas() {
    const r = E.resumo, semId = !E.config.riotId, semChave = !E.config.temHenrik, falta = semId || semChave;
    const passo = (ok, t, d) => `<li class="${ok ? "feito" : ""}"><div><h3>${t}</h3><span class="calmo pequeno">${d}</span></div><span class="${ok ? "v" : "d"}">${ok ? "feito" : "falta"}</span></li>`;
    const ajuda = `${E.erroImportar ? `<div class="motor" role="alert" style="margin:28px 0 0"><p><strong>A importação falhou.</strong> ${esc(E.erroImportar)}</p><a class="botao leve" href="#ajustes">Abrir Ajustes</a></div>` : ""}${falta ? `<section><h2>Para ver suas partidas</h2><ol class="lista" style="max-width:720px">${passo(!semId, "Riot ID", semId ? "Nome#TAG" : esc(E.config.riotId))}${passo(!semChave, "Chave do HenrikDev", "É ela que dá acesso ao histórico. É gratuita: entre no <a href='https://discord.com/invite/X3GaVkX2YN' target='_blank'>Discord do HenrikDev</a>, verifique-se e peça a VALORANT (Basic Key) no canal #get-a-key.")}</ol></section>` : ""}`;
    const topo = `<div class="abertura" style="grid-template-columns:1fr auto;align-items:end"><div><h1>Partidas</h1><p class="calmo">${E.importadoEm ? `Atualizado em ${quando(E.importadoEm)}.` : "Importe suas partidas competitivas para achar onde você perde duelos."}</p></div>${falta ? `<a class="botao" href="#ajustes">Conectar conta</a>` : `<button data-acao="importar">Importar partidas</button>`}</div>${ajuda}`;
    if (!r) return topo;
    const tab = (t, l) => `<div><h2>${t}</h2><div class="rolar"><table><thead><tr><th></th><th>Partidas</th><th>Vitórias</th><th>K/D</th></tr></thead><tbody>${l.slice(0, 6).map((m) => `<tr><td>${esc(m.nome)}</td><td>${m.partidas}</td><td>${n(m.vitoria, "%")}</td><td>${n(m.kd)}</td></tr>`).join("")}</tbody></table></div></div>`;
    const d = { curta: "Até 10 m", media: "10 a 25 m", longa: "Mais de 25 m" };
    return `${topo}<section><dl class="numeros">${[["Partidas", r.partidas], ["Vitórias", n(r.vitoria, "%")], ["K/D", n(r.kd)], ["ADR", n(r.adr)], ["ACS", n(r.acs)], ["Tiros na cabeça", n(r.hs, "%")], ["KAST", n(r.kast, "%")], ["Primeiras kills", r.fk], ["Primeiras mortes", r.fd], ["Mortes trocadas", n(r.trocado, "%")]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl></section>
    <section class="duas">${tab("Mapas", r.mapas)}${tab("Agentes", r.agentes)}</section>
    <section class="duas"><div><h2>Duelos por distância</h2><div class="rolar"><table><thead><tr><th></th><th>Duelos</th><th>Vencidos</th></tr></thead><tbody>${Object.entries(d).map(([k, t]) => `<tr><td>${t}</td><td>${r.dist[k].total}</td><td>${n(r.dist[k].pct, "%")}</td></tr>`).join("")}</tbody></table></div></div><div><h2>Kills por arma</h2><div class="rolar"><table><thead><tr><th></th><th>Kills</th></tr></thead><tbody>${r.armas.map((a) => `<tr><td>${esc(a.nome)}</td><td>${a.kills}</td></tr>`).join("")}</tbody></table></div></div></section>
    <section><h2>Últimas partidas</h2><div class="rolar"><table><thead><tr><th>Data</th><th>Mapa</th><th>Agente</th><th>Placar</th><th>K / D / A</th><th>ADR</th><th>Cabeça</th><th>KAST</th></tr></thead><tbody>${E.partidas.map((m) => `<tr><td>${quando(m.em)}</td><td>${esc(m.mapa)}</td><td>${esc(m.agente)}</td><td class="${m.venceu ? "v" : "d"}">${esc(m.placar)} ${m.venceu ? "vitória" : "derrota"}</td><td>${m.kills} / ${m.deaths} / ${m.assists}</td><td>${Math.round(m.dano / m.rounds)}</td><td>${Math.round((m.hs / Math.max(1, m.hs + m.bs + m.ls)) * 100)}%</td><td>${Math.round((m.kast / m.rounds) * 100)}%</td></tr>`).join("")}</tbody></table></div></section>`;
  },
  coach() {
    const r = E.relatorio, ach = Object.fromEntries(E.achados.map((a) => [a.id, a])), pode = E.config.temGemini && E.config.adulto;
    const bloco = (p) => { const a = ach[p.achadoId]; if (!a) return ""; return `<article class="achado"><h3>${esc(a.titulo)}</h3><span class="estado ${a.estado === "confirmado" ? "confirmado" : ""}">${esc(a.estado)}, confiança ${esc(a.confianca)}</span><div class="corpo"><p>${esc(p.porQue)}</p><p>${esc(p.comoCorrigir)}</p>
      <details><summary class="calmo">De onde veio</summary><ul>${a.evidencias.map((e) => `<li>${esc(e.nome)}: ${n(e.valor, e.unidade)}${e.referencia ? `, referência ${n(e.referencia, e.unidade)}` : ""}${e.amostra ? ` (${e.amostra} ${esc(e.de)})` : ""}</li>`).join("")}</ul></details>
      ${p.treinoIds.length ? `<div class="botoes">${p.treinoIds.map((t) => btn(t, E.treinos[t])).join("")}</div>` : ""}</div></article>`; };
    return `<div class="abertura" style="grid-template-columns:1fr auto;align-items:end"><div><h1>Coach</h1><p>${esc(r.resumo)}</p></div>${pode ? `<button data-acao="analisar" ${E.relatorioAtual || pensando ? "disabled" : ""}>${pensando === "analise" ? "Analisando" : E.relatorioAtual ? "Análise em dia" : "Analisar com Gemini"}</button>` : `<a class="botao leve" href="#ajustes">Ligar o Gemini</a>`}</div>
    ${pensando ? `<div class="motor" role="status" style="margin:28px 0 0"><p>O Gemini está escrevendo. Pode levar até 3 minutos.</p></div>` : erroIA ? `<div class="motor" role="alert" style="margin:28px 0 0"><p><strong>Não deu certo.</strong> ${esc(erroIA)}</p></div>` : ""}
    <section>${r.prioridades.map(bloco).join("") || `<p class="vazio">Ainda não há nada para corrigir. Termine a avaliação na tela Hoje.</p>`}<p class="calmo pequeno" style="margin-top:16px">${r.modelo ? `Texto escrito pelo ${esc(r.modelo)} com os seus números${E.relatorioAtual ? "." : ". Há dados mais novos: analise de novo."}` : "Texto das regras do MiraCoach, sem IA."} ${esc(r.proximoPasso)}</p></section>
    ${pode ? `<section><h2>Pergunte sobre o seu jogo</h2><form data-form="pergunta"><div class="linha"><input name="pergunta" maxlength="400" aria-label="Sua pergunta" placeholder="Por que perco duelos de longe?" required><button ${pensando ? "disabled" : ""}>${pensando === "pergunta" ? "Pensando" : "Perguntar"}</button></div></form>${conversa.map((c) => `<div class="resposta"><strong>${esc(c.p)}</strong>\n${esc(c.r)}${c.t.length ? `<div class="botoes" style="display:flex;gap:10px;margin-top:12px">${c.t.map((t) => btn(t, E.treinos[t])).join("")}</div>` : ""}</div>`).join("")}</section>` : ""}`;
  },
  ajustes() {
    const c = E.config, reg = { br: "Brasil", latam: "América Latina", na: "América do Norte", eu: "Europa", ap: "Ásia-Pacífico", kr: "Coreia" };
    return `<h1>Ajustes</h1><section><h2>Conta e chaves</h2><form data-form="config">
      <label>Riot ID<input name="riotId" value="${esc(c.riotId)}" placeholder="Nome#TAG" autocomplete="off" spellcheck="false"></label>
      <label>Região<select name="regiao">${Object.entries(reg).map(([k, v]) => `<option value="${k}" ${k === c.regiao ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label>Chave do HenrikDev<small>Obrigatória para ver suas partidas. É gratuita: peça a VALORANT (Basic Key) no canal #get-a-key do <a href="https://discord.com/invite/X3GaVkX2YN" target="_blank">Discord do HenrikDev</a>.</small><input name="henrik" type="password" autocomplete="off" placeholder="${c.temHenrik ? "Chave salva. Escreva para trocar." : "HDEV-..."}"></label>
      <label>Chave do Gemini<small>Para o coach explicar seus dados. Crie em aistudio.google.com. No plano grátis, o Google pode usar o que é enviado para melhorar os produtos dele. Seu Riot ID não é enviado.</small><input name="gemini" type="password" autocomplete="off" placeholder="${c.temGemini ? "Chave salva. Escreva para trocar." : "Cole a chave aqui"}"></label>
      <label class="marcar"><input type="checkbox" name="adulto" ${c.adulto ? "checked" : ""}><span>Tenho 18 anos ou mais. O Google exige isso para usar o Gemini.</span></label>
      <div><button>Salvar</button></div><p class="calmo pequeno">${c.cifra ? "As chaves ficam cifradas neste computador." : "Este sistema não tem cofre de chaves, então elas valem só até fechar o app."}</p></form></section>
    <section><h2>Motor 3D</h2><p>${esc(E.motor.texto)}</p>${E.motor.pasta ? `<p class="calmo pequeno">${esc(E.motor.pasta)}</p>` : ""}<p style="margin-top:16px"><button class="leve" data-acao="motor">Escolher pasta do openVaim</button></p></section>
    <section><h2>Seus dados</h2><p>${E.totalRodadas} rodadas e ${E.resumo?.partidas || 0} partidas guardadas neste computador.</p><p style="margin-top:16px"><button class="perigo" data-acao="apagar">Apagar tudo</button></p></section>
    <section><p class="calmo pequeno">MiraCoach é um projeto de fã, feito sobre o openVaim, de unkwsr. A Riot Games não endossa nem patrocina este projeto.</p></section>`;
  },
};
function desenhar() {
  const qual = telas[location.hash.slice(1)] ? location.hash.slice(1) : "hoje";
  for (const a of document.querySelectorAll("nav a")) a.getAttribute("href") === "#" + qual ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  if (E) tela.innerHTML = telas[qual]();
}
async function carregar() { try { E = await api("estado"); desenhar(); } catch (e) { tela.innerHTML = `<p class="vazio">Não consegui abrir seus dados. ${esc(e.message)}</p>`; } }
async function ocupado(b, texto, f) { const antes = b.textContent; b.disabled = true; b.textContent = texto; try { await f(); } catch (e) { avisar(e.message); } finally { b.disabled = false; b.textContent = antes; } }
async function importar() {
  try { const r = await api("importar", {}); avisar((r.novas ? `${r.novas} partidas novas.` : "Nenhuma partida nova.") + (r.fila === "unrated" ? " Não achei ranqueadas recentes, então usei as sem classificação." : "")); }
  finally { await carregar(); }
}
async function usarIA(qual, f) {
  if (pensando) return; pensando = qual; erroIA = ""; if (location.hash === "#coach") desenhar();
  try { await f(); } catch (e) { erroIA = e.message; avisar(e.message); } finally { pensando = ""; if (location.hash === "#coach") desenhar(); }
}
let confirmar = 0;
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("button"); if (!b) return;
  if (b.dataset.jogar) return jogar(b.dataset.jogar);
  const a = b.dataset.acao;
  if (a === "importar") ocupado(b, "Importando", importar);
  if (a === "analisar") usarIA("analise", async () => { await api("analisar", {}); E = await api("estado"); });
  if (a === "motor") ocupado(b, "Escolhendo", async () => { const r = await api("motor", {}); if (r.cancelado) return; await carregar(); avisar("Motor encontrado. Feche e abra o MiraCoach para usar."); });
  if (a === "apagar") { if (Date.now() - confirmar > 5000) { confirmar = Date.now(); b.textContent = "Clique de novo para apagar"; setTimeout(() => { if (b.isConnected) b.textContent = "Apagar tudo"; }, 5000); return; } ocupado(b, "Apagando", async () => { await api("apagar", {}); conversa = []; await carregar(); avisar("Seus dados foram apagados."); }); }
});
document.addEventListener("submit", (ev) => {
  ev.preventDefault(); const f = ev.target, b = f.querySelector("button"), d = new FormData(f);
  if (f.dataset.form === "config") ocupado(b, "Salvando", async () => { const c = { riotId: d.get("riotId"), regiao: d.get("regiao"), adulto: d.get("adulto") === "on" }; for (const k of ["henrik", "gemini"]) if (d.get(k)) c[k] = d.get(k); const n = await api("config", c), primeira = n.riotId && n.temHenrik && (!E.resumo || n.riotId !== E.config.riotId);
    await carregar(); if (!primeira) return avisar(n.riotId && !n.temHenrik ? "Salvo. Falta a chave do HenrikDev para ver as partidas." : "Ajustes salvos.");
    avisar("Salvo. Importando suas partidas."); location.hash = "partidas"; await importar(); });
  if (f.dataset.form === "pergunta") { const p = d.get("pergunta"); usarIA("pergunta", async () => { const r = await api("perguntar", { pergunta: p }); conversa.unshift({ p, r: r.resposta, t: r.treinoIds }); }); }
});
addEventListener("hashchange", () => { desenhar(); scrollTo(0, 0); tela.focus({ preventScroll: true }); });
carregar();
