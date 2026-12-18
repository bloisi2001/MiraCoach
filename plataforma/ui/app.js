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
const fundo = (u) => `style="background-image:url('${u}')"`;
const AGENTE_PADRAO = "Jett";
const meuAgente = (i = 0) => E.resumo?.agentes[i]?.nome || E.resumo?.agentes[0]?.nome || AGENTE_PADRAO;
const meuElo = () => img.elo(E.partidas.find((m) => img.elo(m.rank))?.rank);
const meuMapa = () => E.resumo?.mapas[0]?.nome || "Ascent";
const faixa = (mapa, agente, dentro) => `<header class="faixa"><div class="palco" ${fundo(img.mapa(mapa))}></div><img class="agente" src="${img.agente(agente)}" alt=""><div>${dentro}</div></header>`;
const trilho = (v, meta, ok) => `<div class="trilho">${v === null ? "" : `<i class="${ok ? "ok" : ""}" style="width:${Math.max(0, Math.min(100, v))}%"></i>`}<b style="left:${meta}%"></b></div>`;

function radar(hs) {
  const c = 200, R = 138, pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / hs.length; return [c + Math.cos(a) * R * v, c + Math.sin(a) * R * v]; }, pol = (f) => hs.map((h, i) => pt(i, f(h)).map((x) => x.toFixed(1)).join(",")).join(" ");
  return `<svg class="radar" viewBox="-70 0 540 400" role="img" aria-label="Suas habilidades comparadas com as metas">${[0.25, 0.5, 0.75, 1].map((v) => `<polygon points="${pol(() => v)}" fill="${v === 1 ? "#10131a" : "none"}" stroke="#272d39"/>`).join("")}
    <polygon points="${pol((h) => h.meta / 100)}" fill="none" stroke="#f4f5f7" stroke-width="1.5" stroke-dasharray="5 5"/><polygon points="${pol((h) => Math.max(0, h.valor || 0) / 100)}" fill="#ff465540" stroke="#ff4655" stroke-width="3"/>
    ${hs.map((h, i) => { const [x, y] = pt(i, 1.12); return `<text x="${x}" y="${y + 5}" text-anchor="${Math.abs(x - c) < 12 ? "middle" : x > c ? "start" : "end"}">${esc(h.nome)}</text>`; }).join("")}</svg>`;
}

const telas = {
  hoje() {
    const p = E.plano, prox = p.itens.find((i) => i.feitas < i.vezes), total = p.itens.reduce((a, i) => a + i.vezes, 0), feitas = p.itens.reduce((a, i) => a + i.feitas, 0);
    return `<div class="lobby"><div class="palco" ${fundo(img.treino((prox || p.itens[0]).nome))}></div><img class="agente" src="${img.agente(meuAgente())}" alt="">
      <div class="lado"><div><h2>Treino de hoje</h2><p class="calmo sub">Escolha um treino para jogar</p><ol class="treinos">${p.itens.map((i) => `<li style="display:contents"><button class="treino ${i === prox ? "on" : ""} ${i.feitas >= i.vezes ? "feito" : ""}" data-jogar="${esc(i.codigo)}" ${fundo(img.treino(i.nome))}><span><h3>${esc(i.nome)}</h3><small>${esc(i.motivo[0].toUpperCase() + i.motivo.slice(1))}</small><span class="pinos" role="img" aria-label="${i.feitas} de ${i.vezes} rodadas">${Array.from({ length: i.vezes }, (_, k) => `<i class="${k < i.feitas ? "on" : ""}"></i>`).join("")}</span></span></button></li>`).join("")}</ol></div></div>
      <div class="chamada">${E.motor.modo === "web" || E.motor.aviso ? `<div class="aviso"><p>${esc(E.motor.texto)}</p><a class="botao leve" href="#ajustes">Resolver</a></div>` : ""}
        <h1>${esc(prox ? p.titulo : "Treino feito")}</h1><p>${esc(prox ? p.porque : "Agora jogue uma partida e importe depois para ver se melhorou.")}</p>
        <div class="acao">${prox ? btn(prox.codigo, feitas ? "Continuar" : "Começar", "grande") : `<a class="botao grande" href="#partidas">Ver partidas</a>`}<span><span class="num">${feitas}/${total}</span> <span class="calmo">rodadas</span></span></div></div></div>
    <div class="corpo"><section><h2>Últimas rodadas</h2>${E.rodadas.length ? E.rodadas.slice(0, 6).map((r) => `<div class="rodada"><div class="foto" ${fundo(img.treino(r.nome))}></div><h3>${esc(r.nome)}</h3><span class="calmo">${esc(r.dica)}</span><span class="calmo peq">${quando(r.em)}</span></div>`).join("") : `<p class="vazio">As rodadas aparecem aqui assim que você terminar a primeira.</p>`}</section></div>`;
  },
  habilidades() {
    const hs = Object.values(E.notas.habilidades), ev = E.evolucao;
    return `${faixa("Abyss", meuAgente(1), `<div><h1>Habilidades</h1><p>Medidas no trainer nos últimos 14 dias. A marca branca é a meta inicial do MiraCoach, não a média de outros jogadores.</p></div>`)}
    <div class="corpo"><section class="perfil">${radar(hs)}<div>${hs.map((h) => `<div class="hab"><div><h3>${esc(h.nome)}</h3><p class="calmo">${esc(h.mede[0].toUpperCase() + h.mede.slice(1))}. ${h.valor === null ? "Sem dados ainda." : `Confiança ${esc(h.confianca)}, ${h.amostra} ${esc(h.unidade)}.`}</p></div><span class="num">${h.valor === null ? "–" : Math.round(h.valor) + "%"}</span>${trilho(h.valor, h.meta, h.valor >= h.meta)}</div>`).join("")}</div></section>
    <section><h2>Dia a dia</h2>${ev.length > 1 ? `<div class="rolar"><table><thead><tr><th>Dia</th>${hs.map((h) => `<th>${esc(h.nome)}</th>`).join("")}</tr></thead><tbody>${ev.slice().reverse().map((d) => `<tr><td>${new Date(d.em).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</td>${hs.map((h) => { const v = d.valores[h.id]; return `<td class="${v === null ? "" : v >= h.meta ? "v" : ""}">${v === null ? "–" : Math.round(v) + "%"}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>` : `<p class="vazio">Treine em dois dias diferentes para comparar.</p>`}${E.notas.abateMs ? `<p class="calmo" style="margin-top:18px">Seu tempo médio até matar é de ${E.notas.abateMs} ms.</p>` : ""}</section></div>`;
  },
  partidas() {
    const r = E.resumo, semId = !E.config.riotId, semChave = !E.config.temHenrik, falta = semId || semChave, elo = meuElo();
    const passo = (ok, t, d) => `<li class="${ok ? "ok" : ""}"><div><h3>${t}</h3><p>${d}</p></div><span class="${ok ? "v" : "d"}">${ok ? "Feito" : "Falta"}</span></li>`;
    const topo = faixa(meuMapa(), meuAgente(), `${elo ? `<img class="elo" src="${elo.src}" alt="">` : ""}<div><h1>${esc(E.config.riotId.split("#")[0] || "Partidas")}</h1><p>${[elo && elo.nome, E.importadoEm ? `Atualizado em ${quando(E.importadoEm)}` : "Importe suas partidas para achar onde você perde duelos"].filter(Boolean).join(" · ")}</p></div><div class="acoes">${falta ? `<a class="botao" href="#ajustes">Conectar conta</a>` : `<button data-acao="importar">Importar partidas</button>`}</div>`);
    const ajuda = `${E.erroImportar ? `<section><div class="aviso" role="alert"><p><strong>A importação falhou.</strong> ${esc(E.erroImportar)}</p><a class="botao leve" href="#ajustes">Abrir Ajustes</a></div></section>` : ""}${falta ? `<section><h2>Para ver suas partidas</h2><ol class="passos">${passo(!semId, "Riot ID", semId ? "No formato Nome#TAG." : esc(E.config.riotId))}${passo(!semChave, "Chave do HenrikDev", "É ela que dá acesso ao histórico. É gratuita: entre no <a href='https://discord.com/invite/X3GaVkX2YN' target='_blank'>Discord do HenrikDev</a>, verifique-se e peça a VALORANT (Basic Key) no canal #get-a-key.")}</ol></section>` : ""}`;
    if (!r) return `${topo}<div class="corpo">${ajuda || `<p class="vazio">Nenhuma partida importada ainda.</p>`}</div>`;
    const d = { curta: "Até 10 m", media: "10 a 25 m", longa: "Mais de 25 m" }, linha = (m) => `<p><span>${m.partidas} ${m.partidas === 1 ? "partida" : "partidas"}</span><span class="${m.vitoria >= 50 ? "v" : "d"}">${Math.round(m.vitoria)}% vitórias</span><span>${n(m.kd)} K/D</span></p>`;
    return `${topo}<div class="corpo">${ajuda}<section><dl class="numeros">${[["Vitórias", Math.round(r.vitoria) + "%"], ["K/D", n(r.kd)], ["ADR", Math.round(r.adr)], ["ACS", Math.round(r.acs)], ["Na cabeça", Math.round(r.hs || 0) + "%"], ["KAST", Math.round(r.kast) + "%"], ["Primeiras kills", r.fk], ["Primeiras mortes", r.fd], ["Mortes trocadas", Math.round(r.trocado || 0) + "%"]].map(([a, b]) => `<div><dt>${a}</dt><dd class="num">${b}</dd></div>`).join("")}</dl></section>
    <section><h2>Últimas partidas</h2>${E.partidas.slice(0, 10).map((m) => `<article class="partida ${m.venceu ? "" : "perdeu"}"><div class="foto" ${fundo(img.mapa(m.mapa))}><h3>${esc(m.mapa)}</h3><small>${quando(m.em)}</small></div><img src="${img.rosto(m.agente)}" alt=""><h3>${esc(m.agente)}</h3><div><span class="num ${m.venceu ? "v" : "d"}" style="display:block">${esc(m.placar)}</span><small>${m.venceu ? "Vitória" : "Derrota"}</small></div><span><b class="num">${m.kills}/${m.deaths}/${m.assists}</b><small>K/D/A</small></span><span><b class="num">${Math.round(m.dano / m.rounds)}</b><small>ADR</small></span><span><b class="num">${Math.round((m.hs / Math.max(1, m.hs + m.bs + m.ls)) * 100)}%</b><small>Cabeça</small></span><span><b class="num">${Math.round((m.kast / m.rounds) * 100)}%</b><small>KAST</small></span></article>`).join("")}</section>
    <section><h2>Agentes</h2><div class="cartas">${r.agentes.slice(0, 6).map((m) => `<div class="carta"><img src="${img.agente(m.nome)}" alt=""><div><h3>${esc(m.nome)}</h3>${linha(m)}</div></div>`).join("")}</div></section>
    <section><h2>Mapas</h2><div class="cartas">${r.mapas.slice(0, 8).map((m) => `<div class="carta mapa" ${fundo(img.mapa(m.nome))}><div><h3>${esc(m.nome)}</h3>${linha(m)}</div></div>`).join("")}</div></section>
    <section class="duas"><div><h2>Armas</h2>${r.armas.map((a) => `<div class="arma">${img.arma(a.nome) ? `<img src="${img.arma(a.nome)}" alt="">` : "<span></span>"}<h3>${esc(a.nome)}</h3><span><span class="num">${a.kills}</span> <span class="calmo">kills</span></span></div>`).join("")}</div>
      <div><h2>Duelos por distância</h2>${Object.entries(d).map(([k, t]) => { const x = r.dist[k]; return `<div class="dist"><div><h3>${t}</h3><span class="calmo">${x.ganhos} vencidos de ${x.total}</span></div><span class="num">${x.pct === null ? "–" : Math.round(x.pct) + "%"}</span>${trilho(x.pct, 50, x.pct >= 50)}</div>`; }).join("")}</div></section></div>`;
  },
  coach() {
    const r = E.relatorio, ach = Object.fromEntries(E.achados.map((a) => [a.id, a])), pode = E.config.temGemini && E.config.adulto;
    const bloco = (p) => { const a = ach[p.achadoId]; if (!a) return ""; return `<article class="achado"><div class="foto" ${fundo(a.mapa ? img.mapa(a.mapa) : img.treino(E.treinos[p.treinoIds[0]] || meuMapa()))}></div><div><span class="estado ${a.estado === "confirmado" ? "sim" : ""}">${esc(a.estado[0].toUpperCase() + a.estado.slice(1))}, confiança ${esc(a.confianca)}</span><h3>${esc(a.titulo)}</h3><p class="fazer">${esc(p.comoCorrigir)}</p><p class="calmo">${esc(p.porQue)}</p>
      <details><summary>De onde veio</summary><ul>${a.evidencias.map((e) => `<li>${esc(e.nome)}: ${n(e.valor, e.unidade)}${e.referencia ? `, referência ${n(e.referencia, e.unidade)}` : ""}${e.amostra ? ` (${e.amostra} ${esc(e.de)})` : ""}</li>`).join("")}</ul></details>
      ${p.treinoIds.length ? `<div class="botoes">${p.treinoIds.map((t, i) => btn(t, E.treinos[t], i ? "leve" : "")).join("")}</div>` : ""}</div></article>`; };
    return `${faixa("Haven", "Brimstone", `<div><h1>Coach</h1><p>${esc(r.resumo)}</p></div><div class="acoes">${pode ? `<button data-acao="analisar" ${E.relatorioAtual || pensando ? "disabled" : ""}>${pensando === "analise" ? "Analisando" : E.relatorioAtual ? "Análise em dia" : "Analisar com Gemini"}</button>` : `<a class="botao leve" href="#ajustes">Ligar o Gemini</a>`}</div>`)}
    <div class="corpo">${pensando ? `<section><div class="aviso" role="status"><p>O Gemini está escrevendo. Pode levar até 3 minutos.</p></div></section>` : erroIA ? `<section><div class="aviso" role="alert"><p><strong>Não deu certo.</strong> ${esc(erroIA)}</p></div></section>` : ""}
    <section>${r.prioridades.map(bloco).join("") || `<p class="vazio">Ainda não há nada para corrigir. Termine a avaliação na tela Hoje.</p>`}<p class="calmo" style="margin-top:18px">${esc(r.proximoPasso)} ${r.modelo ? `Texto escrito pelo ${esc(r.modelo)} com os seus números${E.relatorioAtual ? "." : ". Há dados mais novos: analise de novo."}` : "Texto das regras do MiraCoach, sem IA."}</p></section>
    ${pode ? `<section><h2>Pergunte sobre o seu jogo</h2><form data-form="pergunta"><div class="linha"><input name="pergunta" maxlength="400" aria-label="Sua pergunta" placeholder="Por que perco duelos de longe?" required><button ${pensando ? "disabled" : ""}>${pensando === "pergunta" ? "Pensando" : "Perguntar"}</button></div></form>${conversa.map((c) => `<div class="fala"><img src="${img.rosto("Brimstone")}" alt=""><div><h3>${esc(c.p)}</h3><p>${esc(c.r)}</p>${c.t.length ? `<div class="botoes">${c.t.map((t) => btn(t, E.treinos[t])).join("")}</div>` : ""}</div></div>`).join("")}</section>` : ""}</div>`;
  },
  ajustes() {
    const c = E.config, reg = { br: "Brasil", latam: "América Latina", na: "América do Norte", eu: "Europa", ap: "Ásia-Pacífico", kr: "Coreia" };
    return `${faixa("Icebox", "Killjoy", `<div><h1>Ajustes</h1></div>`)}<div class="corpo ajustes"><section><h2>Conta e chaves</h2><form data-form="config">
      <label>Riot ID<input name="riotId" value="${esc(c.riotId)}" placeholder="Nome#TAG" autocomplete="off" spellcheck="false"></label>
      <label>Região<select name="regiao">${Object.entries(reg).map(([k, v]) => `<option value="${k}" ${k === c.regiao ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label>Chave do HenrikDev<small>Obrigatória para ver suas partidas. É gratuita: peça a VALORANT (Basic Key) no canal #get-a-key do <a href="https://discord.com/invite/X3GaVkX2YN" target="_blank">Discord do HenrikDev</a>.</small><input name="henrik" type="password" autocomplete="off" placeholder="${c.temHenrik ? "Chave salva. Escreva para trocar." : "HDEV-..."}"></label>
      <label>Chave do Gemini<small>Para o coach explicar seus dados. Crie em aistudio.google.com. No plano grátis, o Google pode usar o que é enviado para melhorar os produtos dele. Seu Riot ID não é enviado.</small><input name="gemini" type="password" autocomplete="off" placeholder="${c.temGemini ? "Chave salva. Escreva para trocar." : "Cole a chave aqui"}"></label>
      <label class="marcar"><input type="checkbox" name="adulto" ${c.adulto ? "checked" : ""}><span>Tenho 18 anos ou mais. O Google exige isso para usar o Gemini.</span></label>
      <div><button>Salvar</button></div><p class="calmo peq">${c.cifra ? "As chaves ficam cifradas neste computador." : "Este sistema não tem cofre de chaves, então elas valem só até fechar o app."}</p></form></section>
    <div><section><h2>Motor 3D</h2><p>${esc(E.motor.texto)}</p>${E.motor.pasta ? `<p class="calmo peq">${esc(E.motor.pasta)}</p>` : ""}<p style="margin-top:18px"><button class="leve" data-acao="motor">Escolher pasta do openVaim</button></p></section>
    <section><h2>Seus dados</h2><p>${E.totalRodadas} rodadas e ${E.resumo?.partidas || 0} partidas guardadas neste computador.</p><p style="margin-top:18px"><button class="perigo" data-acao="apagar">Apagar tudo</button></p></section>
    <section><p class="calmo peq">MiraCoach é um projeto de fã, feito sobre o openVaim, de unkwsr. A Riot Games não endossa nem patrocina este projeto. VALORANT, seus agentes, mapas e elos pertencem à Riot Games.</p></section></div></div>`;
  },
};
function desenhar() {
  const qual = telas[location.hash.slice(1)] ? location.hash.slice(1) : "hoje";
  for (const a of document.querySelectorAll("nav a")) a.getAttribute("href") === "#" + qual ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  if (E) tela.innerHTML = telas[qual]();
  if (E) { const elo = meuElo(); document.getElementById("eu").innerHTML = E.config.riotId ? `<img class="rosto" src="${img.rosto(meuAgente())}" alt=""><span>${esc(E.config.riotId)}</span>${elo ? `<img src="${elo.src}" alt="${esc(elo.nome)}" title="${esc(elo.nome)}">` : ""}` : `<a href="#ajustes">Conectar conta</a>`; }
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
