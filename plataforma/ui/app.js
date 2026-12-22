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
const meuElo = () => img.elo(E.elo?.tier || E.resumo?.rank);
const meuMapa = () => E.resumo?.mapas[0]?.nome || "Ascent";
const faixa = (mapa, agente, dentro) => `<header class="faixa"><div class="palco" ${fundo(img.mapa(mapa))}></div><img class="agente" src="${img.agente(agente)}" alt=""><div>${dentro}</div></header>`;
const trilho = (v, meta, ok) => `<div class="trilho">${v === null ? "" : `<i class="${ok ? "ok" : ""}" style="width:${Math.max(0, Math.min(100, v))}%"></i>`}<b style="left:${meta}%"></b></div>`;

function radar(hs) {
  const c = 200, R = 138, pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / hs.length; return [c + Math.cos(a) * R * v, c + Math.sin(a) * R * v]; }, pol = (f) => hs.map((h, i) => pt(i, f(h)).map((x) => x.toFixed(1)).join(",")).join(" ");
  return `<svg class="radar" viewBox="-70 0 540 400" role="img" aria-label="Suas habilidades comparadas com as metas">${[0.25, 0.5, 0.75, 1].map((v) => `<polygon points="${pol(() => v)}" fill="${v === 1 ? "#10131a" : "none"}" stroke="#272d39"/>`).join("")}
    <polygon points="${pol((h) => h.meta / 100)}" fill="none" stroke="#f4f5f7" stroke-width="1.5" stroke-dasharray="5 5"/><polygon points="${pol((h) => Math.max(0, h.valor || 0) / 100)}" fill="#ff465540" stroke="#ff4655" stroke-width="3"/>
    ${hs.map((h, i) => { const [x, y] = pt(i, 1.12); return `<text x="${x}" y="${y + 5}" text-anchor="${Math.abs(x - c) < 12 ? "middle" : x > c ? "start" : "end"}">${esc(h.nome)}</text>`; }).join("")}</svg>`;
}

// ---------- Estatísticas (tela Partidas) ----------
const est = { aba: "geral", ultimas: 0, mapa: "", agente: "", dados: null, aberta: null, pedindo: false, rival: null, perfil: null };
const riot = (j) => `${j.nome}#${j.tag}`;
const eloMini = (r) => { const e = img.elo(r); return e ? img.eloHtml(e, "mini") : `<span class="calmo">–</span>`; };
const lance = (x) => `Round ${x.n}: ${x.eu ? "você matou" : "ele te matou"} com ${esc(x.arma)}${x.m !== null ? ` a ${x.m} m` : ""}, aos ${x.s}s`;
// Adversários da partida: placar de cada um e os duelos com você. Clique para ver as trocas e o perfil.
function adversarios(m) {
  if (!m.jg) return `<section class="rivais"><h2>Adversários</h2><p class="calmo">${m.erroJogadores ? esc(m.erroJogadores) : "Esta partida foi guardada antes desta função. Importe de novo para ver os adversários."}</p></section>`;
  const eles = m.jg.filter((j) => j.time === "inimigo"), nos = m.jg.filter((j) => j.time === "aliado");
  const linha = (j) => { const d = j.duelo, aberto = est.rival === riot(j), saldo = d ? d.matei - d.morri : 0, e = img.elo(j.rank);
    return `<article class="rival ${d ? (saldo > 0 ? "ganhou" : saldo < 0 ? "perdeu" : "") : "aliado"} ${aberto ? "on" : ""}" ${d ? `data-rival="${esc(riot(j))}" role="button" tabindex="0" aria-expanded="${aberto}"` : ""}>
      <div class="foto" ${fundo(img.agente(j.agente))}></div><h3>${esc(j.nome)}<small>#${esc(j.tag)} · ${esc(j.agente)}</small></h3>
      <span class="elo">${e ? img.eloHtml(e) : ""}<small>${e ? esc(e.nome) : "Sem elo"}</small></span>
      <span><b class="num">${j.k}/${j.d}/${j.a}</b><small>K/D/A</small></span><span><b class="num">${j.acs}</b><small>ACS</small></span>
      ${d ? `<span class="placar"><b class="num">${d.matei}<i>×</i>${d.morri}</b><small>Você × ele</small></span><span><b class="num">${sinal(d.dei - d.levei)}</b><small>Saldo de dano</small></span>`
          : `<span><b class="num">${j.adr}</b><small>ADR</small></span><button class="leve" data-perfil="${esc(riot(j))}">Perfil</button>`}</article>
      ${aberto ? trocas(j) : ""}${!d && est.perfil?.id === riot(j) ? perfilHtml(j) : ""}`; };
  const total = eles.reduce((a, j) => [a[0] + j.duelo.matei, a[1] + j.duelo.morri], [0, 0]);
  return `<section class="rivais"><div class="titulo"><h2>Adversários</h2><span class="placar"><b class="num ${total[0] >= total[1] ? "v" : "d"}">${total[0]}<i>×</i>${total[1]}</b><small>Duelos diretos</small></span></div>${eles.map(linha).join("")}
    <h2 class="seutime">Seu time</h2>${nos.map(linha).join("")}</section>`;
}
function trocas(j) {
  const d = j.duelo;
  return `<div class="trocas">${d.lances.length ? `<ol>${d.lances.map((x) => { const a = img.arma(x.arma); return `<li class="${x.eu ? "v" : "d"}"><b class="num">R${x.n}</b><span><strong>${x.eu ? "Você matou" : "Ele te matou"}</strong><small>${x.m !== null ? `${x.m} m · ` : ""}aos ${x.s}s</small></span>${a ? `<img src="${a}" alt="${esc(x.arma)}" title="${esc(x.arma)}">` : `<small class="arma">${esc(x.arma)}</small>`}</li>`; }).join("")}</ol>` : `<p class="calmo">Vocês não se mataram nesta partida.</p>`}
    <dl class="numeros">${[["Dano que você deu", d.dei], ["Dano que levou", d.levei], ["Tiros seus na cabeça dele", d.cabeca], ["Cabeça dele na partida", P0(j.hs)]].map(([a, b]) => `<div><dt>${a}</dt><dd class="num">${b}</dd></div>`).join("")}</dl>
    ${perfilHtml(j)}</div>`;
}
function perfilHtml(j) {
  const p = est.perfil?.id === riot(j) ? est.perfil : null;
  if (!p) return `<p class="botoes"><button data-perfil="${esc(riot(j))}">Ver perfil de ${esc(j.nome)}</button></p>`;
  if (p.carregando) return `<p class="calmo">Buscando o perfil de ${esc(j.nome)}.</p>`;
  if (p.erro) return `<p class="calmo">${esc(p.erro)}</p>`;
  const d = p.dados, g = d.geral, e = d.elo, ie = e && img.elo(e.tier), pico = e?.pico && img.elo(e.pico.tier), agente = d.agentes[0]?.nome || j.agente;
  return `<div class="rivalperfil"><header class="faixa"><div class="palco" ${fundo(img.mapa(d.ultimas[0]?.mapa || "Ascent"))}></div><img class="agente" src="${img.agente(agente)}" alt="">
      <div class="cabeca">${ie ? img.eloHtml(ie, "grande") : ""}<div><h2>${esc(d.nome)}<small>#${esc(d.tag)}${d.nivel ? ` · nível ${d.nivel}` : ""}</small></h2>
      <p>${ie ? `${esc(ie.nome)}${e.rr !== null ? ` · <b>${e.rr} RR</b>` : ""}` : "Elo não disponível"}${pico ? ` · pico ${esc(pico.nome)}${e.pico.ato ? ` (${esc(e.pico.ato)})` : ""}` : ""}${e?.ato ? ` · ${e.ato.vitorias}V em ${e.ato.partidas} no ato` : ""}</p></div></div></header>
    ${g ? `${caixas([["Vitórias", cor(g.vitoria)], ["K/D", n(g.kd)], ["ACS", n(g.acs)], ["ADR", n(g.adr)], ["Cabeça", P0(g.hs)], ["Abertura vencida", P0(g.abertura)], ["Morre primeiro", P0(g.fdr)], ["Ranqueadas lidas", d.partidas]])}
      <div class="mais"><div><h3>Agentes</h3><div class="agentes">${d.agentes.map((a) => `<span><img src="${img.rosto(a.nome)}" alt=""><b>${esc(a.nome)}</b><small>${a.partidas} ${a.partidas === 1 ? "partida" : "partidas"}</small></span>`).join("")}</div></div>
      <div><h3>Últimas ranqueadas</h3>${d.ultimas.map((m) => `<div class="mini ${m.venceu ? "" : "perdeu"}"><div class="foto" ${fundo(img.mapa(m.mapa))}><b>${esc(m.mapa)}</b></div><img src="${img.rosto(m.agente)}" alt=""><b class="num ${m.venceu ? "v" : "d"}">${esc(m.placar)}</b><span class="num">${m.kills}/${m.deaths}/${m.assists}</span><small>${m.acs} ACS</small></div>`).join("")}</div></div>`
      : `<p class="calmo vazio">A API não tem ranqueadas recentes deste jogador${d.partidas === 0 ? ". O perfil pode estar privado" : ""}.</p>`}
    ${d.juntos.length > 1 ? `<p class="calmo juntos">Vocês já se cruzaram em ${d.juntos.length} das suas partidas: ${d.juntos.map((x) => `${esc(x.mapa)} como ${x.time === "inimigo" ? `adversário (${x.matei} × ${x.morri})` : "aliado"}`).join(", ")}.</p>` : ""}</div>`;
}
async function abrirPerfil(id) {
  if (est.perfil?.id === id && !est.perfil.erro) { est.perfil = null; return desenhar(); }
  const [nome, tag] = id.split("#"); est.perfil = { id, carregando: true }; desenhar();
  try { const dados = await api("perfil", { nome, tag }); if (est.perfil?.id === id) { est.perfil = { id, dados }; desenhar(); } }
  catch (e) { if (est.perfil?.id === id) { est.perfil = { id, erro: e.message }; desenhar(); } }
}
async function buscarEstatisticas() {
  if (est.pedindo) return; est.pedindo = true;
  try { est.dados = await api("estatisticas", { ultimas: est.ultimas, mapa: est.mapa, agente: est.agente }); } catch (e) { avisar(e.message); est.dados = { resumo: null, partidas: [], mapas: [], agentes: [], total: 0 }; }
  est.pedindo = false; if (location.hash === "#partidas") desenhar();
}
const P0 = (v) => (v === null || v === undefined ? "–" : Math.round(v) + "%"), sinal = (v) => (v === null ? "–" : (v > 0 ? "+" : "") + n(v));
const caixas = (l) => `<dl class="numeros">${l.map(([a, b, c]) => `<div><dt>${a}</dt><dd class="num ${c || ""}">${b}</dd></div>`).join("")}</dl>`;
const tabela = (cab, linhas) => `<div class="rolar"><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const cor = (v, meio = 50) => `<span class="${v === null ? "" : v >= meio ? "v" : "d"}">${P0(v)}</span>`;

function graficoForma(f) {
  if (f.length < 3) return `<p class="vazio">Importe pelo menos 3 partidas para ver o gráfico.</p>`;
  const W = 1000, H = 230, max = Math.max(...f.map((x) => x.adr)) + 10, min = Math.max(0, Math.min(...f.map((x) => x.adr)) - 10), X = (i) => 46 + (i * (W - 66)) / (f.length - 1), Y = (v) => 18 + (1 - (v - min) / (max - min || 1)) * (H - 60), med = f.reduce((a, x) => a + x.adr, 0) / f.length;
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Dano por round nas últimas ${f.length} partidas, média ${Math.round(med)}"><line x1="46" x2="${W - 20}" y1="${Y(med)}" y2="${Y(med)}" stroke="#9aa1ae" stroke-dasharray="6 6"/><text x="38" y="${Y(med) + 5}" text-anchor="end">${Math.round(med)}</text><polyline points="${f.map((x, i) => `${X(i)},${Y(x.adr)}`).join(" ")}" fill="none" stroke="#f4f5f7" stroke-width="2.5"/>${f.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x.adr)}" r="7" fill="${x.venceu ? "#4ade80" : "#ff4655"}"><title>${esc(x.mapa)} ${esc(x.placar)}: ${x.adr} de dano por round, K/D ${n(x.kd)}</title></circle>${f.length <= 12 || i % 2 === 0 ? `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(x.mapa)}</text>` : ""}`).join("")}</svg><p class="calmo peq">Verde é vitória, vermelho é derrota. A linha tracejada é a sua média.</p>`;
}
function comparacao(c) {
  if (!c) return `<p class="vazio">Ainda não há jogadores suficientes nas suas partidas para calcular a média do seu elo.</p>`;
  return `<p class="calmo" style="margin-bottom:14px">${c.doElo ? `Média de ${c.jogadores} atuações de jogadores ${esc(c.elo)}${c.proximo ? ` e ${c.jogadoresProximo} de ${esc(c.proximo)}` : ""} nas suas próprias partidas.` : `Ainda há poucos jogadores do seu elo exato. Esta é a média de ${c.jogadores} atuações de todos nas suas partidas.`}</p>
  <div class="rolar"><table class="comp"><thead><tr><th></th><th>Você</th><th>${esc(c.elo)}</th>${c.proximo ? `<th>${esc(c.proximo)}</th>` : ""}<th></th></tr></thead><tbody>${c.linhas.map((l) => { const dif = l.elo ? ((l.voce - l.elo) / l.elo) * 100 * (l.menorMelhor ? -1 : 1) : 0, q = dif >= 4 ? "v" : dif <= -4 ? "d" : ""; return `<tr><td>${esc(l.nome)}</td><td><b class="num ${q}">${n(l.voce, l.unidade)}</b></td><td>${n(l.elo, l.unidade)}</td>${c.proximo ? `<td>${n(l.proximo, l.unidade)}</td>` : ""}<td><span class="balanca"><i class="${dif >= 0 ? "ok" : ""}" style="${dif >= 0 ? "left:50%" : "right:50%"};width:${Math.min(50, Math.abs(dif) * 1.4)}%"></i></span><span class="${q}">${q === "v" ? "melhor" : q === "d" ? "pior" : "na média"}</span></td></tr>`; }).join("")}</tbody></table></div>`;
}
const corpoTiros = (r) => `<div class="tiros"><svg viewBox="0 0 120 250" aria-hidden="true"><circle cx="60" cy="28" r="21" fill="#ff4655" fill-opacity="${0.25 + r.hs / 50}"/><path d="M28 56h64l10 78H84l-4-40v42H40V94l-4 40H18z" fill="#f4f5f7" fill-opacity="${0.15 + r.bs / 130}"/><path d="M40 142h18l-2 102H38zM62 142h18l2 102H64z" fill="#f4f5f7" fill-opacity="${0.12 + r.ls / 40}"/></svg><dl>${[["Cabeça", r.hs], ["Corpo", r.bs], ["Pernas", r.ls]].map(([a, b]) => `<div><dt>${a}</dt><dd class="num">${P0(b)}</dd></div>`).join("")}</dl></div>`;
const ladoCarta = (t, b, fd) => `<div class="ladoc"><h3>${t}</h3><span class="num ${b.vitoria >= 50 ? "v" : "d"}">${P0(b.vitoria)}</span><span class="calmo">dos ${b.rounds} rounds vencidos</span><dl><div><dt>K/D</dt><dd>${n(b.kd)}</dd></div><div><dt>ADR</dt><dd>${n(b.adr)}</dd></div><div><dt>KAST</dt><dd>${P0(b.kast)}</dd></div><div><dt>Morre primeiro</dt><dd>${P0(fd)}</dd></div></dl></div>`;

const FIM = { Elimination: "eliminação", Eliminated: "eliminação", Detonate: "spike detonada", "Bomb detonated": "spike detonada", Defuse: "spike desarmada", "Bomb defused": "spike desarmada", "Round timer expired": "tempo esgotado" };
function detalhe(m) {
  if (!m) return `<div class="detalhe"><p class="calmo">Carregando os rounds.</p></div>`;
  const r = m.resumo, evento = (x) => [x.k ? `${x.k} ${x.k > 1 ? "kills" : "kill"}` : "", x.fk ? "primeira kill" : "", x.cl ? `1v${x.cl} ${x.v ? "vencido" : "perdido"}` : "", x.pl ? "plantou" : "", x.df ? "desarmou" : "", x.m ? `morreu aos ${x.t}s${x.fd ? ", primeiro" : ""}${x.tr ? ", trocado" : x.iso ? ", sozinho" : ""}${x.van > 0 ? ", em vantagem" : ""}` : "sobreviveu"].filter(Boolean).join(", ");
  return `<div class="detalhe">${caixas([["ACS", Math.round(m.score / m.rounds)], ["Posição geral", `${m.pos}º`], ["No time", `${m.posTime}º`], ["Saldo de dano", sinal(Math.round((m.dano - m.recebido) / m.rounds))], ["Primeiras kills", r.fk], ["Primeiras mortes", r.fd], ["Mortes trocadas", `${m.rs.filter((x) => x.tr).length} de ${r.mortes}`], ["Multikills", r.multi.reduce((a, x) => a + x.vezes, 0)]])}
    <div class="fita" role="img" aria-label="Sequência de rounds">${m.rs.map((x) => `<i class="${x.v ? "ok" : ""} ${x.n === 13 || (x.n > 24 && x.n % 2) ? "troca" : ""}" title="Round ${x.n}: ${x.v ? "vencido" : "perdido"}. ${evento(x)}"><b>${x.k || ""}</b></i>`).join("")}</div><p class="calmo peq">O número é quantas kills você fez no round.</p>
    <details><summary>Round a round</summary>${tabela(["Round", "Lado", "Resultado", "Arma", "Dano", "O que você fez"], m.rs.map((x) => [x.n, x.a ? "Ataque" : "Defesa", `<span class="${x.v ? "v" : "d"}">${x.v ? "Vencido" : "Perdido"}</span>${FIM[x.f] ? `, ${FIM[x.f]}` : ""}`, esc(x.w || "–"), x.dn, esc(evento(x))]))}</details>${adversarios(m)}</div>`;
}
const ABAS = {
  geral: ["Visão geral", (r) => `${caixas([["Vitórias", P0(r.vitoria), r.vitoria >= 50 ? "v" : "d"], ["K/D", n(r.kd)], ["ADR", Math.round(r.adr)], ["ACS", Math.round(r.acs)], ["Na cabeça", P0(r.hs)], ["KAST", P0(r.kast)], ["KDA", n(r.kda)], ["Saldo de dano", sinal(Math.round(r.saldoDano)), r.saldoDano >= 0 ? "v" : "d"], ["Kills por round", n(r.kpr)], ["Mortes por round", n(r.dpr)], ["Assist. por round", n(r.apr)], ["Rounds vencidos", P0(r.vitoriaRounds)], ["Clutches", P0(r.clutchPct)], ["Sobrevive", P0(r.sobrevive)], ["Plants", r.plants], ["Posição média", r.pos ? `${n(r.pos)}º` : "–"]])}
    <section><h2>Você e o seu elo</h2>${comparacao(r.comparacao)}</section><section><h2>Dano por round, partida a partida</h2>${graficoForma(r.forma)}</section>
    <section class="tres">${ladoCarta("Ataque", r.ataque, r.fdAtaque)}${ladoCarta("Defesa", r.defesa, r.fdDefesa)}<div class="ladoc"><h3>Onde você acerta</h3>${corpoTiros(r)}</div></section>`],
  jogos: ["Partidas", (r, S) => `<section>${S.partidas.map((m) => `<article class="partida ${m.venceu ? "" : "perdeu"}" data-partida="${esc(m.id)}" role="button" tabindex="0" aria-expanded="${est.aberta === m.id}"><div class="foto" ${fundo(img.mapa(m.mapa))}><h3>${esc(m.mapa)}</h3><small>${quando(m.em)}</small></div><img src="${img.rosto(m.agente)}" alt=""><h3>${esc(m.agente)}<small>${esc({ Competitive: "Ranqueada", Unrated: "Sem classificação" }[m.fila] || m.fila)}${img.elo(m.rank) ? `, ${img.elo(m.rank).nome}` : ""}</small></h3><div><span class="num ${m.venceu ? "v" : "d"}" style="display:block">${esc(m.placar)}</span><small>${m.venceu ? "Vitória" : "Derrota"}, ${m.pos}º de 10</small></div><span><b class="num">${m.kills}/${m.deaths}/${m.assists}</b><small>K/D/A</small></span><span><b class="num">${Math.round(m.dano / m.rounds)}</b><small>ADR</small></span><span><b class="num">${P0((m.hs / Math.max(1, m.hs + m.bs + m.ls)) * 100)}</b><small>Cabeça</small></span><span><b class="num">${P0((m.kast / m.rounds) * 100)}</b><small>KAST</small></span></article>${est.aberta === m.id ? detalhe(est.detalhe) : ""}`).join("")}<p style="margin-top:20px"><button class="leve" data-acao="antigas">Buscar partidas mais antigas</button></p></section>`],
  agentes: ["Agentes", (r) => `<section><div class="cartas">${r.agentes.slice(0, 5).map((m) => `<div class="carta"><img src="${img.agente(m.nome)}" alt=""><div><h3>${esc(m.nome)}</h3><p><span>${m.partidas} ${m.partidas === 1 ? "partida" : "partidas"}</span>${cor(m.vitoria)}<span>${n(m.kd)} K/D</span></p></div></div>`).join("")}</div></section><section>${tabela(["Agente", "Partidas", "Vitórias", "K/D", "ADR", "ACS", "Cabeça", "KAST", "Primeiras kills", "Primeiras mortes", "Ataque", "Defesa"], r.agentes.map((m) => [`<span class="comimg"><img src="${img.rosto(m.nome)}" alt="">${esc(m.nome)}</span>`, m.partidas, cor(m.vitoria), n(m.kd), n(m.adr), n(m.acs), P0(m.hs), P0(m.kast), m.fk, m.fd, cor(m.ataque), cor(m.defesa)]))}</section>`],
  mapas: ["Mapas", (r) => `<section><div class="cartas">${r.mapas.map((m) => `<div class="carta mapa" ${fundo(img.mapa(m.nome))}><div><h3>${esc(m.nome)}</h3><p><span>${m.partidas} ${m.partidas === 1 ? "partida" : "partidas"}</span>${cor(m.vitoria)}<span>${n(m.kd)} K/D</span></p></div></div>`).join("")}</div></section><section>${tabela(["Mapa", "Partidas", "Vitórias", "Ataque", "Defesa", "K/D", "ADR", "Cabeça", "KAST", "Primeiras kills", "Primeiras mortes"], r.mapas.map((m) => [esc(m.nome), m.partidas, cor(m.vitoria), cor(m.ataque), cor(m.defesa), n(m.kd), n(m.adr), P0(m.hs), P0(m.kast), m.fk, m.fd]))}<p class="calmo peq" style="margin-top:12px">Ataque e defesa são rounds vencidos de cada lado.</p></section>`],
  armas: ["Armas", (r) => `<section>${tabela(["Arma", "", "Kills", "Rounds com ela", "ADR", "Cabeça", "Rounds vencidos"], r.armas.map((a) => [img.arma(a.nome) ? `<img class="armatab" src="${img.arma(a.nome)}" alt="">` : "", `<b>${esc(a.nome)}</b>`, `<b class="num">${a.kills}</b>`, a.rounds || "–", n(a.adr), P0(a.hs), a.rounds ? cor(a.vitoria) : "–"]))}<p class="calmo peq" style="margin-top:12px">Kills contam a arma usada. As outras colunas valem para os rounds em que você começou com ela.</p></section>
    <section><h2>Por compra</h2>${tabela(["Compra", "Rounds", "Vencidos", "K/D", "ADR", "KAST"], r.economia.filter((e) => e.rounds).map((e) => [{ pistola: "Pistola", eco: "Eco, até 2.000", parcial: "Parcial, até 3.900", completa: "Completa" }[e.compra], e.rounds, cor(e.vitoria), n(e.kd), n(e.adr), P0(e.kast)]))}</section>`],
  duelos: ["Duelos e mortes", (r) => `${caixas([["Abertura vencida", P0(r.abertura), r.abertura >= 50 ? "v" : "d"], ["Primeiras kills", r.fk], ["Primeiras mortes", r.fd], ["Rounds com a 1ª kill", P0(r.comFk)], ["Rounds morrendo 1º", P0(r.comFd)], ["Mortes trocadas", P0(r.trocado)], ["Trocas feitas", r.trocas], ["Mortes isoladas", P0(r.isolado)], ["Mortes em vantagem", P0(r.vantagem)], ["Mortes pós-plant", P0(r.posPlant)], ["Plants", r.plants], ["Desarmes", r.defuses]])}<p class="calmo peq" style="margin-top:10px">"Rounds com a 1ª kill" e "Rounds morrendo 1º" mostram quantos desses rounds seu time venceu.</p>
    <section class="duas"><div><h2>Que mortes custam mais</h2>${[["primeiro", "Morrer primeiro"], ["cedo", "Morrer antes dos 25 s"], ["isolado", "Morrer sem aliado por perto"]].map(([k, t]) => { const c = r.custos[k]; return c ? `<div class="dist"><div><h3>${t}</h3><span class="calmo">${c.vezes} de ${c.mortes} mortes</span></div><span><span class="num ${c.vitoriaCom >= c.vitoriaSem ? "v" : "d"}">${P0(c.vitoriaCom)}</span></span>${trilho(c.vitoriaCom, c.vitoriaSem, c.vitoriaCom >= c.vitoriaSem)}</div>` : ""; }).join("") || `<p class="vazio">Poucas mortes para comparar.</p>`}<p class="calmo peq">Rounds vencidos quando você morre assim. A marca branca é quando morre de outro jeito.</p></div>
    <div><h2>Por distância</h2>${Object.entries({ curta: "Até 10 m", media: "10 a 25 m", longa: "Mais de 25 m" }).map(([k, t]) => { const x = r.dist[k]; return `<div class="dist"><div><h3>${t}</h3><span class="calmo">${x.ganhos} vencidos de ${x.total}</span></div><span class="num">${P0(x.pct)}</span>${trilho(x.pct, 50, x.pct >= 50)}</div>`; }).join("")}</div></section>
    <section class="tres"><div><h2>Clutches</h2>${tabela(["Situação", "Vencidos", "Tentativas"], r.clutch.map((c) => [`1 contra ${c.contra}`, c.vencidos, c.tentativas]))}</div><div><h2>Multikills</h2>${tabela(["Kills no round", "Vezes"], r.multi.map((m) => [m.kills === 5 ? "5 (ace)" : m.kills, m.vezes]))}</div><div><h2>Quando você morre</h2>${tabela(["Momento", "Mortes"], [["Até 25 s", P0(r.tempo.cedo)], ["25 a 60 s", P0(r.tempo.meio)], ["Depois de 60 s", P0(r.tempo.tarde)], ["Média", r.tempo.media === null ? "–" : `${r.tempo.media} s`]])}</div></section>`],
};
async function abrirPartida(id) {
  if (est.aberta === id) { est.aberta = null; return desenhar(); }
  est.aberta = id; est.detalhe = null; est.rival = null; est.perfil = null; desenhar();
  try { const d = await api("partida", { id }); if (est.aberta === id) { est.detalhe = d; desenhar(); } } catch (e) { avisar(e.message); }
}

const telas = {
  hoje() {
    const p = E.plano, prox = p.itens.find((i) => i.feitas < i.vezes), total = p.itens.reduce((a, i) => a + i.vezes, 0), feitas = p.itens.reduce((a, i) => a + i.feitas, 0);
    return `<div class="lobby"><div class="palco" ${fundo(img.treino((prox || p.itens[0]).nome))}></div><img class="agente" src="${img.agente(meuAgente())}" alt="">
      <div class="lado"><div><h2>${p.tipo === "avaliacao" ? "Teste rápido" : "Treino de hoje"}</h2><p class="calmo sub">${p.minutos ? `Uns ${p.minutos} minutos · ` : ""}${feitas} de ${total} rodadas</p><ol class="treinos">${p.itens.map((i) => `<li style="display:contents"><button class="treino ${i === prox ? "on" : ""} ${i.feitas >= i.vezes ? "feito" : ""}" data-jogar="${esc(i.codigo)}" ${fundo(img.treino(i.nome))}><span><h3>${esc(i.nome)}</h3><small>${esc(i.objetivo?.texto || i.motivo[0].toUpperCase() + i.motivo.slice(1))}</small><span class="pinos" role="img" aria-label="${i.feitas} de ${i.vezes} rodadas">${Array.from({ length: i.vezes }, (_, k) => `<i class="${k < i.feitas ? "on" : ""}"></i>`).join("")}</span></span></button></li>`).join("")}</ol></div></div>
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
    const r = E.resumo, semId = !E.config.riotId, semChave = !E.config.temHenrik, falta = semId || semChave, elo = meuElo(), e = E.elo, pico = e?.pico && img.elo(e.pico.tier);
    const passo = (ok, t, d) => `<li class="${ok ? "ok" : ""}"><div><h3>${t}</h3><p>${d}</p></div><span class="${ok ? "v" : "d"}">${ok ? "Feito" : "Falta"}</span></li>`;
    const rr = e && e.rr !== null ? `<div class="rr"><div class="rrtopo"><span class="num">${e.rr} RR</span>${e.ultima ? `<span class="${e.ultima > 0 ? "v" : "d"}">${e.ultima > 0 ? "+" : ""}${e.ultima} na última</span>` : ""}</div>${trilho(Math.min(100, e.rr), 100, true)}</div>` : "";
    const topo = faixa(meuMapa(), meuAgente(), `${elo ? img.eloHtml(elo, "elo") : ""}<div><h1>${esc(E.config.riotId.split("#")[0] || "Partidas")}</h1><p>${[elo && elo.nome, e?.ato?.partidas ? `${e.ato.vitorias} vitórias em ${e.ato.partidas} ranqueadas no ato` : "", pico ? `Pico ${pico.nome}` : "", !E.importadoEm && "Importe suas partidas para achar onde você perde duelos"].filter(Boolean).join(" · ")}</p>${rr}</div><div class="acoes">${falta ? `<a class="botao" href="#ajustes">Conectar conta</a>` : `<button data-acao="importar">Atualizar</button>`}</div>`);
    const ajuda = `${E.erroImportar ? `<section><div class="aviso" role="alert"><p><strong>A importação falhou.</strong> ${esc(E.erroImportar)}</p><a class="botao leve" href="#ajustes">Abrir Ajustes</a></div></section>` : ""}${falta ? `<section><h2>Para ver suas partidas</h2><ol class="passos">${passo(!semId, "Riot ID", semId ? "No formato Nome#TAG." : esc(E.config.riotId))}${passo(!semChave, "Chave do HenrikDev", "É ela que dá acesso ao histórico. É gratuita: entre no <a href='https://discord.com/invite/X3GaVkX2YN' target='_blank'>Discord do HenrikDev</a>, verifique-se e peça a VALORANT (Basic Key) no canal #get-a-key.")}</ol></section>` : ""}`;
    if (!r) return `${topo}<div class="corpo">${ajuda || `<p class="vazio">${E.reimportar ? "Atualizando suas partidas para o novo formato." : "Nenhuma partida importada ainda."}</p>`}</div>`;
    const S = est.dados; if (!S) { buscarEstatisticas(); return `${topo}<div class="corpo"><p class="vazio">Calculando.</p></div>`; }
    const op = (v, t, at) => `<option value="${esc(v)}" ${String(v) === String(at) ? "selected" : ""}>${esc(t)}</option>`;
    const barra = `<div class="barra"><div class="abas" role="tablist">${Object.entries(ABAS).map(([k, [t]]) => `<button role="tab" aria-selected="${est.aba === k}" data-aba="${k}">${t}</button>`).join("")}</div><div class="filtros"><select data-filtro="ultimas" aria-label="Período">${op(0, `Todas (${S.total})`, est.ultimas)}${op(10, "Últimas 10", est.ultimas)}${op(20, "Últimas 20", est.ultimas)}${op(40, "Últimas 40", est.ultimas)}</select><select data-filtro="mapa" aria-label="Mapa">${op("", "Todos os mapas", est.mapa)}${S.mapas.map((m) => op(m, m, est.mapa)).join("")}</select><select data-filtro="agente" aria-label="Agente">${op("", "Todos os agentes", est.agente)}${S.agentes.map((m) => op(m, m, est.agente)).join("")}</select></div></div>`;
    return `${topo}<div class="corpo estat">${ajuda}${barra}${S.resumo ? ABAS[est.aba][1](S.resumo, S) : `<p class="vazio">Nenhuma partida com esses filtros.</p>`}</div>`;
  },
  coach() {
    const r = E.relatorio, ach = Object.fromEntries(E.achados.map((a) => [a.id, a])), pode = E.config.temGemini && E.config.adulto, elo = meuElo();
    const bloco = (p, i) => { const a = ach[p.achadoId]; if (!a) return ""; return `<article class="achado"><div class="foto" ${fundo(a.mapa ? img.mapa(a.mapa) : img.treino(E.treinos[p.treinoIds[0]] || meuMapa()))}></div><div><span class="estado ${a.estado === "confirmado" ? "sim" : ""}">${{ "confirmado": "Confirmado", "precisa de teste": "Hipótese, falta testar no trainer", "indício": "Indício", "não é mecânica": "Decisão de jogo, não de mira" }[a.estado]} · confiança ${esc(a.confianca)}</span><h3>${esc(a.titulo)}</h3>
      <p class="fazer">${esc(p.porQue)}</p>${p.causa ? `<p>${esc(p.causa)}</p>` : ""}
      <h4>O que fazer</h4><ul class="passo">${p.passos.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${p.comoMedir ? `<p class="calmo"><strong>Como saber se melhorou:</strong> ${esc(p.comoMedir)}</p>` : ""}
      <details><summary>De onde veio</summary><ul>${a.evidencias.map((e) => `<li>${esc(e.nome[0].toUpperCase() + e.nome.slice(1))}: ${n(e.valor, e.unidade)}${e.referencia !== undefined && e.referencia !== null ? `, ${esc(e.refNome || "meta")} ${n(e.referencia, e.unidade)}` : ""}${e.amostra ? ` (${e.amostra} ${esc(e.de)})` : ""}</li>`).join("")}</ul></details>
      ${p.treinoIds.length ? `<div class="botoes">${p.treinoIds.map((t, i) => btn(t, E.treinos[t], i ? "leve" : "")).join("")}</div>` : ""}</div></article>`; };
    return `${faixa("Haven", "Brimstone", `${elo ? img.eloHtml(elo, "elo") : ""}<div><h1>Coach</h1><p>${esc(r.proximoPasso)}</p></div><div class="acoes">${pode ? `<button data-acao="analisar" ${E.relatorioAtual || pensando ? "disabled" : ""}>${pensando === "analise" ? "Analisando" : E.relatorioAtual ? "Análise em dia" : "Analisar com Gemini"}</button>` : `<a class="botao leve" href="#ajustes">Ligar o Gemini</a>`}</div>`)}
    <div class="corpo">${pensando ? `<section><div class="aviso" role="status"><p>O Gemini está ${pensando === "analise" ? "estudando seus números" : "escrevendo"}. Pode levar alguns minutos.</p></div></section>` : erroIA ? `<section><div class="aviso" role="alert"><p><strong>Não deu certo.</strong> ${esc(erroIA)}</p></div></section>` : ""}
    <section class="veredito"><div><h2>Veredito</h2><p>${esc(r.resumo)}</p></div>${r.leituraDoElo ? `<div><h2>${elo ? `Você no ${esc(elo.nome)}` : "Você e suas partidas"}</h2><p>${esc(r.leituraDoElo)}</p></div>` : ""}</section>
    <section><h2>Pontos essenciais</h2>${r.prioridades.map(bloco).join("") || `<p class="vazio">Ainda não há nada para corrigir. Termine a avaliação na tela Hoje.</p>`}</section>
    ${r.fortes.length || r.ignorar ? `<section class="duas">${r.fortes.length ? `<div><h2>O que já funciona</h2><ul class="passo">${r.fortes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}${r.ignorar ? `<div><h2>Deixe para depois</h2><p>${esc(r.ignorar)}</p></div>` : ""}</section>` : ""}
    ${r.semana.length ? `<section><h2>Sua semana</h2><ol class="semana">${r.semana.map((d) => `<li><h3>${esc(d.quando)}</h3><p>${esc(d.tarefa)}</p></li>`).join("")}</ol></section>` : ""}
    <section><p class="calmo">${r.modelo ? `Escrito pelo ${esc(r.modelo)} com os seus números${E.relatorioAtual ? "." : ". Há dados mais novos: analise de novo."}` : "Texto das regras do MiraCoach, sem IA. Ligue o Gemini para uma análise que cruza todos os dados."}</p></section>
    ${pode ? `<section><h2>Pergunte sobre o seu jogo</h2><form data-form="pergunta"><div class="linha"><input name="pergunta" maxlength="400" aria-label="Sua pergunta" placeholder="O que me separa do próximo elo?" required><button ${pensando ? "disabled" : ""}>${pensando === "pergunta" ? "Pensando" : "Perguntar"}</button></div></form>${conversa.map((c) => `<div class="fala"><img src="${img.rosto("Brimstone")}" alt=""><div><h3>${esc(c.p)}</h3><p>${esc(c.r)}</p>${c.t.length ? `<div class="botoes">${c.t.map((t) => btn(t, E.treinos[t])).join("")}</div>` : ""}</div></div>`).join("")}</section>` : ""}</div>`;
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
  if (E) { const elo = meuElo(); document.getElementById("eu").innerHTML = E.config.riotId ? `<img class="rosto" src="${img.rosto(meuAgente())}" alt=""><span>${esc(E.config.riotId)}</span>${elo ? img.eloHtml(elo) : ""}` : `<a href="#ajustes">Conectar conta</a>`; }
}
let jaReimportou = false;
async function carregar() { try { E = await api("estado"); desenhar(); if (E.reimportar && !jaReimportou) { jaReimportou = true; importar().catch((e) => avisar(e.message)); } } catch (e) { tela.innerHTML = `<p class="vazio">Não consegui abrir seus dados. ${esc(e.message)}</p>`; } }
async function ocupado(b, texto, f) { const antes = b.textContent; b.disabled = true; b.textContent = texto; try { await f(); } catch (e) { avisar(e.message); } finally { b.disabled = false; b.textContent = antes; } }
async function importar(antigas) {
  try { const r = await api("importar", { antigas: antigas === true }); avisar((r.novas ? `${r.novas} partidas novas.` : "Nenhuma partida nova.") + (r.fila === "unrated" ? " Não achei ranqueadas recentes, então usei as sem classificação." : "")); }
  finally { est.dados = null; await carregar(); }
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
  if (a === "importar") ocupado(b, "Atualizando", importar);
  if (a === "antigas") ocupado(b, "Buscando", () => importar(true));
  if (b.dataset.aba) { est.aba = b.dataset.aba; est.aberta = null; desenhar(); }
  if (a === "analisar") usarIA("analise", async () => { await api("analisar", {}); E = await api("estado"); });
  if (a === "motor") ocupado(b, "Escolhendo", async () => { const r = await api("motor", {}); if (r.cancelado) return; await carregar(); avisar("Motor encontrado. Feche e abra o MiraCoach para usar."); });
  if (a === "apagar") { if (Date.now() - confirmar > 5000) { confirmar = Date.now(); b.textContent = "Clique de novo para apagar"; setTimeout(() => { if (b.isConnected) b.textContent = "Apagar tudo"; }, 5000); return; } ocupado(b, "Apagando", async () => { await api("apagar", {}); conversa = []; est.dados = null; await carregar(); avisar("Seus dados foram apagados."); }); }
});
document.addEventListener("click", (ev) => {
  const p = ev.target.closest("[data-partida]"); if (p) return abrirPartida(p.dataset.partida);
  const pf = ev.target.closest("[data-perfil]"); if (pf) return abrirPerfil(pf.dataset.perfil);
  const r = ev.target.closest("[data-rival]"); if (r) { est.rival = est.rival === r.dataset.rival ? null : r.dataset.rival; desenhar(); }
});
document.addEventListener("keydown", (ev) => { if (ev.key !== "Enter" && ev.key !== " ") return; const t = ev.target;
  if (t.matches?.("[data-partida]")) { ev.preventDefault(); abrirPartida(t.dataset.partida); }
  else if (t.matches?.("[data-rival]")) { ev.preventDefault(); est.rival = est.rival === t.dataset.rival ? null : t.dataset.rival; desenhar(); } });
document.addEventListener("change", (ev) => { const f = ev.target.dataset?.filtro; if (!f) return; est[f] = f === "ultimas" ? Number(ev.target.value) : ev.target.value; est.aberta = null; buscarEstatisticas(); });
document.addEventListener("submit", (ev) => {
  ev.preventDefault(); const f = ev.target, b = f.querySelector("button"), d = new FormData(f);
  if (f.dataset.form === "config") ocupado(b, "Salvando", async () => { const c = { riotId: d.get("riotId"), regiao: d.get("regiao"), adulto: d.get("adulto") === "on" }; for (const k of ["henrik", "gemini"]) if (d.get(k)) c[k] = d.get(k); const n = await api("config", c), primeira = n.riotId && n.temHenrik && (!E.resumo || n.riotId !== E.config.riotId);
    await carregar(); if (!primeira) return avisar(n.riotId && !n.temHenrik ? "Salvo. Falta a chave do HenrikDev para ver as partidas." : "Ajustes salvos.");
    avisar("Salvo. Importando suas partidas."); location.hash = "partidas"; await importar(); });
  if (f.dataset.form === "pergunta") { const p = d.get("pergunta"); usarIA("pergunta", async () => { const r = await api("perguntar", { pergunta: p }); conversa.unshift({ p, r: r.resposta, t: r.treinoIds }); }); }
});
addEventListener("hashchange", () => { desenhar(); scrollTo(0, 0); tela.focus({ preventScroll: true }); });
carregar();
