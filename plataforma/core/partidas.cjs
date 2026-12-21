// Lê partidas da API não oficial HenrikDev (v4). Do próprio jogador guarda o detalhe de cada round;
// dos outros nove, o placar da partida (o mesmo que aparece no fim do jogo) e os duelos com você,
// e, à parte, somas por elo sem nome para saber a média real de cada elo.
"use strict";
const VERSAO = 3, TROCA_MS = 5000, PERTO_M = 15, MINIMO_REF = 15;
const ELOS = ["Iron", "Bronze", "Silver", "Gold", "Platinum", "Diamond", "Ascendant", "Immortal", "Radiant"];
const ELO_PT = { Iron: "Ferro", Bronze: "Bronze", Silver: "Prata", Gold: "Ouro", Platinum: "Platina", Diamond: "Diamante", Ascendant: "Ascendente", Immortal: "Imortal", Radiant: "Radiante" };
const eloDe = (r) => { const e = String(r || "").split(" ")[0]; return ELOS.includes(e) ? e : null; };
const arred = (v, c = 1) => Math.round(v * 10 ** c) / 10 ** c;
const pct = (a, b) => (b > 0 ? arred((a / b) * 100) : null);
const media = (a, b, c = 1) => (b > 0 ? arred(a / b, c) : null);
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

// Tudo que um jogador fez em um round. Vivos são contados pelas kills; reviver (Sage, Clove) não aparece na API.
function roundDe(eu, r, i, doRound, ataca, times) {
  const meu = (p) => !!p && p.puuid === eu.puuid, aliado = (p) => !!p && igual(p.team, eu.team_id) && !meu(p);
  const validas = doRound.filter((k) => !igual(k.killer.team, k.victim.team)); // sem suicídio, spike e fogo amigo
  const minhas = validas.filter((k) => meu(k.killer)), morte = doRound.find((k) => meu(k.victim)), st = (r?.stats || []).find((x) => meu(x.player));
  const golpes = (st?.damage_events || []).reduce((a, d) => { a[0] += d.damage || 0; a[1] += d.headshots || 0; a[2] += d.bodyshots || 0; a[3] += d.legshots || 0; return a; }, [0, 0, 0, 0]);
  const x = { n: i + 1, a: igual(ataca, eu.team_id) ? 1 : 0, v: igual(r?.winning_team, eu.team_id) ? 1 : 0, f: r?.result || "", k: minhas.length, s: doRound.filter((k) => (k.assistants || []).some(meu)).length, m: morte ? 1 : 0,
    dn: golpes[0], hs: golpes[1], bs: golpes[2], ls: golpes[3], b: st?.economy?.loadout_value ?? null, w: st?.economy?.weapon?.name || null,
    fk: validas[0] && meu(validas[0].killer) ? 1 : 0, fd: validas[0] && meu(validas[0].victim) ? 1 : 0, kt: 0, pl: meu(r?.plant?.player) ? 1 : 0, df: meu(r?.defuse?.player) ? 1 : 0 };
  for (const k of minhas) if (validas.some((o) => aliado(o.victim) && o.killer.puuid === k.victim.puuid && k.time_in_round_in_ms >= o.time_in_round_in_ms && k.time_in_round_in_ms - o.time_in_round_in_ms <= TROCA_MS)) x.kt++;
  if (morte) {
    const t = morte.time_in_round_in_ms;
    x.t = Math.round(t / 1000); if (r?.plant && t >= r.plant.round_time_in_ms) x.pp = 1;
    x.tr = !igual(morte.killer.team, eu.team_id) && validas.some((k) => aliado(k.killer) && k.victim.puuid === morte.killer.puuid && k.time_in_round_in_ms >= t && k.time_in_round_in_ms - t <= TROCA_MS) ? 1 : 0;
    if (!igual(morte.killer.team, eu.team_id) && (morte.player_locations || []).length) {
      x.po = 1; const perto = morte.player_locations.filter((p) => aliado(p.player)).map((p) => metros(p.location, morte.location));
      if (!perto.length) x.po = 0; // último vivo do time: não havia com quem jogar junto
      else if (!x.tr && !perto.some((d) => d !== null && d <= PERTO_M)) x.iso = 1;
    }
  }
  const nosso = new Set(times[String(eu.team_id).toLowerCase()] || []), deles = new Set(Object.entries(times).filter(([t]) => t !== String(eu.team_id).toLowerCase()).flatMap(([, l]) => l));
  if (nosso.size >= 2 && deles.size) {
    const clutch = () => { if (!x.cl && nosso.size === 1 && nosso.has(eu.puuid) && deles.size) x.cl = deles.size; };
    for (const k of doRound) { if (meu(k.victim) && x.van === undefined) x.van = nosso.size - deles.size; nosso.delete(k.victim.puuid); deles.delete(k.victim.puuid); clutch(); }
  }
  x.ka = x.k || x.s || !x.m || x.tr ? 1 : 0;
  return x;
}

function normalizar(m, nome, tag) {
  const jogadores = m?.players || [], eu = jogadores.find((p) => igual(p.name, nome) && igual(p.tag, tag)), rounds = Array.isArray(m?.rounds) ? m.rounds : [];
  if (!eu || !rounds.length || m.metadata?.is_completed === false) return null;
  const kills = (m.kills || []).filter((k) => k?.killer && k?.victim), times = {};
  for (const p of jogadores) (times[String(p.team_id).toLowerCase()] ||= []).push(p.puuid);
  const base = rounds[0]?.id === 1 || (!rounds.some((r) => r?.id === 0) && kills.length && Math.min(...kills.map((k) => k.round)) === 1) ? 1 : 0;
  const porRound = rounds.map((_, i) => kills.filter((k) => k.round - base === i).sort((a, b) => a.time_in_round_in_ms - b.time_in_round_in_ms)), lados = rounds.map((_, i) => atacante(rounds, i));
  const rodadasDe = (p) => rounds.map((r, i) => roundDe(p, r, i, porRound[i], lados[i], times));
  const s = eu.stats || {}, rs = rodadasDe(eu), soma = (l, k) => l.reduce((a, r) => a + (r[k] || 0), 0), meuTime = (m.teams || []).find((t) => igual(t.team_id, eu.team_id));
  const ordem = [...jogadores].sort((a, b) => (b.stats?.score || 0) - (a.stats?.score || 0));
  const saida = {
    v: VERSAO, id: m.metadata.match_id, em: Date.parse(m.metadata.started_at) || 0, mapa: m.metadata.map?.name || "?", fila: m.metadata.queue?.name || m.metadata.queue?.id || "?",
    filaId: String(m.metadata.queue?.id || ""), patch: m.metadata.game_version || "", agente: eu.agent?.name || "?", rank: eu.tier?.name || "", rounds: rounds.length,
    venceu: !!meuTime?.won, placar: meuTime ? `${meuTime.rounds?.won ?? 0}-${meuTime.rounds?.lost ?? 0}` : "", pos: ordem.indexOf(eu) + 1, posTime: ordem.filter((p) => igual(p.team_id, eu.team_id)).indexOf(eu) + 1,
    kills: s.kills || 0, deaths: s.deaths || 0, assists: s.assists || 0, score: s.score || 0, dano: s.damage?.dealt || 0, recebido: s.damage?.received || 0, hs: s.headshots || 0, bs: s.bodyshots || 0, ls: s.legshots || 0,
    hab: [eu.ability_casts?.grenade, eu.ability_casts?.ability1, eu.ability_casts?.ability2, eu.ability_casts?.ultimate].map((v) => v || 0),
    kast: soma(rs, "ka"), distancia: { curta: [0, 0], media: [0, 0], longa: [0, 0] }, armas: {}, rs, ref: {},
  };
  for (const k of kills.filter((x) => !igual(x.killer.team, x.victim.team))) {
    const ganhei = k.killer.puuid === eu.puuid; if (!ganhei && k.victim.puuid !== eu.puuid) continue;
    const f = faixa(metros((k.player_locations || []).find((p) => p.player?.puuid === k.killer.puuid)?.location, k.location)); if (f) saida.distancia[f][ganhei ? 0 : 1]++;
    if (ganhei) { const arma = k.weapon?.name || "Habilidade"; saida.armas[arma] = (saida.armas[arma] || 0) + 1; }
  }
  for (const p of jogadores) {
    const elo = eloDe(p.tier?.name), q = p.stats || {}; if (p === eu || !elo) continue;
    const l = rodadasDe(p), g = (saida.ref[elo] ||= { j: 0 });
    for (const [k, v] of Object.entries({ j: 1, r: rounds.length, k: q.kills, d: q.deaths, a: q.assists, sc: q.score, dn: q.damage?.dealt, hs: q.headshots, ti: (q.headshots || 0) + (q.bodyshots || 0) + (q.legshots || 0), ka: soma(l, "ka"), fk: soma(l, "fk"), fd: soma(l, "fd"), tr: soma(l, "tr"), m: soma(l, "m"), vm: l.filter((x) => x.van > 0).length })) g[k] = (g[k] || 0) + (v || 0);
  }
  saida.jg = jogadoresDe(m, eu, rounds, kills);
  return saida;
}

// Os outros nove: placar e, contra os adversários, cada duelo com você (quem matou, arma, distância e dano trocado).
function jogadoresDe(m, eu, rounds, kills) {
  const jogadores = m?.players || [], nRounds = Math.max(1, rounds.length);
  const base = rounds[0]?.id === 1 || (!rounds.some((r) => r?.id === 0) && kills.length && Math.min(...kills.map((k) => k.round)) === 1) ? 1 : 0;
  return jogadores.filter((p) => p !== eu && p?.puuid).map((p) => {
    const q = p.stats || {}, tiros = (q.headshots || 0) + (q.bodyshots || 0) + (q.legshots || 0), inimigo = !igual(p.team_id, eu.team_id);
    const j = { nome: String(p.name || "?"), tag: String(p.tag || ""), time: inimigo ? "inimigo" : "aliado", agente: p.agent?.name || "?", rank: p.tier?.name || "",
      k: q.kills || 0, d: q.deaths || 0, a: q.assists || 0, acs: Math.round((q.score || 0) / nRounds), adr: Math.round((q.damage?.dealt || 0) / nRounds), hs: pct(q.headshots || 0, tiros) };
    if (!inimigo) return j;
    const duelos = [];
    for (const k of kills) {
      const eu1 = k.killer.puuid === eu.puuid && k.victim.puuid === p.puuid, ele = k.killer.puuid === p.puuid && k.victim.puuid === eu.puuid; if (!eu1 && !ele) continue;
      const d = metros((k.player_locations || []).find((x) => x.player?.puuid === k.killer.puuid)?.location, k.location);
      duelos.push({ n: k.round - base + 1, eu: eu1 ? 1 : 0, arma: k.weapon?.name || "Habilidade", m: d === null ? null : Math.round(d), s: Math.round((k.time_in_round_in_ms || 0) / 1000) });
    }
    let dei = 0, levei = 0, cabeca = 0;
    for (const r of rounds) for (const st of r?.stats || []) for (const ev of st.damage_events || []) {
      if (st.player?.puuid === eu.puuid && ev.player?.puuid === p.puuid) { dei += ev.damage || 0; cabeca += ev.headshots || 0; }
      if (st.player?.puuid === p.puuid && ev.player?.puuid === eu.puuid) levei += ev.damage || 0;
    }
    return { ...j, duelo: { matei: duelos.filter((x) => x.eu).length, morri: duelos.filter((x) => !x.eu).length, dei, levei, cabeca, lances: duelos.sort((a, b) => a.n - b.n || a.s - b.s) } };
  }).sort((a, b) => (a.time === b.time ? b.acs - a.acs : a.time === "inimigo" ? -1 : 1));
}

// Perfil de qualquer jogador pelo Riot ID: elo e as últimas ranqueadas dele, com as mesmas contas das suas.
async function perfil({ nome, tag, regiao, chave, fetchImpl = fetch }) {
  const id = `${encodeURIComponent(nome)}/${encodeURIComponent(tag)}`;
  let conta = null; try { conta = (await pedir(`v1/account/${id}`, chave, fetchImpl))?.data; } catch (e) { if ([401, 403, 404, 429].includes(e.status)) throw e; }
  const reg = REGIOES.includes(String(conta?.region || "").toLowerCase()) ? String(conta.region).toLowerCase() : regiao;
  const elo = await buscarElo({ nome, tag, regiao: reg, chave, fetchImpl });
  let lista = [];
  try { const c = await pedir(`v4/matches/${reg}/pc/${id}?size=10&mode=competitive`, chave, fetchImpl); lista = (Array.isArray(c?.data) ? c.data : []).map((m) => { try { return normalizar(m, nome, tag); } catch { return null; } }).filter(Boolean); }
  catch (e) { if ([401, 403, 429].includes(e.status)) throw e; }
  const r = lista.length ? resumo(lista, elo?.tier) : null;
  return { nome, tag, nivel: conta?.account_level ?? null, cartao: conta?.card || null, elo, partidas: lista.length,
    geral: r ? { vitoria: r.vitoria, kd: r.kd, acs: r.acs, adr: r.adr, hs: r.hs, kast: r.kast, abertura: r.abertura, fdr: r.fdr, clutchPct: r.clutchPct } : null, agentes: (r?.agentes || []).slice(0, 3), mapas: (r?.mapas || []).slice(0, 3),
    ultimas: lista.slice(0, 10).map((m) => ({ mapa: m.mapa, agente: m.agente, venceu: m.venceu, placar: m.placar, kills: m.kills, deaths: m.deaths, assists: m.assists, acs: Math.round(m.score / Math.max(1, m.rounds)), em: m.em })) };
}
// Uma partida pelo id (para partidas guardadas antes de existirem os adversários).
async function buscarPartida({ id, regiao, nome, tag, chave, fetchImpl = fetch }) {
  const c = await pedir(`v4/match/${regiao}/${encodeURIComponent(id)}`, chave, fetchImpl);
  return normalizar(c?.data, nome, tag);
}

// Compara você com a média do seu elo e do próximo, medida nas suas próprias partidas.
const mediasDe = (g) => (g && g.j ? { jogadores: g.j, acs: media(g.sc, g.r), adr: media(g.dn, g.r), kd: media(g.k, Math.max(1, g.d), 2), hs: pct(g.hs, g.ti), kast: pct(g.ka, g.r), kpr: media(g.k, g.r, 2), abertura: pct(g.fk, g.fk + g.fd), fkr: pct(g.fk, g.r), fdr: pct(g.fd, g.r), trocado: pct(g.tr, g.m), vantagem: pct(g.vm, g.m) } : null);
const juntar = (lista, filtro) => { const t = { j: 0 }; for (const m of lista) for (const [elo, g] of Object.entries(m.ref || {})) if (filtro(elo)) for (const [k, v] of Object.entries(g)) t[k] = (t[k] || 0) + v; return t; };
const COMPARAR = [["acs", "ACS", ""], ["adr", "ADR", ""], ["kd", "K/D", ""], ["hs", "Tiros na cabeça", "%"], ["kast", "KAST", "%"], ["abertura", "Duelos de abertura vencidos", "%"], ["fkr", "Rounds com a primeira kill", "%"], ["fdr", "Rounds em que morre primeiro", "%", true], ["trocado", "Mortes trocadas pelo time", "%"], ["vantagem", "Mortes com o time em vantagem", "%", true]];
function comparar(lista, meu, rank) {
  const elo = eloDe(rank), i = ELOS.indexOf(elo), prox = i >= 0 ? ELOS[i + 1] : null;
  let a = elo ? mediasDe(juntar(lista, (e) => e === elo)) : null, nome = elo && ELO_PT[elo], b = prox ? mediasDe(juntar(lista, (e) => e === prox)) : null;
  if (!a || a.jogadores < MINIMO_REF) { a = mediasDe(juntar(lista, () => true)); nome = "Suas partidas"; }
  if (!a || a.jogadores < MINIMO_REF) return null;
  if (b && b.jogadores < MINIMO_REF) b = null;
  return { elo: nome, doElo: nome !== "Suas partidas", jogadores: a.jogadores, proximo: b ? ELO_PT[prox] : null, jogadoresProximo: b?.jogadores || 0, linhas: COMPARAR.map(([id, n, unidade, menor]) => ({ id, nome: n, unidade, menorMelhor: !!menor, voce: meu[id], elo: a[id], proximo: b ? b[id] : null })).filter((l) => l.voce !== null && l.elo !== null) };
}

const compra = (r) => (r.n === 1 || r.n === 13 ? "pistola" : r.b === null ? null : r.b < 2000 ? "eco" : r.b < 3900 ? "parcial" : "completa");
function bloco(rs) { // números de um conjunto de rounds
  const t = (k) => rs.reduce((a, r) => a + (r[k] || 0), 0), n = rs.length;
  return { rounds: n, vitoria: pct(t("v"), n), kd: media(t("k"), Math.max(1, t("m")), 2), adr: media(t("dn"), n), kast: pct(t("ka"), n), fk: t("fk"), fd: t("fd"), hs: pct(t("hs"), t("hs") + t("bs") + t("ls")), kills: t("k"), mortes: t("m") };
}
// Quanto um tipo de morte custa: compara com os rounds em que você também morreu, mas de outro jeito.
function custo(rs, teste) {
  const mortes = rs.filter((r) => r.m), com = mortes.filter(teste), sem = mortes.filter((r) => !teste(r)), v = (l) => pct(l.filter((r) => r.v).length, l.length);
  if (com.length < 8 || sem.length < 8) return null;
  return { vezes: com.length, mortes: mortes.length, parte: pct(com.length, mortes.length), vitoriaCom: v(com), vitoriaSem: v(sem), peso: arred((com.length / rs.length) * (v(sem) - v(com))) };
}
// Só entram tipos de morte comparáveis. Morrer em vantagem fica fora: quem está em vantagem já vence mais, então o certo é comparar a frequência com a do elo.
const CEDO = 25, TESTES = { primeiro: (r) => r.fd, cedo: (r) => r.t < CEDO, isolado: (r) => r.iso };

function resumo(lista, rankAtual) {
  if (!lista.length) return null;
  const t = (k) => lista.reduce((a, m) => a + (m[k] || 0), 0), rs = lista.flatMap((m) => m.rs || []), q = (k, l = rs) => l.reduce((a, r) => a + (r[k] || 0), 0), n = t("rounds"), tiros = t("hs") + t("bs") + t("ls"), mortes = q("m");
  const atk = rs.filter((r) => r.a), def = rs.filter((r) => !r.a), dist = {};
  for (const f of ["curta", "media", "longa"]) { const g = lista.reduce((a, m) => a + m.distancia[f][0], 0), p = lista.reduce((a, m) => a + m.distancia[f][1], 0); dist[f] = { ganhos: g, total: g + p, pct: pct(g, g + p) }; }
  const grupo = (k) => Object.entries(lista.reduce((o, m) => { (o[m[k]] ||= []).push(m); return o; }, {})).map(([nome, ms]) => {
    const u = (x) => ms.reduce((a, m) => a + (m[x] || 0), 0), r = u("rounds"), l = ms.flatMap((m) => m.rs || []);
    return { nome, partidas: ms.length, rounds: r, vitorias: ms.filter((m) => m.venceu).length, vitoria: pct(ms.filter((m) => m.venceu).length, ms.length), kd: media(u("kills"), Math.max(1, u("deaths")), 2), adr: media(u("dano"), r), acs: media(u("score"), r), hs: pct(u("hs"), u("hs") + u("bs") + u("ls")), kast: pct(u("kast"), r), fk: q("fk", l), fd: q("fd", l), ataque: bloco(l.filter((x) => x.a)).vitoria, defesa: bloco(l.filter((x) => !x.a)).vitoria };
  }).sort((a, b) => b.partidas - a.partidas);
  const kills = {}; for (const m of lista) for (const [a, v] of Object.entries(m.armas)) kills[a] = (kills[a] || 0) + v;
  const armas = [...new Set([...Object.keys(kills), ...rs.map((r) => r.w).filter(Boolean)])].map((nome) => { const b = bloco(rs.filter((r) => r.w === nome)); return { nome, kills: kills[nome] || 0, rounds: b.rounds, adr: b.adr, hs: b.hs, vitoria: b.vitoria }; }).filter((a) => a.kills || a.rounds >= 3).sort((a, b) => b.kills - a.kills).slice(0, 12);
  const fk = q("fk"), fd = q("fd"), morto = rs.filter((r) => r.m && r.t !== undefined), clutch = [1, 2, 3, 4, 5].map((x) => { const l = rs.filter((r) => r.cl === x); return { contra: x, tentativas: l.length, vencidos: q("v", l) }; });
  const saida = {
    partidas: lista.length, rounds: n, vitoria: pct(lista.filter((m) => m.venceu).length, lista.length), vitoriaRounds: pct(q("v"), rs.length), kd: media(t("kills"), Math.max(1, t("deaths")), 2), kda: media(t("kills") + t("assists"), Math.max(1, t("deaths")), 2),
    adr: media(t("dano"), n), saldoDano: media(t("dano") - t("recebido"), n), acs: media(t("score"), n), kills: t("kills"), assists: t("assists"), mortes, kpr: media(t("kills"), n, 2), dpr: media(t("deaths"), n, 2), apr: media(t("assists"), n, 2),
    hs: pct(t("hs"), tiros), bs: pct(t("bs"), tiros), ls: pct(t("ls"), tiros), tiros, kast: pct(t("kast"), n), sobrevive: pct(rs.length - mortes, rs.length), pos: media(t("pos"), lista.length),
    fk, fd, abertura: pct(fk, fk + fd), fkr: pct(fk, n), fdr: pct(fd, n), comFk: bloco(rs.filter((r) => r.fk)).vitoria, comFd: bloco(rs.filter((r) => r.fd)).vitoria, fdAtaque: pct(q("fd", atk), atk.length), fdDefesa: pct(q("fd", def), def.length),
    trocado: pct(q("tr"), mortes), vantagem: pct(rs.filter((r) => r.van > 0).length, mortes), posPlant: pct(q("pp"), mortes), trocas: q("kt"), isolado: pct(q("iso"), q("po")), mortesComPosicao: q("po"), plants: q("pl"), defuses: q("df"), hab: [0, 1, 2, 3].map((i) => media(lista.reduce((a, m) => a + (m.hab?.[i] || 0), 0), lista.length)),
    ataque: bloco(atk), defesa: bloco(def), multi: [2, 3, 4, 5].map((x) => ({ kills: x, vezes: rs.filter((r) => (x === 5 ? r.k >= 5 : r.k === x)).length })), clutch, clutchPct: pct(clutch.reduce((a, c) => a + c.vencidos, 0), clutch.reduce((a, c) => a + c.tentativas, 0)),
    economia: ["pistola", "eco", "parcial", "completa"].map((c) => ({ compra: c, ...bloco(rs.filter((r) => compra(r) === c)) })), tempo: { media: media(q("t", morto), morto.length, 0), cedo: pct(morto.filter((r) => r.t < CEDO).length, morto.length), meio: pct(morto.filter((r) => r.t >= CEDO && r.t < 60).length, morto.length), tarde: pct(morto.filter((r) => r.t >= 60).length, morto.length) },
    custos: Object.fromEntries(Object.entries(TESTES).map(([k, f]) => [k, custo(rs, f)])), dist, mapas: grupo("mapa"), agentes: grupo("agente"), armas,
    forma: [...lista].sort((a, b) => a.em - b.em).slice(-20).map((m) => ({ em: m.em, mapa: m.mapa, venceu: m.venceu, placar: m.placar, adr: media(m.dano, m.rounds, 0), acs: media(m.score, m.rounds, 0), kd: media(m.kills, Math.max(1, m.deaths), 2), hs: pct(m.hs, m.hs + m.bs + m.ls) })),
  };
  const rank = rankAtual || [...lista].sort((a, b) => b.em - a.em).find((m) => eloDe(m.rank))?.rank || null;
  saida.rank = rank; saida.comparacao = comparar(lista, saida, rank);
  return saida;
}
const filtrar = (lista, { ultimas, mapa, agente } = {}) => { const l = lista.filter((m) => (!mapa || m.mapa === mapa) && (!agente || m.agente === agente)); return ultimas > 0 ? l.slice(0, ultimas) : l; };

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
async function buscar({ nome, tag, regiao, chave, paginas = 2, inicio = 0, filas = ["competitive", "unrated"], fetchImpl = fetch }) {
  if (!REGIOES.includes(regiao)) throw new Error("Região inválida.");
  const id = `${encodeURIComponent(nome)}/${encodeURIComponent(tag)}`;
  try { const r = String((await pedir(`v1/account/${id}`, chave, fetchImpl))?.data?.region || "").toLowerCase(); if (REGIOES.includes(r)) regiao = r; }
  catch (e) { if ([401, 403, 404, 429].includes(e.status)) throw e; } // outra falha aqui não impede a busca
  let recebidas = 0;
  for (const fila of filas) { // sem ranqueada recente, usa as sem classificação
    const todas = [];
    for (let p = 0; p < paginas; p++) {
      let corpo;
      try { corpo = await pedir(`v4/matches/${regiao}/pc/${id}?size=10&start=${inicio + p * 10}&mode=${fila}`, chave, fetchImpl); }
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
// Elo, RR e pico. Só complementa: se falhar, as partidas continuam valendo.
async function buscarElo({ nome, tag, regiao, chave, fetchImpl = fetch }) {
  try {
    const d = (await pedir(`v3/mmr/${regiao}/pc/${encodeURIComponent(nome)}/${encodeURIComponent(tag)}`, chave, fetchImpl))?.data, c = d?.current; if (!eloDe(c?.tier?.name)) return null;
    const ato = (d.seasonal || []).filter((s) => s.games > 0).at(-1);
    return { tier: c.tier.name, rr: c.rr ?? null, ultima: c.last_change ?? null, pico: eloDe(d.peak?.tier?.name) ? { tier: d.peak.tier.name, ato: d.peak.season?.short || "" } : null, ato: ato ? { nome: ato.season?.short || "", vitorias: ato.wins, partidas: ato.games } : null };
  } catch { return null; }
}
module.exports = { normalizar, resumo, filtrar, buscar, buscarElo, perfil, buscarPartida, eloDe, ELOS, ELO_PT, REGIOES, VERSAO };
