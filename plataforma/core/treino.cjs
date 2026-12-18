// Transforma o resultado de uma rodada do trainer em contagens somáveis, e junta rodadas em notas.
"use strict";
const { HABILIDADES } = require("./catalogo.cjs");
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const arred = (v, c = 1) => Math.round(v * 10 ** c) / 10 ** c;
const PARADO_GRAUS = 0.01; // mesmo limite do gráfico de tiros do trainer (STILL_ERROR_DEG)

// corpo = { codigo, nome, tipo, mapa, resultado, fim, vidas, preaim }; tiros = shootingErrors do motor nativo (ou null)
function rodada(corpo, tiros, agora = Date.now()) {
  if (!corpo || typeof corpo !== "object" || !corpo.resultado || typeof corpo.resultado !== "object") return null;
  const r = corpo.resultado;
  if (num(r.duration) < 5) return null; // rodada abandonada no começo
  const vidas = Array.isArray(corpo.vidas) ? corpo.vidas.slice(0, 2000).filter((v) => v && typeof v === "object") : [];
  const chegadas = vidas.map((v) => v.approach).filter((a) => a && typeof a === "object");
  const primeiros = vidas.filter((v) => typeof v.firstHit === "boolean");
  const moveis = vidas.filter((v) => typeof v.firstMoving === "boolean");
  const abates = vidas.filter((v) => Number.isFinite(v.killTick) && Number.isFinite(v.killFromTick)).map((v) => ((v.killTick - v.killFromTick) * 1000) / 128);
  const pre = corpo.preaim && typeof corpo.preaim === "object" ? corpo.preaim : null;
  const preSeg = pre ? num(pre.countedSeconds) : 0;
  const t = Array.isArray(tiros) ? tiros.filter((s) => s && Number.isFinite(s.movement)) : null;
  const tracking = r.scoring === "tracking";
  return {
    em: agora, codigo: String(corpo.codigo || ""), nome: String(corpo.nome || "Treino").slice(0, 120), tipo: String(corpo.tipo || ""), mapa: String(corpo.mapa || ""),
    fim: String(corpo.fim || ""), segundos: arred(num(r.duration)), pontos: Math.round(num(r.score)), tracking,
    tiros: num(r.shots), acertos: num(r.hits), abates: num(r.kills), headshots: num(r.headshots), acertosCorpo: num(r.humanoidHits),
    c: {
      chegadas: chegadas.length, passou: chegadas.filter((a) => a.stop === "over").length, curto: chegadas.filter((a) => a.stop === "under").length,
      primeiros: primeiros.length, primeirosCertos: primeiros.filter((v) => v.firstHit).length,
      mirados: moveis.length, mirandoMovendo: moveis.filter((v) => v.firstMoving).length,
      abatesMs: abates.length, somaMs: Math.round(abates.reduce((a, b) => a + b, 0)),
      preSeg: arred(preSeg), preOk: arred(preSeg * num(pre?.ok), 2), preBaixo: arred(preSeg * num(pre?.low), 2), preAlto: arred(preSeg * num(pre?.high), 2),
      tirosPe: t ? t.length : 0, tirosParado: t ? t.filter((s) => Math.abs(s.movement) <= PARADO_GRAUS).length : 0,
      flashes: num(r.flashesFaced), cego: Math.min(num(r.flashesBlinded), num(r.flashesFaced)),
      trackRodadas: tracking ? 1 : 0, trackSoma: tracking ? num(r.coverage) : 0,
      tirosInimigos: num(r.enemyShotsFaced), tirosLevados: num(r.enemyShotsHit),
    },
  };
}

function somar(rodadas) {
  const s = {};
  for (const r of rodadas) for (const [k, v] of Object.entries(r.c)) s[k] = (s[k] || 0) + v;
  return s;
}
const pct = (a, b) => (b > 0 ? arred((a / b) * 100) : null);
function notas(rodadas) {
  const s = somar(rodadas), q = (k) => s[k] || 0;
  const bruto = {
    mira: [pct(q("preOk"), q("preSeg")), q("preSeg"), { "mira baixa": pct(q("preBaixo"), q("preSeg")), "mira alta": pct(q("preAlto"), q("preSeg")) }],
    flick: [pct(q("chegadas") - q("passou") - q("curto"), q("chegadas")), q("chegadas"), { "passa do alvo": pct(q("passou"), q("chegadas")), "para antes": pct(q("curto"), q("chegadas")) }],
    primeiro: [pct(q("primeirosCertos"), q("primeiros")), q("primeiros"), {}],
    estabilidade: [pct(q("mirados") - q("mirandoMovendo"), q("mirados")), q("mirados"), {}],
    parado: [pct(q("tirosParado"), q("tirosPe")), q("tirosPe"), {}],
    tracking: [q("trackRodadas") ? arred(q("trackSoma") / q("trackRodadas")) : null, q("trackRodadas"), {}],
    flash: [pct(q("flashes") - q("cego"), q("flashes")), q("flashes"), {}],
  };
  const saida = {};
  for (const [id, h] of Object.entries(HABILIDADES)) {
    const [valor, amostra, detalhe] = bruto[id];
    saida[id] = { id, nome: h.nome, mede: h.mede, meta: h.meta, valor, amostra: Math.round(amostra), unidade: h.unidade, detalhe,
      confianca: valor === null ? "sem dados" : amostra < h.minimo ? "baixa" : amostra < h.alto ? "média" : "alta" };
  }
  return { habilidades: saida, abateMs: q("abatesMs") ? Math.round(q("somaMs") / q("abatesMs")) : null };
}

// Uma frase curta sobre a rodada que acabou de terminar.
function dicaDaRodada(r) {
  const n = notas([r]).habilidades, c = r.c;
  if (c.chegadas >= 8 && c.passou / c.chegadas >= 0.35 && c.passou > c.curto) return `Você passou do alvo em ${Math.round((c.passou / c.chegadas) * 100)}% das puxadas. Desacelere no fim do movimento.`;
  if (c.chegadas >= 8 && c.curto / c.chegadas >= 0.35) return `Você parou antes do alvo em ${Math.round((c.curto / c.chegadas) * 100)}% das puxadas. Complete o movimento antes de clicar.`;
  const ordem = ["mira", "parado", "estabilidade", "primeiro", "flash", "tracking"];
  const pior = ordem.map((id) => n[id]).filter((h) => h.valor !== null && h.valor < h.meta && (h.id === "tracking" || h.amostra >= 8)).sort((a, b) => a.valor / a.meta - b.valor / b.meta)[0];
  if (pior) return `${pior.nome}: ${Math.round(pior.valor)}%. ${HABILIDADES[pior.id].dica}`;
  return c.primeiros >= 8 ? "Boa rodada: nenhuma habilidade medida ficou abaixo da meta." : "Rodada salva. Faltaram lances para uma dica confiável.";
}
module.exports = { rodada, notas, somar, dicaDaRodada, arred };
