// MiraCoach: encaixa tracker, coach e telas dentro do trainer. Quem chama é trainer/app/main.js (ver aplicar.mjs).
"use strict";
const fs = require("node:fs"), path = require("node:path");
const treino = require("./core/treino.cjs"), partidas = require("./core/partidas.cjs"), diagnostico = require("./core/diagnostico.cjs");
const coach = require("./core/coach.cjs"), motor = require("./core/motor.cjs"), { TREINOS } = require("./core/catalogo.cjs");
const UI = path.join(__dirname, "ui");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".ico": "image/vnd.microsoft.icon" };

function criar({ pasta, cifra, fetchImpl = (...a) => globalThis.fetch(...a), agora = () => Date.now(), escolherPasta, plataforma }) {
  const g = require("./core/guarda.cjs").criar(pasta, cifra);
  const config = () => g.ler("config.json", {});
  const mudarConfig = (m) => g.gravar("config.json", { ...config(), ...m });
  let achado = motor.procurar(config().pastaMotor, { plataforma });
  if (achado?.pronto) Object.assign(process.env, { AIM_NATIVE_ROOT: achado.native, AIM_NATIVE_EXE: achado.exe, MIRACOACH_UPSTREAM: achado.resources });
  let nativo = null, importando = null, ocupado = false; const perfis = new Map();

  let cache = null; // as partidas guardam cada round; ler o arquivo a cada pedido seria lento
  const todasAsPartidas = () => (cache ||= g.ler("partidas.json", []));
  const gravarPartidas = (l) => { cache = l; g.gravar("partidas.json", l); };
  const listaPartidas = () => todasAsPartidas().filter((m) => m.v === partidas.VERSAO); // o formato antigo não tem os rounds
  const ehRanqueada = (m) => /competitive/i.test(m.filaId + m.fila);
  const paraAnalise = () => { const l = listaPartidas(), r = l.filter(ehRanqueada); return (r.length >= 5 ? r : l).slice(0, 40); }; // as mais recentes valem mais
  const publica = ({ rs, ref, armas, distancia, jg, ...m }) => m;
  function painel() {
    const rodadas = g.rodadas(), resumo = partidas.resumo(paraAnalise(), config().elo?.tier), diag = diagnostico.diagnosticar(rodadas, resumo, agora());
    const dia = new Date(agora()).toDateString(); let plano = g.ler("plano.json", null);
    if (!plano || plano.dia !== dia || plano.tipo === "avaliacao" || plano.versao !== diagnostico.VERSAO_PLANO) { plano = { dia, ...diagnostico.montarPlano(diag, rodadas, agora()) }; g.gravar("plano.json", plano); }
    else for (const i of plano.itens) i.feitas = Math.min(i.vezes, rodadas.filter((r) => r.codigo === i.codigo && new Date(r.em).toDateString() === dia).length);
    return { rodadas, resumo, diag, plano };
  }
  function evolucao(rodadas) { // últimos 8 dias com treino
    const dias = new Map(); for (const r of rodadas) { const d = new Date(r.em).toDateString(); if (!dias.has(d)) dias.set(d, []); dias.get(d).push(r); }
    return [...dias.values()].slice(-8).map((rs) => { const h = treino.notas(rs).habilidades; return { em: rs[0].em, valores: Object.fromEntries(Object.values(h).map((x) => [x.id, x.confianca === "baixa" && x.amostra < 8 && x.id !== "tracking" ? null : x.valor])) }; });
  }
  function relatorioAtual(p) {
    const dados = coach.entrada(p.diag, p.plano, p.resumo, config().elo), chaveCache = coach.impressao(dados), c = g.ler("coach.json", {});
    if (c.relatorio?.versao !== coach.VERSAO) delete c.relatorio;
    return { dados, chaveCache, guardado: c.relatorio || null, atual: c.relatorio?.chave === chaveCache };
  }
  const publico = () => { const c = config(); return { riotId: c.riotId || "", regiao: c.regiao || "br", adulto: !!c.adulto, temGemini: !!g.segredo("gemini"), temHenrik: !!g.segredo("henrik"), cifra: cifra.disponivel() }; };

  const rotas = {
    "GET estado": () => {
      const p = painel(), rel = relatorioAtual(p);
      return { config: publico(), motor: motor.estado(achado), plano: p.plano, achados: p.diag.achados, notas: p.diag.notas, evolucao: evolucao(p.rodadas), resumo: p.resumo,
        partidas: listaPartidas().slice(0, 20).map(publica), totalPartidas: listaPartidas().length, elo: config().elo || null,
        reimportar: !listaPartidas().length && todasAsPartidas().length > 0 && !!g.segredo("henrik") && !!config().riotId, importadoEm: config().importadoEm || null, erroImportar: config().erroImportar || null,
        rodadas: p.rodadas.slice(-12).reverse().map((r) => ({ em: r.em, nome: TREINOS[r.codigo]?.nome || r.nome, pontos: r.pontos, dica: treino.dicaDaRodada(r) })), totalRodadas: p.rodadas.length,
        relatorio: rel.guardado || { ...coach.semIA(p.diag, p.plano, p.resumo), modelo: null }, relatorioAtual: !!rel.guardado && rel.atual,
        treinos: Object.fromEntries(Object.entries(TREINOS).map(([k, v]) => [k, v.nome])) };
    },
    "POST rodada": (b) => {
      const n = nativo && agora() - nativo.em < 20000 ? nativo : null; nativo = null;
      if (n?.assistida) return { ignorada: true }; // replay de outra pessoa não conta
      const r = treino.rodada(b, n?.tiros || null, agora()); if (!r) return { ignorada: true };
      const antes = g.rodadas().filter((x) => x.codigo === r.codigo && x.codigo); g.novaRodada(r);
      const meta = diagnostico.conferirMeta(g.ler("plano.json", null), r);
      return { dica: [meta, treino.dicaDaRodada(r)].filter(Boolean).join(" "), meta, recorde: antes.length ? r.pontos > Math.max(...antes.map((x) => x.pontos)) : false };
    },
    "POST config": (b) => {
      const m = {};
      if (typeof b.riotId === "string") { const t = b.riotId.trim(); if (t && !/^[^#]{3,16}#[^#\s]{3,5}$/u.test(t)) throw new Error("Escreva o Riot ID como Nome#TAG."); m.riotId = t; m.erroImportar = null; if (t !== (config().riotId || "")) { gravarPartidas([]); m.importadoEm = null; m.elo = null; } }
      if (typeof b.regiao === "string") { if (!partidas.REGIOES.includes(b.regiao)) throw new Error("Região inválida."); m.regiao = b.regiao; }
      if (typeof b.adulto === "boolean") m.adulto = b.adulto;
      mudarConfig(m);
      for (const k of ["gemini", "henrik"]) if (typeof b[k] === "string") g.guardarSegredo(k, b[k].trim());
      return publico();
    },
    "POST estatisticas": (b) => {
      const todas = listaPartidas(), l = partidas.filtrar(todas, { ultimas: Number(b.ultimas) || 0, mapa: String(b.mapa || ""), agente: String(b.agente || "") }), nomes = (k) => [...new Set(todas.map((m) => m[k]))].sort();
      return { resumo: partidas.resumo(l, config().elo?.tier), partidas: l.slice(0, 60).map(publica), mapas: nomes("mapa"), agentes: nomes("agente"), total: todas.length };
    },
    "POST partida": async (b) => {
      const m = listaPartidas().find((x) => x.id === b.id); if (!m) throw new Error("Partida não encontrada.");
      // Partidas guardadas antes da lista de jogadores: busca de novo uma vez para trazer adversários e duelos.
      let erroJogadores = null;
      if (!m.jg) {
        const c = config(), chave = g.segredo("henrik"), [nome, tag] = String(c.riotId || "").split("#");
        if (chave && nome) try {
          const nova = await partidas.buscarPartida({ id: m.id, regiao: c.regiao || "br", nome, tag, chave, fetchImpl });
          if (nova?.jg) { m.jg = nova.jg; gravarPartidas(todasAsPartidas().map((x) => (x.id === m.id ? { ...x, jg: nova.jg } : x))); }
        } catch (e) { erroJogadores = e.message; }
      }
      const { ref, ...resto } = m; return { ...resto, erroJogadores, resumo: partidas.resumo([m], m.rank) };
    },
    // Perfil de outro jogador (adversário ou aliado de uma partida): elo e últimas ranqueadas. Guardado por 30 minutos.
    "POST perfil": async (b) => {
      const nome = String(b.nome || "").slice(0, 32), tag = String(b.tag || "").slice(0, 8), chave = g.segredo("henrik");
      if (!nome || !tag) throw new Error("Jogador sem Riot ID.");
      if (!chave) throw new Error("Falta a chave do HenrikDev em Ajustes.");
      const k = `${nome}#${tag}`.toLowerCase(), cache = perfis.get(k); if (cache && agora() - cache.em < 30 * 60000) return cache.p;
      const p = await partidas.perfil({ nome, tag, regiao: config().regiao || "br", chave, fetchImpl });
      // O histórico com você vem das suas partidas guardadas.
      const juntos = listaPartidas().filter((m) => (m.jg || []).some((j) => `${j.nome}#${j.tag}`.toLowerCase() === k)).map((m) => { const j = m.jg.find((x) => `${x.nome}#${x.tag}`.toLowerCase() === k); return { id: m.id, em: m.em, mapa: m.mapa, venceu: m.venceu, placar: m.placar, time: j.time, agente: j.agente, matei: j.duelo?.matei ?? null, morri: j.duelo?.morri ?? null }; });
      const r = { ...p, juntos }; perfis.set(k, { em: agora(), p: r }); return r;
    },
    "POST importar": async (b) => {
      const c = config(), chave = g.segredo("henrik");
      if (!c.riotId) throw new Error("Preencha o Riot ID em Ajustes.");
      if (!chave) throw new Error("Falta a chave do HenrikDev em Ajustes. Só o Riot ID não basta para ler as partidas.");
      importando ||= (async () => {
        const [nome, tag] = c.riotId.split("#"), r = await partidas.buscar({ nome, tag, regiao: c.regiao || "br", chave, fetchImpl, ...(b.antigas ? { inicio: listaPartidas().filter(ehRanqueada).length, filas: ["competitive"] } : {}) }), novas = r.partidas;
        if (b.antigas && !novas.length) throw new Error("A API não tem ranqueadas mais antigas desta conta.");
        if (!novas.length) throw new Error(r.recebidas ? `A API mandou ${r.recebidas} partidas, mas não consegui ler nenhuma. O formato da API pode ter mudado.` : "A API não tem partidas ranqueadas nem sem classificação recentes desta conta.");
        const todas = new Map(listaPartidas().map((m) => [m.id, m])); const elo = await partidas.buscarElo({ nome, tag, regiao: r.regiao, chave, fetchImpl }); const antes = todas.size; for (const m of novas) todas.set(m.id, m);
        gravarPartidas([...todas.values()].sort((a, b) => b.em - a.em).slice(0, 200)); mudarConfig({ ...(elo ? { elo } : {}), importadoEm: agora(), regiao: r.regiao, erroImportar: null });
        return { novas: todas.size - antes, total: Math.min(200, todas.size), fila: r.fila };
      })().catch((e) => { mudarConfig({ erroImportar: e.message }); throw e; }).finally(() => { importando = null; });
      return importando;
    },
    "POST analisar": async () => {
      const p = painel(), { dados, chaveCache, guardado, atual } = relatorioAtual(p);
      if (atual) return { relatorio: guardado };
      podeUsarIA(); if (ocupado) throw new Error("O coach ainda está respondendo.");
      ocupado = true;
      try { const r = await coach.gerar({ chave: g.segredo("gemini"), dados, fetchImpl }); if (!r.ok) throw new Error(r.erro); const rel = { ...r.saida, modelo: r.modelo, em: agora(), chave: chaveCache, versao: coach.VERSAO }; g.gravar("coach.json", { relatorio: rel }); return { relatorio: rel }; } finally { ocupado = false; }
    },
    "POST perguntar": async (b) => {
      const pergunta = String(b.pergunta || "").trim().slice(0, 400); if (!pergunta) throw new Error("Escreva uma pergunta.");
      podeUsarIA(); if (ocupado) throw new Error("O coach ainda está respondendo.");
      ocupado = true;
      try { const p = painel(), r = await coach.gerar({ chave: g.segredo("gemini"), dados: relatorioAtual(p).dados, pergunta, fetchImpl }); if (!r.ok) throw new Error(r.erro); return { resposta: r.saida.resposta, treinoIds: r.saida.treinoIds }; } finally { ocupado = false; }
    },
    "POST motor": async () => { const pastaMotor = await escolherPasta?.(); if (!pastaMotor) return { cancelado: true }; const m = motor.examinar(pastaMotor); if (!m) throw new Error("Essa pasta não tem o openVaim instalado."); mudarConfig({ pastaMotor }); achado = m; return { motor: motor.estado(m), reiniciar: true }; },
    "POST apagar": () => { g.apagarTudo(); cache = null; return { ok: true }; },
  };
  function podeUsarIA() {
    if (!config().adulto) throw new Error("Confirme em Ajustes que você tem 18 anos ou mais. O Google exige isso para usar o Gemini.");
    if (!g.segredo("gemini")) throw new Error("Coloque sua chave do Gemini em Ajustes.");
  }

  function lerCorpo(req, limite = 4 * 1024 * 1024) {
    return new Promise((ok) => { let n = 0; const p = []; req.on("data", (c) => { n += c.length; if (n > limite) { req.destroy(); ok(null); return; } p.push(c); }); req.on("end", () => { try { ok(JSON.parse(Buffer.concat(p).toString("utf8") || "{}")); } catch { ok(null); } }); req.on("error", () => ok(null)); });
  }
  const json = (res, status, v) => { const b = Buffer.from(JSON.stringify(v)); res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": b.length, "Cache-Control": "no-store" }); res.end(b); };

  // Ícone por divisão: baixado uma vez da valorant-api.com (comunidade) e guardado neste PC.
  async function iconeDoElo(id) {
    if (id < 3 || id > 27) return null;
    const arq = path.join(pasta, "elos", `${id}.png`); try { return fs.readFileSync(arq); } catch {}
    try {
      const r = await fetchImpl(`https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/${id}/largeicon.png`, { signal: AbortSignal.timeout(8000) }); if (!r.ok) return null;
      const b = Buffer.from(await r.arrayBuffer()); if (b.length > 1e6 || b.subarray(0, 4).toString("hex") !== "89504e47") return null;
      fs.mkdirSync(path.dirname(arq), { recursive: true }); fs.writeFileSync(arq, b); return b;
    } catch { return null; }
  }
  // Devolve true quando o pedido era da plataforma.
  async function atender(req, res, porta) {
    const caminho = req.url.split("?")[0];
    if (caminho !== "/coach" && !caminho.startsWith("/coach/")) return false;
    const host = String(req.headers.host || "").toLowerCase();
    if (host !== `localhost:${porta}` && host !== `127.0.0.1:${porta}`) { res.writeHead(403).end(); return true; }
    if (caminho === "/coach") { res.writeHead(302, { Location: "/coach/" }).end(); return true; }
    if (caminho.startsWith("/coach/api/")) {
      const rota = rotas[`${req.method} ${caminho.slice(11)}`];
      if (!rota) { json(res, 404, { erro: "Não existe." }); return true; }
      if (req.method === "POST" && req.headers["x-miracoach"] !== "1") { json(res, 403, { erro: "Pedido recusado." }); return true; } // outro site não consegue mandar este cabeçalho
      try { const b = req.method === "POST" ? await lerCorpo(req) : {}; if (!b || typeof b !== "object") { json(res, 400, { erro: "Dados inválidos." }); return true; } json(res, 200, await rota(b)); }
      catch (e) { json(res, 400, { erro: e.message || "Algo deu errado." }); }
      return true;
    }
    const elo = /^\/coach\/elo\/(\d{1,2})\.png$/.exec(caminho);
    if (elo) { const b = await iconeDoElo(Number(elo[1])); if (!b) { res.writeHead(404).end(); return true; } res.writeHead(200, { "Content-Type": "image/png", "Content-Length": b.length, "Cache-Control": "max-age=86400" }); res.end(b); return true; }
    const nome = caminho === "/coach/" ? "index.html" : caminho.slice(7);
    if (!/^[a-z-]+\.(html|js|css|png|ico)$/.test(nome) || !fs.existsSync(path.join(UI, nome))) { res.writeHead(404).end(); return true; }
    const b = fs.readFileSync(path.join(UI, nome));
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(nome)], "Content-Length": b.length, "Cache-Control": "no-cache" }); res.end(b); return true;
  }
  return { atender, scriptDoLobby: fs.readFileSync(path.join(UI, "lobby.js"), "utf8"), resultadoNativo: (m) => { nativo = { em: agora(), tiros: m.shootingErrors, assistida: !!m.watch }; } };
}

let unico = null;
function noElectron() {
  if (unico) return unico;
  const { safeStorage, dialog, BrowserWindow } = require("electron");
  const cifra = { disponivel: () => { try { return safeStorage.isEncryptionAvailable(); } catch { return false; } }, fechar: (t) => safeStorage.encryptString(t).toString("base64"), abrir: (t) => safeStorage.decryptString(Buffer.from(t, "base64")) };
  return (unico = criar({ pasta: process.env.MIRACOACH_DADOS || path.join(__dirname, "..", "dados", "coach"), cifra,
    escolherPasta: async () => { const r = await dialog.showOpenDialog(BrowserWindow.getAllWindows()[0], { title: "Pasta onde o openVaim está instalado", properties: ["openDirectory"] }); return r.canceled ? null : r.filePaths[0]; } }));
}
module.exports = { criar, noElectron };
