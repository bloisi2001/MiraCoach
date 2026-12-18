// Lê partidas da API não oficial HenrikDev (v4) e guarda só as métricas do próprio jogador.
"use strict";
const TROCA_MS = 5000, PERTO_M = 15;
const arred = (v, c = 1) => Math.round(v * 10 ** c) / 10 ** c;
const igual = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();
const metros = (a, b) => (a && b && Number.isFinite(a.x) && Number.isFinite(b.x) ? Math.hypot(a.x - b.x, a.y - b.y) / 100 : null);
const faixa = (d) => (d === null ? null : d < 10 ? "curta" : d < 25 ? "media" : "longa");

// Quem ataca no round: pelos plants daquela metade; sem plant, vale a convenção (Red ataca primeiro).
function atacante(rounds, i) {
  if (i >= 24) return rounds[i]?.plant?.player?.team || (i % 2 === 0 ? "Red" : "Blue");
  const inicio = i < 12 ? 0 : 12;
  for (const r of rounds.slice(inicio, inicio + 12)) if (r?.plant?.player?.team) return r.plant.player.team;
  const outra = inicio ? 0 : 12;
  for (const r of rounds.slice(outra, outra + 12)) if (r?.plant?.player?.team) return igual(r.plant.player.team, "Red") ? "Blue" : "Red";
  return inicio ? "Blue" : "Red";
}

function normalizar(m, nome, tag) {
  const eu = (m?.players || []).find((p) => igual(p.name, nome) && igual(p.tag, tag));
  const rounds = Array.isArray(m?.rounds) ? m.rounds : [];
  if (!eu || !rounds.length || m.metadata?.is_completed === false) return null;
  const meu = (p) => !!p && p.puuid === eu.puuid;
  const aliado = (p) => !!p && igual(p.team, eu.team_id) && !meu(p);
  const n = rounds.length, s = eu.stats || {};
  const saida = {
    id: m.metadata.match_id, em: Date.parse(m.metadata.started_at) || 0, mapa: m.metadata.map?.name || "?", fila: m.metadata.queue?.name || m.metadata.queue?.id || "?",
    filaId: String(m.metadata.queue?.id || ""), patch: m.metadata.game_version || "", agente: eu.agent?.name || "?", rank: eu.tier?.name || "", rounds: n,
    venceu: !!(m.teams || []).find((t) => igual(t.team_id, eu.team_id))?.won,
    placar: ((t) => (t ? `${t.rounds?.won ?? 0}-${t.rounds?.lost ?? 0}` : ""))((m.teams || []).find((t) => igual(t.team_id, eu.team_id))),
    kills: s.kills || 0, deaths: s.deaths || 0, assists: s.assists || 0, score: s.score || 0, dano: s.damage?.dealt || 0,
    hs: s.headshots || 0, bs: s.bodyshots || 0, ls: s.legshots || 0,
    kast: 0, fk: 0, fd: 0, fdAtaque: 0, fdDefesa: 0, roundsAtaque: 0, roundsDefesa: 0, trocado: 0, isolado: 0, trocas: 0, mortesComPosicao: 0,
    distancia: { curta: [0, 0], media: [0, 0], longa: [0, 0] }, armas: {},
  };
  const kills = (m.kills || []).filter((k) => k?.killer && k?.victim);
  const base = rounds[0]?.id === 1 || (!rounds.some((r) => r?.id === 0) && kills.length && Math.min(...kills.map((k) => k.round)) === 1) ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const doRound = kills.filter((k) => k.round - base === i).sort((a, b) => a.time_in_round_in_ms - b.time_in_round_in_ms);
    const ataque = igual(atacante(rounds, i), eu.team_id);
    saida[ataque ? "roundsAtaque" : "roundsDefesa"]++;
    const validas = doRound.filter((k) => !igual(k.killer.team, k.victim.team)); // sem suicídio, spike e fogo amigo
    const minhas = validas.filter((k) => meu(k.killer)), morte = doRound.find((k) => meu(k.victim));
    const assist = doRound.some((k) => (k.assistants || []).some(meu));
    let troca = false;
    if (morte) {
      troca = !igual(morte.killer.team, eu.team_id) && validas.some((k) => aliado(k.killer) && k.victim.puuid === morte.killer.puuid &&
        k.time_in_round_in_ms >= morte.time_in_round_in_ms && k.time_in_round_in_ms - morte.time_in_round_in_ms <= TROCA_MS);
      if (troca) saida.trocado++;
      const perto = (morte.player_locations || []).filter((p) => aliado(p.player)).map((p) => metros(p.location, morte.location)).filter((d) => d !== null);
      if (!igual(morte.killer.team, eu.team_id) && (morte.player_locations || []).length) { saida.mortesComPosicao++; if (!troca && !perto.some((d) => d <= PERTO_M)) saida.isolado++; }
    }
    if (minhas.length || assist || !morte || troca) saida.kast++;
    if (validas[0] && meu(validas[0].killer)) saida.fk++;
    if (validas[0] && meu(validas[0].victim)) { saida.fd++; saida[ataque ? "fdAtaque" : "fdDefesa"]++; }
    for (const k of validas) {
      const ganhei = meu(k.killer), perdi = meu(k.victim);
      if (!ganhei && !perdi) continue;
      const f = faixa(metros((k.player_locations || []).find((p) => p.player?.puuid === k.killer.puuid)?.location, k.location));
      if (f) saida.distancia[f][ganhei ? 0 : 1]++;
      if (ganhei) {
        const arma = k.weapon?.name || "Habilidade"; saida.armas[arma] = (saida.armas[arma] || 0) + 1;
        if (validas.some((o) => aliado(o.victim) && o.killer.puuid === k.victim.puuid && k.time_in_round_in_ms >= o.time_in_round_in_ms && k.time_in_round_in_ms - o.time_in_round_in_ms <= TROCA_MS)) saida.trocas++;
      }
    }
  }
  return saida;
}

const pct = (a, b) => (b > 0 ? arred((a / b) * 100) : null);
function resumo(lista) {
  if (!lista.length) return null;
  const t = (k) => lista.reduce((a, m) => a + (m[k] || 0), 0), r = t("rounds"), tiros = t("hs") + t("bs") + t("ls");
  const dist = {};
  for (const f of ["curta", "media", "longa"]) { const g = lista.reduce((a, m) => a + m.distancia[f][0], 0), p = lista.reduce((a, m) => a + m.distancia[f][1], 0); dist[f] = { ganhos: g, total: g + p, pct: pct(g, g + p) }; }
  const grupo = (k) => Object.values(lista.reduce((o, m) => { const g = (o[m[k]] ||= { nome: m[k], partidas: 0, vitorias: 0, kills: 0, deaths: 0, fd: 0, rounds: 0 }); g.partidas++; g.vitorias += m.venceu ? 1 : 0; g.kills += m.kills; g.deaths += m.deaths; g.fd += m.fd; g.rounds += m.rounds; return o; }, {}))
    .map((g) => ({ ...g, vitoria: pct(g.vitorias, g.partidas), kd: arred(g.kills / Math.max(1, g.deaths), 2) })).sort((a, b) => b.partidas - a.partidas);
  const armas = {}; for (const m of lista) for (const [a, q] of Object.entries(m.armas)) armas[a] = (armas[a] || 0) + q;
  return {
    partidas: lista.length, rounds: r, vitoria: pct(lista.filter((m) => m.venceu).length, lista.length), kd: arred(t("kills") / Math.max(1, t("deaths")), 2),
    adr: arred(t("dano") / r), acs: arred(t("score") / r), hs: pct(t("hs"), tiros), tiros, kast: pct(t("kast"), r), mortes: t("deaths"),
    fk: t("fk"), fd: t("fd"), fdAtaque: pct(t("fdAtaque"), t("roundsAtaque")), fdDefesa: pct(t("fdDefesa"), t("roundsDefesa")),
    trocado: pct(t("trocado"), t("deaths")), isolado: pct(t("isolado"), t("mortesComPosicao")), mortesComPosicao: t("mortesComPosicao"), dist, mapas: grupo("mapa"), agentes: grupo("agente"),
    armas: Object.entries(armas).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([nome, kills]) => ({ nome, kills })),
  };
}

const REGIOES = ["br", "latam", "na", "eu", "ap", "kr"];
async function pedir(caminho, chave, fetchImpl) {
  let resp;
  try { resp = await fetchImpl(`https://api.henrikdev.xyz/valorant/${caminho}`, { headers: { Authorization: chave }, signal: AbortSignal.timeout(45000) }); }
  catch { throw new Error("Não consegui falar com a API de partidas. Confira sua internet e tente de novo."); }
  if (resp.ok) return resp.json();
  let detalhe = ""; try { detalhe = (await resp.json())?.errors?.[0]?.message || ""; } catch {}
  const texto = { 401: "A chave do HenrikDev não foi aceita. Confira em Ajustes.", 403: "A chave do HenrikDev não foi aceita. Confira em Ajustes.", 404: "Conta não encontrada. Confira o nome e a tag em Ajustes.", 429: "Limite de pedidos da API atingido. Espere um minuto e importe de novo." }[resp.status];
  throw Object.assign(new Error(texto || `A API de partidas respondeu com erro ${resp.status}${detalhe ? `: ${String(detalhe).slice(0, 160)}` : ""}.`), { status: resp.status });
}
// Devolve { partidas, regiao, recebidas, fila }. A região vem da própria conta quando a API informa.
async function buscar({ nome, tag, regiao, chave, paginas = 2, fetchImpl = fetch }) {
  if (!REGIOES.includes(regiao)) throw new Error("Região inválida.");
  const id = `${encodeURIComponent(nome)}/${encodeURIComponent(tag)}`;
  try { const r = String((await pedir(`v1/account/${id}`, chave, fetchImpl))?.data?.region || "").toLowerCase(); if (REGIOES.includes(r)) regiao = r; }
  catch (e) { if ([401, 403, 404, 429].includes(e.status)) throw e; } // outra falha aqui não impede a busca
  let recebidas = 0;
  for (const fila of ["competitive", "unrated"]) { // sem ranqueada recente, usa as sem classificação
    const todas = [];
    for (let p = 0; p < paginas; p++) {
      let corpo;
      try { corpo = await pedir(`v4/matches/${regiao}/pc/${id}?size=10&start=${p * 10}&mode=${fila}`, chave, fetchImpl); }
      catch (e) { if (p > 0 && e.status && ![401, 403].includes(e.status)) break; throw e; } // a primeira página já veio
      const dados = Array.isArray(corpo?.data) ? corpo.data : [];
      todas.push(...dados); if (dados.length < 10) break;
    }
    recebidas += todas.length;
    const partidas = todas.map((m) => { try { return normalizar(m, nome, tag); } catch { return null; } }).filter(Boolean);
    if (partidas.length) return { partidas, regiao, recebidas, fila };
  }
  return { partidas: [], regiao, recebidas, fila: null };
}
module.exports = { normalizar, resumo, buscar, REGIOES };
