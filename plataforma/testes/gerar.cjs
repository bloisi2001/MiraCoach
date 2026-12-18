// Gera partidas fictícias completas, no formato v4 da API, para testes e demonstração.
"use strict";
function sorte(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function partidaFicticia({ id, seed = 1, em = Date.now(), mapa = "Split", agente = "Jett", elo = "Gold 2", nome = "eu", tag = "BR1", fraco = 1 }) {
  const rnd = sorte(seed + 11); rnd(); const ag = ["Jett", "Omen", "Sova", "Sage", "Raze", "Reyna", "Viper", "Cypher", "Breach", "Killjoy"], elos = [elo, elo, elo, elo, elo, elo, "Platinum 1", "Platinum 1", "Platinum 2", "Silver 3"];
  const ps = Array.from({ length: 10 }, (_, i) => ({ puuid: "p" + i, name: i ? "outro" + i : nome, tag: i ? "X" + i : tag, team_id: i < 5 ? "Red" : "Blue", agent: { name: i ? ag[i] : agente }, tier: { name: elos[i] }, ability_casts: { grenade: 10, ability1: 14, ability2: 8, ultimate: 3 }, stats: { score: 0, kills: 0, deaths: 0, assists: 0, headshots: 0, bodyshots: 0, legshots: 0, damage: { dealt: 0, received: 0 } } }));
  const ref = (p) => ({ puuid: p.puuid, name: p.name, tag: p.tag, team: p.team_id }), rounds = [], kills = [], placar = { Red: 0, Blue: 0 };
  for (let n = 0; placar.Red < 13 && placar.Blue < 13; n++) {
    const ataca = n < 12 ? "Red" : "Blue", compra = [0, 12].includes(n) ? 800 : [1, 13].includes(n) ? 1500 : rnd() < 0.2 ? 2900 : 4500, vivos = new Set(ps), st = new Map(ps.map((p) => [p, { player: ref(p), stats: {}, damage_events: [], economy: { loadout_value: compra, weapon: { name: compra < 1000 ? "Ghost" : compra < 2000 ? "Sheriff" : compra < 4000 ? "Spectre" : rnd() < 0.65 ? "Vandal" : "Phantom" } } }]));
    const forca = (p) => (p === ps[0] ? 0.8 * fraco : 1), time = (t) => [...vivos].filter((p) => p.team_id === t), escolher = (l) => l[Math.floor(rnd() * l.length)]; let t = 9000 + rnd() * 16000, plant = null;
    while (time("Red").length && time("Blue").length && t < 100000) {
      if (!plant && t > 40000 && rnd() < 0.5) plant = { round_time_in_ms: t - 500, site: "A", player: ref(escolher(time(ataca))), location: { x: 0, y: 0 } };
      let a = escolher([...vivos]), b = escolher(time(a.team_id === "Red" ? "Blue" : "Red")); if (b === ps[0] ? rnd() > 1.1 : a === ps[0] && rnd() > forca(a)) [a, b] = [b, a];
      const x = rnd() * 4000, d = 500 + rnd() * 3000, tiros = 1 + Math.floor(rnd() * 4), hs = rnd() < (a === ps[0] ? 0.16 : 0.27) ? 1 : 0, dano = 110 + Math.floor(rnd() * 50), as = rnd() < 0.35 ? escolher(time(a.team_id).filter((p) => p !== a)) : null;
      st.get(a).damage_events.push({ player: ref(b), damage: dano, headshots: hs, bodyshots: tiros, legshots: rnd() < 0.12 ? 1 : 0 });
      a.stats.kills++; a.stats.score += 230; a.stats.headshots += hs; a.stats.bodyshots += tiros; a.stats.legshots += st.get(a).damage_events.at(-1).legshots; a.stats.damage.dealt += dano; b.stats.deaths++; b.stats.damage.received += dano; if (as) { as.stats.assists++; as.stats.score += 50; }
      kills.push({ round: n, time_in_round_in_ms: Math.round(t), killer: ref(a), victim: ref(b), assistants: as ? [ref(as)] : [], weapon: { name: st.get(a).economy.weapon.name }, location: { x: x + d, y: 0 }, player_locations: [...vivos].filter((p) => p !== b).map((p) => ({ player: ref(p), location: p === a ? { x, y: 0 } : { x: x + d + (rnd() - 0.5) * 6000, y: 0 } })) });
      vivos.delete(b); t += rnd() < 0.4 ? 1500 : 4000 + rnd() * 14000;
    }
    const v = !time("Red").length ? "Blue" : !time("Blue").length ? "Red" : plant ? ataca : ataca === "Red" ? "Blue" : "Red"; placar[v]++;
    rounds.push({ id: n, winning_team: v, result: time("Red").length && time("Blue").length ? (plant ? "Detonate" : "Round timer expired") : "Elimination", plant, defuse: null, stats: [...st.values()] });
  }
  return { metadata: { match_id: id, map: { name: mapa }, started_at: new Date(em).toISOString(), is_completed: true, queue: { id: "competitive", name: "Competitive" } }, players: ps, rounds, kills, teams: ["Red", "Blue"].map((x) => ({ team_id: x, won: placar[x] === 13, rounds: { won: placar[x], lost: rounds.length - placar[x] } })) };
}
module.exports = { partidaFicticia };
