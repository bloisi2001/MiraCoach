"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), http = require("node:http");
const C = require("../core/catalogo.cjs"), T = require("../core/treino.cjs"), P = require("../core/partidas.cjs"), D = require("../core/diagnostico.cjs"), G = require("../core/coach.cjs"), M = require("../core/motor.cjs");
const { criar } = require("../index.cjs");
const AGORA = Date.parse("2026-12-18T15:00:00Z");

function corpo(codigo, o = {}) {
  const { n = 40, over = 0.5, first = 0.4, moving = 0.5, pre = 0.8 } = o;
  const vidas = Array.from({ length: n }, (_, i) => ({ actorId: i, seenTick: i * 100, killTick: i * 100 + 64, killFromTick: i * 100, firstHit: i < n * first, secondHit: null, firstMoving: i < n * moving,
    approach: { amplitudeDeg: 10, radiusDeg: 1, stopAlongDeg: 0, stop: i < n * over ? "over" : "on", straightness: 1 } }));
  return { codigo, nome: "x", tipo: "aim", mapa: "ascent", fim: "time", vidas, preaim: { countedSeconds: 40, ok: pre, low: 1 - pre, high: 0 },
    resultado: { scoring: o.tracking ? "tracking" : "clicking", duration: 60, score: 1000, shots: 50, hits: 30, kills: n, coverage: 30, flashesFaced: 4, flashesBlinded: 2 } };
}
// 10 jogadores: "eu" e a1..a4 no Red, b1..b5 no Blue.
function partida(id, rounds) {
  const ref = (p) => ({ puuid: p, name: p, tag: "BR1", team: p[0] === "b" ? "Blue" : "Red" }), kills = [], rs = [];
  rounds.forEach((ks, i) => { rs.push({ id: i, plant: i === 0 ? { player: ref("a1") } : null, stats: [] }); for (const [k, v, t, kx = 0, vx = 500, perto = []] of ks) kills.push({ round: i, time_in_round_in_ms: t, killer: ref(k), victim: ref(v), assistants: [], location: { x: vx, y: 0 }, weapon: { name: "Vandal" }, player_locations: [{ player: ref(k), location: { x: kx, y: 0 } }, ...perto.map(([p, x]) => ({ player: ref(p), location: { x, y: 0 } }))] }); });
  return { metadata: { match_id: id, map: { name: "Split" }, started_at: "2026-12-17T20:00:00Z", is_completed: true, queue: { id: "competitive", name: "Competitive" } }, players: ["eu", "a1", "b1"].map((p) => ({ puuid: p, name: p, tag: "BR1", team_id: p[0] === "b" ? "Blue" : "Red", agent: { name: "Jett" }, tier: { name: "Gold 1" }, stats: { score: 4000, kills: 3, deaths: 2, assists: 0, headshots: 1, bodyshots: 8, legshots: 1, damage: { dealt: 600 } } })),
    teams: [{ team_id: "Red", won: true, rounds: { won: 3, lost: 1 } }, { team_id: "Blue", won: false, rounds: { won: 1, lost: 3 } }], rounds: rs, kills };
}
const quatro = [
  [["eu", "b1", 1000, 0, 500], ["b2", "eu", 2000, 3000, 0, [["a1", 100]]], ["a1", "b2", 4000]], // fk; morto a 30 m e trocado em 2 s
  [["b1", "eu", 1000, 0, 500, [["a1", 9000]]], ["a1", "b1", 7000]], // fd, sem troca (6 s), aliado a 85 m: isolado, fora do KAST
  [["b1", "a1", 1000], ["eu", "b1", 3000, 0, 1500]], // eu troco o a1
  [["eu", "eu", 500]], // suicídio: conta como morte, não como primeira morte
];

test("todo treino do catálogo existe no trainer", () => {
  const dir = path.join(__dirname, "../../trainer/scenarios"); if (!fs.existsSync(dir)) return;
  const nomes = new Map(fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => { const i = JSON.parse(fs.readFileSync(path.join(dir, f))).item; return [i.shareCode, i.name]; }));
  for (const c of [...Object.keys(C.TREINOS), ...C.AVALIACAO, ...Object.values(C.HABILIDADES).flatMap((h) => h.treinos)]) { assert.ok(nomes.has(c), c); assert.ok(C.TREINOS[c], c); }
  for (const [mapa, [a]] of Object.entries(C.MAPAS)) assert.match(nomes.get(a), new RegExp(mapa, "i"));
});
test("rodada: contagens e notas", () => {
  const r = T.rodada(corpo("x"), [{ movement: 0 }, { movement: 0.5 }, { movement: 0.005 }, { movement: 2 }], AGORA), n = T.notas([r]).habilidades;
  assert.equal(n.flick.valor, 50); assert.equal(n.primeiro.valor, 40); assert.equal(n.estabilidade.valor, 50); assert.equal(n.mira.valor, 80); assert.equal(n.parado.valor, 50); assert.equal(n.flash.valor, 50);
  assert.equal(n.tracking.valor, null); assert.equal(T.notas([r]).abateMs, 500); assert.match(T.dicaDaRodada(r), /passou do alvo em 50%/);
  assert.equal(T.rodada({ resultado: { duration: 2 } }), null); assert.equal(T.rodada({ resultado: null }), null);
});
test("partida: KAST, trocas, primeira morte, lado e distância", () => {
  const m = P.normalizar(partida("m1", quatro), "EU", "br1");
  assert.equal(m.rounds, 4); assert.equal(m.kast, 2); assert.equal(m.fk, 1); assert.equal(m.fd, 1); assert.equal(m.fdAtaque, 1); assert.equal(m.roundsAtaque, 4);
  assert.equal(m.trocado, 1); assert.equal(m.trocas, 1); assert.equal(m.isolado, 1); assert.deepEqual(m.distancia, { curta: [1, 1], media: [1, 0], longa: [0, 1] });
  const r = P.resumo([m]); assert.equal(r.hs, 10); assert.equal(r.adr, 150); assert.equal(r.kast, 50); assert.equal(r.mapas[0].nome, "Split");
  assert.equal(P.normalizar(partida("m1", quatro), "outro", "x"), null);
  assert.ok(!JSON.stringify(m).includes("puuid"));
});
test("plano: avaliação, depois foco, depois sobe a dificuldade", () => {
  let p = D.montarPlano(D.diagnosticar([], null, AGORA), [], AGORA); assert.equal(p.tipo, "avaliacao"); assert.equal(p.itens.length, 6);
  const rs = C.AVALIACAO.map((c) => T.rodada(corpo(c), null, AGORA)), d = D.diagnosticar(rs, null, AGORA); p = D.montarPlano(d, rs, AGORA);
  assert.equal(p.tipo, "treino"); assert.ok(p.foco); for (const i of p.itens) assert.ok(C.TREINOS[i.codigo]);
  const facil = "42892b6f8794298d", boas = Array.from({ length: 3 }, () => T.rodada(corpo(facil, { pre: 0.9 }), null, AGORA));
  assert.equal(D.dificuldade(facil, boas), "0a18b502eae99be7"); assert.equal(D.dificuldade(facil, boas.slice(1)), facil);
});
test("partida só vira mecânica confirmada com prova do trainer", () => {
  const base = P.resumo(Array.from({ length: 6 }, (_, i) => ({ ...P.normalizar(partida("m" + i, quatro), "eu", "BR1"), bs: 90, hs: 5 })));
  const est = (rs) => D.diagnosticar(rs, base, AGORA).achados.find((a) => a.id === "partida_hs").estado;
  assert.equal(est([]), "precisa de teste");
  assert.equal(est([1, 2].map(() => T.rodada(corpo("x", { pre: 0.3 }), null, AGORA))), "confirmado");
  assert.equal(est([1, 2].map(() => T.rodada(corpo("x", { pre: 0.95 }), null, AGORA))), "não é mecânica");
});
const contexto = () => { const rs = C.AVALIACAO.map((c) => T.rodada(corpo(c), null, AGORA)), diag = D.diagnosticar(rs, null, AGORA), plano = D.montarPlano(diag, rs, AGORA); return { diag, plano, dados: G.entrada(diag, plano, null) }; };
test("coach: tira número, achado e treino inventados e mantém o resto", () => {
  const { diag, plano, dados } = contexto(), bom = G.semIA(diag, plano); assert.deepEqual(G.conferir(bom, dados), bom);
  assert.equal(G.conferir({ ...bom, resumo: "Você erra 93% dos tiros. Treine a puxada." }, dados).resumo, "Treine a puxada.");
  assert.equal(G.conferir({ ...bom, resumo: "Você erra 93%." }, dados), null);
  const p = bom.prioridades[0], s = G.conferir({ ...bom, prioridades: [{ ...p, achadoId: "inventado" }, { ...p, porQue: "Erra 93%.", treinoIds: ["zzz", p.treinoIds[0]] }] }, dados);
  assert.equal(s.prioridades.length, 1); assert.equal(s.prioridades[0].porQue, p.porQue); assert.deepEqual(s.prioridades[0].treinoIds, [p.treinoIds[0]]);
  assert.deepEqual(G.conferir({ resposta: "Faça 5 minutos. Acertou 93%.", treinoIds: [] }, { ...dados, achados: [] }, "e em 5 minutos?"), { resposta: "Faça 5 minutos.", treinoIds: [] });
});
test("coach: uma chamada por pedido, formato, reserva e erros com o motivo certo", async () => {
  const { diag, plano, dados } = contexto(), bom = G.semIA(diag, plano);
  const ok = (o, extra = {}) => ({ status: 200, ok: true, json: async () => ({ candidates: [{ content: { parts: [{ thought: true, text: "pensando" }, { text: typeof o === "string" ? o : JSON.stringify(o) }] }, ...extra }] }) });
  const erro = (status, message) => ({ status, ok: false, text: async () => JSON.stringify({ error: { message } }) });
  const rodar = async (...fila) => { const p = []; const r = await G.gerar({ chave: "segredo", dados, fetchImpl: async (u, o) => { p.push([u, JSON.parse(o.body)]); const x = fila.shift(); if (x instanceof Error) throw x; return x; } }); return [r, p]; };
  let [r, p] = await rodar(ok(bom)); assert.equal(r.modelo, "gemini-3.8-flash"); assert.equal(p.length, 1); assert.equal(p[0][1].generationConfig.thinkingConfig.thinkingLevel, "low"); assert.ok(!p[0][0].includes("segredo"));
  [r, p] = await rodar(ok("```json\n" + JSON.stringify(bom) + "\n```")); assert.equal(r.ok, true);
  [r, p] = await rodar(erro(400, "Unknown name"), ok(bom)); assert.equal(r.ok, true); assert.ok(p[1][1].generationConfig.responseFormat);
  [r, p] = await rodar(erro(429, "quota"), ok(bom)); assert.equal(r.modelo, "gemini-3.5-flash-lite");
  [r, p] = await rodar(ok({ ...bom, resumo: "Errou 93%." })); assert.equal(r.ok, false); assert.equal(p.length, 1);
  [r, p] = await rodar(ok('{"resumo":', { finishReason: "MAX_TOKENS" })); assert.match(r.erro, /incompleto \(MAX_TOKENS\)/); assert.equal(p.length, 1);
  [r, p] = await rodar(erro(400, "API key not valid")); assert.match(r.erro, /chave/); assert.equal(p.length, 1);
  [r, p] = await rodar(Object.assign(new Error("fetch failed"), { cause: { code: "ECONNRESET" } })); assert.match(r.erro, /ECONNRESET/); assert.equal(p.length, 1);
  const lento = await G.gerar({ chave: "x", dados, espera: 30, fetchImpl: (u, o) => new Promise((_, no) => { const t = setTimeout(() => {}, 5000); o.signal.addEventListener("abort", () => { clearTimeout(t); no(o.signal.reason); }); }) }); assert.match(lento.erro, /demorou/);
});
test("motor: só usa instalação completa", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "mc-")); assert.equal(M.procurar(d), null);
  fs.mkdirSync(path.join(d, "resources/native"), { recursive: true }); fs.writeFileSync(path.join(d, "resources/native/aimval-engine.exe"), ""); assert.equal(M.estado(M.procurar(d)).modo, "web");
  fs.mkdirSync(path.join(d, "resources/native/assets-local/content"), { recursive: true }); assert.equal(M.estado(M.procurar(d)).modo, "nativo");
});
test("servidor: rodada, chaves, importação, idade e proteção", async (t) => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mc-")), cifra = { disponivel: () => true, fechar: (s) => Buffer.from(s).toString("hex"), abrir: (s) => Buffer.from(s, "hex").toString() };
  const vistos = []; let hora = AGORA;
  const m = criar({ pasta, cifra, agora: () => hora, plataforma: "linux", fetchImpl: async (u, o) => { vistos.push([u, o.headers]); if (u.includes("/v1/account/")) return { ok: true, status: 200, json: async () => ({ data: { region: "br" } }) }; return { ok: true, status: 200, json: async () => ({ data: [partida("m1", quatro)] }) }; } });
  let porta; const s = http.createServer(async (q, r) => { if (!(await m.atender(q, r, porta))) r.writeHead(404).end("trainer"); }); await new Promise((ok) => s.listen(0, "127.0.0.1", ok)); porta = s.address().port; t.after(() => s.close());
  const ir = async (rota, b, h = { "X-MiraCoach": "1" }) => { const r = await fetch(`http://127.0.0.1:${porta}/coach/api/${rota}`, b ? { method: "POST", headers: h, body: JSON.stringify(b) } : {}); return [r.status, await r.json()]; };
  assert.equal((await ir("rodada", corpo("x"), {}))[0], 403);
  m.resultadoNativo({ shootingErrors: [{ movement: 0 }] }); assert.match((await ir("rodada", corpo(C.AVALIACAO[0])))[1].dica, /alvo/);
  m.resultadoNativo({ watch: {}, shootingErrors: [] }); assert.equal((await ir("rodada", corpo("x")))[1].ignorada, true);
  assert.equal((await ir("config", { riotId: "sem tag" }))[0], 400);
  const [, c] = await ir("config", { riotId: "eu jogador#BR1", regiao: "br", henrik: "HDEV-abc", gemini: "chaveG" }); assert.equal(c.temHenrik, true); assert.ok(!JSON.stringify(c).includes("chaveG"));
  assert.ok(!fs.readFileSync(path.join(pasta, "config.json"), "utf8").includes("chaveG"));
  await ir("config", { riotId: "eu#BR1" }); assert.equal((await ir("config", { riotId: "eua#BR1" }))[0], 200); // 3+ letras
  assert.match((await ir("analisar", {}))[1].erro, /18 anos/);
  const [st, e] = await ir("estado"); assert.equal(st, 200); assert.equal(e.totalRodadas, 1); assert.equal(e.plano.itens[0].feitas, 1); assert.equal(e.motor.modo, "web");
  assert.match((await ir("importar", {}))[1].erro, /não consegui ler/); assert.match((await ir("estado"))[1].erroImportar, /não consegui ler/); assert.match(vistos[1][0], /v4\/matches\/br\/pc\/eua\/BR1\?size=10&start=0&mode=competitive/); assert.equal(vistos[0][1].Authorization, "HDEV-abc");
  const r = await fetch(`http://127.0.0.1:${porta}/coach/..%2findex.cjs`); assert.equal(r.status, 404); assert.equal(await (await fetch(`http://127.0.0.1:${porta}/aim`)).text(), "trainer");
  await ir("apagar", {}); assert.equal((await ir("estado"))[1].totalRodadas, 0); assert.ok(!fs.existsSync(path.join(pasta, "config.json")));
});
test("importar: região da conta, sem ranqueada usa unrated, erros claros", async () => {
  const pedidos = [], ok = (j) => ({ ok: true, status: 200, json: async () => j });
  const api = (conta, partidas) => async (u) => { pedidos.push(u); return u.includes("/account/") ? conta : partidas(u); };
  const base = { nome: "EU", tag: "br1", regiao: "br", chave: "k" };
  const r = await P.buscar({ ...base, fetchImpl: api(ok({ data: { region: "na" } }), (u) => ok({ data: u.includes("unrated") ? [partida("m1", quatro)] : [] })) });
  assert.equal(r.partidas.length, 1); assert.equal(r.regiao, "na"); assert.equal(r.fila, "unrated"); assert.ok(pedidos[1].includes("/na/pc/EU/br1"));
  const erro = (s) => ({ ok: false, status: s, json: async () => ({ errors: [{ message: "x" }] }) });
  await assert.rejects(P.buscar({ ...base, fetchImpl: async () => erro(401) }), /chave/); await assert.rejects(P.buscar({ ...base, fetchImpl: async () => erro(404) }), /Conta não encontrada/);
  assert.equal((await P.buscar({ ...base, fetchImpl: api(erro(500), () => ok({ data: [partida("m1", quatro)] })) })).partidas.length, 1); // conta fora do ar não impede
});
test("imagens: todo mapa, agente, elo e arma usados nas telas existem no trainer", () => {
  const raiz = path.join(__dirname, "../../trainer"); if (!fs.existsSync(path.join(raiz, "base"))) return;
  const { img, MAPA_ARQ, ELOS, ARMAS } = new Function("addEventListener", "HTMLImageElement", fs.readFileSync(path.join(__dirname, "../ui/imagens.js"), "utf8") + ";return { img, MAPA_ARQ, ELOS, ARMAS };")(() => {}, Object);
  const tem = (u) => assert.ok((u.startsWith("/studio/") ? [path.join(raiz, "app", u)] : [path.join(raiz, "app/site", u), path.join(raiz, "base", u)]).some((f) => fs.existsSync(f)), u);
  for (const m of Object.keys(MAPA_ARQ)) tem(img.mapa(m)); for (const t of Object.values(C.TREINOS)) tem(img.treino(t.nome)); for (const r of Object.keys(ELOS)) tem(img.elo(r + " 1").src); for (const a of ARMAS) tem(img.arma(a));
  for (const a of ["Jett", "Raze", "KAY/O", "Killjoy", "Brimstone", "Omen", "Clove", "Vyse", "Tejo", "Waylay"]) { tem(img.agente(a)); tem(img.rosto(a)); }
  assert.equal(img.elo("Gold 2").nome, "Ouro 2"); assert.equal(img.elo("Unrated"), null);
});
test("idioma: toda descrição de treino aparece em português", () => {
  const raiz = path.join(__dirname, "../../trainer"); if (!fs.existsSync(path.join(raiz, "scenarios"))) return;
  const { traduzir } = require("../idioma.cjs"), oficial = JSON.parse(fs.readFileSync(path.join(raiz, "app/i18n/pt-BR.json"), "utf8"));
  for (const f of fs.readdirSync(path.join(raiz, "scenarios")).filter((f) => f.endsWith(".json"))) { const d = JSON.parse(fs.readFileSync(path.join(raiz, "scenarios", f), "utf8")).item.description; if (d) assert.ok(oficial[d] || traduzir(d), d); }
});
