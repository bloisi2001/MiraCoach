// Regras do coach. Nada aqui usa IA: cada achado carrega a evidência que o gerou.
"use strict";
const { HABILIDADES, TREINOS, AVALIACAO, MAPAS } = require("./catalogo.cjs");
const { notas } = require("./treino.cjs");
const DIA = 86400000;

function achadosDoTreino(n) {
  return Object.values(n.habilidades).filter((h) => h.valor !== null && h.valor < h.meta && h.amostra >= HABILIDADES[h.id].minimo / 3).map((h) => ({
    id: `treino_${h.id}`, origem: "treino", habilidade: h.id, titulo: h.nome, estado: h.confianca === "baixa" ? "indício" : "confirmado", confianca: h.confianca,
    gravidade: ((h.meta - h.valor) / h.meta) * (h.confianca === "baixa" ? 0.6 : 1),
    evidencias: [{ nome: h.mede, valor: h.valor, unidade: "%", referencia: h.meta, amostra: h.amostra, de: h.unidade },
      ...Object.entries(h.detalhe).filter(([, v]) => v !== null && v > 0).map(([nome, valor]) => ({ nome, valor, unidade: "%" }))],
    oQueFazer: detalheDaDica(h), treinos: HABILIDADES[h.id].treinos,
  }));
}
function detalheDaDica(h) {
  const d = h.detalhe;
  if (h.id === "flick" && d["para antes"] > d["passa do alvo"]) return "Você para antes do alvo. Complete a puxada inteira antes de clicar.";
  if (h.id === "mira" && d["mira alta"] > d["mira baixa"]) return "Sua mira fica alta demais. Baixe até a linha da cabeça antes de abrir o ângulo.";
  return HABILIDADES[h.id].dica;
}

// Hipóteses das partidas. Mecânica só vira "confirmado" quando o trainer mostra o mesmo.
function achadosDasPartidas(p, n) {
  if (!p || p.partidas < 5) return [];
  const saida = [], conf = p.partidas >= 15 ? "alta" : "média";
  const h = (id) => n.habilidades[id];
  const cruzar = (ids) => { const com = ids.map(h).filter((x) => x.valor !== null && x.confianca !== "baixa"); return !com.length ? "precisa de teste" : com.some((x) => x.valor < x.meta) ? "confirmado" : "não é mecânica"; };
  const por = (o) => saida.push({ origem: "partida", confianca: conf, ...o });
  if (p.hs !== null && p.tiros >= 100 && p.hs < 20) por({ id: "partida_hs", habilidade: "mira", titulo: "Poucos tiros na cabeça", estado: cruzar(["mira"]), gravidade: (20 - p.hs) / 20 + 0.1,
    evidencias: [{ nome: "tiros certos na cabeça", valor: p.hs, unidade: "%", referencia: 20, amostra: p.tiros, de: "tiros certos" }], oQueFazer: "Mantenha a mira na linha da cabeça enquanto anda, não só quando vê alguém.", treinos: HABILIDADES.mira.treinos });
  const geral = (() => { const t = Object.values(p.dist).reduce((a, d) => [a[0] + d.ganhos, a[1] + d.total], [0, 0]); return t[1] ? (t[0] / t[1]) * 100 : null; })();
  const distancia = (f, titulo, ids, fazer) => { const d = p.dist[f]; if (geral === null || d.total < 15 || d.pct > geral - 10) return;
    por({ id: `partida_dist_${f}`, habilidade: ids[0], titulo, estado: cruzar(ids), gravidade: (geral - d.pct) / 50, evidencias: [{ nome: "duelos vencidos nessa distância", valor: d.pct, unidade: "%", referencia: Math.round(geral * 10) / 10, amostra: d.total, de: "duelos" }], oQueFazer: fazer, treinos: HABILIDADES[ids[0]].treinos }); };
  distancia("longa", "Perde duelos longos", ["flick", "primeiro"], "De longe, atire em toques ou rajadas curtas e espere a mira assentar.");
  distancia("curta", "Perde duelos curtos", ["tracking", "estabilidade"], "De perto, acompanhe o corpo do inimigo em vez de puxar e soltar.");
  const pior = p.mapas.filter((m) => m.partidas >= 3 && MAPAS[m.nome]).sort((a, b) => b.fd / b.rounds - a.fd / a.rounds)[0];
  if (p.fdAtaque !== null && p.fdAtaque >= 15) por({ id: "partida_fd_ataque", habilidade: "mira", titulo: "Morre primeiro no ataque", estado: cruzar(["mira", "primeiro"]), gravidade: p.fdAtaque / 50, mapa: pior?.nome,
    evidencias: [{ nome: "rounds de ataque em que morreu primeiro", valor: p.fdAtaque, unidade: "%", referencia: 10, amostra: p.rounds, de: "rounds" }], oQueFazer: "Limpe um ângulo por vez e entre logo atrás de uma utilidade do time.", treinos: pior ? [MAPAS[pior.nome][0]] : HABILIDADES.mira.treinos });
  if (p.fdDefesa !== null && p.fdDefesa >= 15) por({ id: "partida_fd_defesa", habilidade: "defesa", titulo: "Morre primeiro na defesa", estado: "precisa de teste", gravidade: p.fdDefesa / 50,
    evidencias: [{ nome: "rounds de defesa em que morreu primeiro", valor: p.fdDefesa, unidade: "%", referencia: 10, amostra: p.rounds, de: "rounds" }], oQueFazer: "Depois do primeiro contato, recue e troque de ângulo.", treinos: ["ba57eaef9806416c", "bb7624010563ab6b"] });
  if (p.isolado !== null && p.mortesComPosicao >= 20 && p.isolado >= 45) por({ id: "partida_isolado", habilidade: null, titulo: "Morre longe do time", estado: "não é mecânica", gravidade: p.isolado / 120,
    evidencias: [{ nome: "mortes sem troca e sem aliado por perto", valor: p.isolado, unidade: "%", referencia: 45, amostra: p.mortesComPosicao, de: "mortes" }], oQueFazer: "Isso não se resolve no trainer. Antes de dar o peek, confira no minimapa se alguém consegue trocar você.", treinos: [] });
  return saida;
}

function diagnosticar(rodadas, resumoPartidas, agora = Date.now()) {
  const recentes = rodadas.filter((r) => agora - r.em <= 14 * DIA), n = notas(recentes);
  const partida = achadosDasPartidas(resumoPartidas, n), treino = achadosDoTreino(n);
  const apoiadas = new Set(partida.filter((a) => a.estado === "confirmado").map((a) => a.habilidade));
  for (const a of treino) if (apoiadas.has(a.habilidade)) { a.gravidade += 0.25; a.apareceNaPartida = true; }
  return { notas: n, achados: [...treino, ...partida].sort((a, b) => b.gravidade - a.gravidade) };
}

const feitoHoje = (rodadas, codigo, agora) => { const d = new Date(agora).toDateString(); return rodadas.filter((r) => r.codigo === codigo && new Date(r.em).toDateString() === d).length; };
// Sobe para a versão difícil quando as 3 últimas rodadas na fácil passam da meta.
function dificuldade(codigo, rodadas) {
  const prox = TREINOS[codigo]?.proximo; if (!prox) return codigo;
  const ult = rodadas.filter((r) => r.codigo === codigo).slice(-3); if (ult.length < 3) return codigo;
  const m = notas(ult).habilidades.mira; return m.valor !== null && m.valor >= m.meta ? prox : codigo;
}

function montarPlano(diag, rodadas, agora = Date.now()) {
  const testados = new Set(rodadas.filter((r) => agora - r.em <= 14 * DIA).map((r) => r.codigo));
  const faltam = AVALIACAO.filter((c) => !testados.has(c));
  const item = (codigo, vezes, motivo) => ({ codigo, nome: TREINOS[codigo].nome, vezes, motivo, feitas: 0 });
  if (faltam.length) return { tipo: "avaliacao", titulo: "Avaliação inicial", porque: "Uma rodada de cada teste para descobrir onde treinar.", itens: AVALIACAO.map((c) => ({ ...item(c, 1, `mede ${TREINOS[c].treina.map((h) => HABILIDADES[h].nome.toLowerCase()).join(", ")}`), feitas: testados.has(c) ? 1 : 0 })) };
  const comTreino = diag.achados.filter((a) => a.treinos.length && a.estado !== "não é mecânica");
  const foco = comTreino[0], segundo = comTreino.find((a) => foco && a.habilidade !== foco.habilidade);
  const itens = [], por = (codigo, vezes, motivo) => { const c = dificuldade(codigo, rodadas), ja = itens.find((i) => i.codigo === c); if (ja) ja.vezes += vezes; else itens.push(item(c, vezes, motivo)); };
  por("a17a008000000120", 2, "aquecimento");
  if (foco) { const t = foco.treinos; por(t[0], t[1] ? 3 : 5, "foco"); if (t[1]) por(t[1], 2, "foco"); }
  if (segundo) por(segundo.treinos[0], 3, "segundo ponto");
  if (!foco?.mapa) por(MAPAS.Split[0], 3, "aplicar no mapa"); // com mapa no foco, o foco já é no mapa
  for (const i of itens) i.feitas = Math.min(i.vezes, feitoHoje(rodadas, i.codigo, agora));
  return { tipo: "treino", foco: foco?.id || null, titulo: foco ? foco.titulo : "Manutenção", porque: foco ? foco.oQueFazer : Object.values(diag.notas.habilidades).some((h) => h.valor === null || h.confianca === "baixa") ? "Ainda faltam lances em algumas habilidades. Estas rodadas completam a leitura." : "Nada ficou abaixo da meta nos últimos 14 dias. Mantenha o ritmo.", itens };
}
module.exports = { diagnosticar, montarPlano, dificuldade };
