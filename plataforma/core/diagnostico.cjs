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

// Achados das partidas. A referência é a média do seu elo, medida nas suas partidas; sem amostra, um valor fixo.
// Mecânica só vira "confirmado" quando o trainer mostra o mesmo.
function achadosDasPartidas(p, n) {
  if (!p || p.partidas < 5) return [];
  const saida = [], conf = p.partidas >= 15 ? "alta" : "média", h = (id) => n.habilidades[id], lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const cruzar = (ids) => { const com = ids.map(h).filter((x) => x.valor !== null && x.confianca !== "baixa"); return !com.length ? "precisa de teste" : com.some((x) => x.valor < x.meta) ? "confirmado" : "não é mecânica"; };
  const linha = (id) => p.comparacao?.linhas.find((l) => l.id === id), media = (id, fixo) => linha(id)?.elo ?? fixo, origemRef = p.comparacao?.doElo ? `média do ${p.comparacao.elo}` : p.comparacao ? "média das suas partidas" : "referência fixa";
  // c = custo medido nos seus rounds: entra como evidência e define o peso
  const por = ({ c, base = 0, ...o }) => { const caro = c && c.peso > 0; saida.push({ origem: "partida", confianca: conf, ...o, gravidade: caro ? lim(0.2 + c.peso / 10, 0.2, 1.2) : base, custo: caro ? c : null,
    evidencias: [...o.evidencias, ...(caro ? [{ nome: "rounds vencidos quando você morre assim", valor: c.vitoriaCom, unidade: "%", amostra: c.vezes, de: "rounds" }, { nome: "rounds vencidos quando você morre de outro jeito", valor: c.vitoriaSem, unidade: "%", amostra: c.mortes - c.vezes, de: "rounds" }] : [])] }); };
  const ev = (nome, valor, referencia, amostra, de, unidade = "%") => ({ nome, valor, unidade, referencia, refNome: origemRef, amostra, de });

  const hsRef = media("hs", 20);
  if (p.hs !== null && p.tiros >= 100 && p.hs < (linha("hs") ? hsRef * 0.88 : 20)) por({ id: "partida_hs", habilidade: "mira", titulo: "Poucos tiros na cabeça", estado: cruzar(["mira"]), base: lim((hsRef - p.hs) / hsRef + 0.1, 0.1, 0.7), evidencias: [ev("tiros certos na cabeça", p.hs, hsRef, p.tiros, "tiros certos")],
    oQueFazer: "Mantenha a mira na linha da cabeça enquanto anda, não só quando vê alguém.", medir: "Porcentagem de tiros na cabeça nas próximas 10 partidas.", treinos: HABILIDADES.mira.treinos });
  const adrRef = media("adr", null);
  if (adrRef && p.adr < adrRef * 0.9) por({ id: "partida_adr", habilidade: null, titulo: "Causa pouco dano", estado: "confirmado", base: lim((adrRef - p.adr) / adrRef + 0.05, 0.1, 0.6), evidencias: [ev("dano por round", p.adr, adrRef, p.rounds, "rounds", "")],
    oQueFazer: "Participe de mais duelos com um aliado por perto: entre logo depois do primeiro contato, em vez de esperar o round acabar.", medir: "ADR nas próximas 10 partidas.", treinos: [] });

  const geral = (() => { const t = Object.values(p.dist).reduce((a, d) => [a[0] + d.ganhos, a[1] + d.total], [0, 0]); return t[1] ? (t[0] / t[1]) * 100 : null; })();
  const distancia = (f, titulo, ids, fazer) => { const d = p.dist[f]; if (geral === null || d.total < 15 || d.pct > geral - 10) return;
    por({ id: `partida_dist_${f}`, habilidade: ids[0], titulo, estado: cruzar(ids), base: lim((geral - d.pct) / 50, 0.1, 0.7), evidencias: [{ ...ev("duelos vencidos nessa distância", d.pct, Math.round(geral * 10) / 10, d.total, "duelos"), refNome: "seu geral" }], oQueFazer: fazer, medir: "Duelos vencidos nessa distância.", treinos: HABILIDADES[ids[0]].treinos }); };
  distancia("longa", "Perde duelos longos", ["flick", "primeiro"], "De longe, atire em toques ou rajadas curtas e espere a mira assentar.");
  distancia("curta", "Perde duelos curtos", ["tracking", "estabilidade"], "De perto, acompanhe o corpo do inimigo em vez de puxar e soltar.");

  const fdRef = media("fdr", 10), limite = Math.max(13, fdRef + 4), pior = p.mapas.filter((m) => m.partidas >= 3 && MAPAS[m.nome]).sort((a, b) => b.fd / b.rounds - a.fd / a.rounds)[0];
  const fdA = p.fdAtaque !== null && p.ataque.rounds >= 40 && p.fdAtaque >= limite, fdD = p.fdDefesa !== null && p.defesa.rounds >= 40 && p.fdDefesa >= limite;
  if (fdA) por({ id: "partida_fd_ataque", habilidade: "mira", titulo: "Morre primeiro no ataque", estado: cruzar(["mira", "primeiro"]), c: p.custos.primeiro, base: p.fdAtaque / 50, mapa: pior?.nome, evidencias: [ev("rounds de ataque em que morreu primeiro", p.fdAtaque, fdRef, p.ataque.rounds, "rounds de ataque")],
    oQueFazer: "Limpe um ângulo por vez e entre logo atrás de uma utilidade do time.", medir: "Rounds de ataque em que você morre primeiro.", treinos: pior ? [MAPAS[pior.nome][0]] : HABILIDADES.mira.treinos });
  if (fdD) por({ id: "partida_fd_defesa", habilidade: "defesa", titulo: "Morre primeiro na defesa", estado: "precisa de teste", c: p.custos.primeiro, base: p.fdDefesa / 50, evidencias: [ev("rounds de defesa em que morreu primeiro", p.fdDefesa, fdRef, p.defesa.rounds, "rounds de defesa")],
    oQueFazer: "Depois do primeiro contato, recue e troque de ângulo.", medir: "Rounds de defesa em que você morre primeiro.", treinos: ["ba57eaef9806416c", "bb7624010563ab6b"] });
  const abRef = media("abertura", 50);
  if (!fdA && !fdD && p.abertura !== null && p.fk + p.fd >= 20 && p.abertura < abRef - 8) por({ id: "partida_abertura", habilidade: "primeiro", titulo: "Perde o duelo de abertura", estado: cruzar(["primeiro", "mira"]), c: p.custos.primeiro, base: lim((abRef - p.abertura) / 50, 0.1, 0.6), evidencias: [ev("duelos de abertura vencidos", p.abertura, abRef, p.fk + p.fd, "duelos de abertura")],
    oQueFazer: "Só procure o primeiro duelo com informação, utilidade ou um aliado pronto para trocar.", medir: "Duelos de abertura vencidos.", treinos: HABILIDADES.primeiro.treinos });
  const naoMecanica = (o) => por({ habilidade: null, estado: "não é mecânica", treinos: [], ...o }), vanRef = media("vantagem", null), cedo = p.custos.cedo;
  if (vanRef && p.mortes >= 60 && p.vantagem >= vanRef + 5) naoMecanica({ id: "partida_vantagem", titulo: "Morre com o time em vantagem", base: lim(0.25 + (p.vantagem - vanRef) / 30, 0.25, 0.8), evidencias: [ev("mortes com mais aliados vivos que inimigos", p.vantagem, vanRef, p.mortes, "mortes")],
    oQueFazer: "Com um jogador a mais, pare de procurar kill. Junte com um aliado e faça o inimigo vir até vocês.", medir: "Parte das mortes que acontecem em vantagem." });
  if (!fdA && !fdD && cedo && cedo.parte >= 33 && cedo.peso > 0) naoMecanica({ id: "partida_cedo", titulo: "Morre no começo do round", c: cedo, evidencias: [{ nome: "mortes nos primeiros 25 segundos", valor: cedo.parte, unidade: "%", amostra: cedo.mortes, de: "mortes" }],
    oQueFazer: "Escolha um ângulo com saída e recue depois da primeira informação.", medir: "Parte das mortes nos primeiros 25 segundos." });
  const trRef = media("trocado", null);
  if (p.isolado !== null && p.mortesComPosicao >= 20 && p.isolado >= 45) naoMecanica({ id: "partida_isolado", titulo: "Morre longe do time", c: p.custos.isolado, base: p.isolado / 120, evidencias: [{ nome: "mortes sem troca e sem aliado por perto", valor: p.isolado, unidade: "%", amostra: p.mortesComPosicao, de: "mortes" }, ...(trRef ? [ev("mortes trocadas pelo time", p.trocado, trRef, p.mortes, "mortes")] : [])],
    oQueFazer: "Antes de dar o peek, confira no minimapa se alguém consegue trocar você.", medir: "Mortes trocadas pelo time." });
  else if (trRef && p.mortes >= 40 && p.trocado < trRef - 6) naoMecanica({ id: "partida_troca", titulo: "Suas mortes não são trocadas", base: lim((trRef - p.trocado) / 40, 0.1, 0.5), evidencias: [ev("mortes trocadas pelo time", p.trocado, trRef, p.mortes, "mortes")], oQueFazer: "Avise antes de entrar e ande no ritmo de um aliado, com um ou dois segundos de diferença.", medir: "Mortes trocadas pelo time." });
  const at = p.ataque, de = p.defesa;
  if (at.rounds >= 60 && de.rounds >= 60 && Math.abs(at.vitoria - de.vitoria) >= 15) { const a = at.vitoria < de.vitoria, f = a ? at : de, o = a ? de : at; naoMecanica({ id: a ? "partida_lado_ataque" : "partida_lado_defesa", titulo: a ? "Ataque bem mais fraco que a defesa" : "Defesa bem mais fraca que o ataque", estado: "indício", base: lim((o.vitoria - f.vitoria) / 60, 0.1, 0.45),
    evidencias: [{ nome: `rounds vencidos ${a ? "no ataque" : "na defesa"}`, valor: f.vitoria, unidade: "%", referencia: o.vitoria, refNome: a ? "na defesa" : "no ataque", amostra: f.rounds, de: "rounds" }, { nome: `seu dano por round ${a ? "no ataque" : "na defesa"}`, valor: f.adr, unidade: "", referencia: o.adr, refNome: a ? "na defesa" : "no ataque" }],
    oQueFazer: a ? "Tenha uma execução simples por mapa: onde entrar, que utilidade usar e onde segurar depois do plant." : "Combine com o time quem segura cada entrada e jogue o retake junto, em vez de morrer sozinho no site.", medir: `Rounds vencidos ${a ? "no ataque" : "na defesa"}.` }); }
  const top = p.agentes[0];
  if (p.partidas >= 10 && p.agentes.length >= 5 && top.partidas / p.partidas < 0.35) naoMecanica({ id: "partida_agentes", titulo: "Troca demais de agente", estado: "indício", base: 0.25, evidencias: [{ nome: "agentes diferentes", valor: p.agentes.length, unidade: "", amostra: p.partidas, de: "partidas" }, { nome: "partidas com o agente mais usado", valor: Math.round((top.partidas / p.partidas) * 100), unidade: "%" }],
    oQueFazer: "Fique com dois agentes por algumas semanas. Assim sobra atenção para posicionamento e mira.", medir: "Partidas com os seus dois agentes principais." });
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

// Plano do dia: até 10 minutos, poucos treinos e uma meta clara em cada um.
const LIMITE_SEGUNDOS = 600, VERSAO_PLANO = 2;
function objetivo(diag, hab) {
  const n = diag.notas?.habilidades?.[hab]; if (!n) return null;
  const nome = n.nome.toLowerCase();
  if (n.valor === null) return { habilidade: hab, alvo: null, texto: `Primeira medida de ${nome}` };
  const atual = Math.round(n.valor), alvo = atual < n.meta ? Math.min(n.meta, atual + 5) : n.meta;
  return { habilidade: hab, alvo, texto: atual < n.meta ? `Meta: ${alvo}% de ${nome} (hoje ${atual}%)` : `Manter ${nome} acima de ${n.meta}% (hoje ${atual}%)` };
}
function montarPlano(diag, rodadas, agora = Date.now()) {
  const testados = new Set(rodadas.filter((r) => agora - r.em <= 14 * DIA).map((r) => r.codigo));
  const faltam = AVALIACAO.filter((c) => !testados.has(c));
  const item = (codigo, vezes, motivo, obj) => ({ codigo, nome: TREINOS[codigo].nome, vezes, motivo, objetivo: obj, segundos: TREINOS[codigo].segundos, feitas: 0 });
  const minutos = (itens) => Math.max(1, Math.round(itens.reduce((a, i) => a + i.segundos * i.vezes, 0) / 60));
  if (faltam.length) {
    const itens = AVALIACAO.map((c) => ({ ...item(c, 1, `mede ${TREINOS[c].treina.map((h) => HABILIDADES[h].nome.toLowerCase()).join(", ")}`, { habilidade: null, alvo: null, texto: "Jogue normal: esta rodada só mede" }), feitas: testados.has(c) ? 1 : 0 }));
    return { versao: VERSAO_PLANO, tipo: "avaliacao", titulo: "Teste rápido", porque: `${itens.length} rodadas curtas para descobrir onde treinar.`, minutos: minutos(itens), itens };
  }
  const comTreino = diag.achados.filter((a) => a.treinos.length && a.estado !== "não é mecânica");
  const foco = comTreino[0], segundo = comTreino.find((a) => foco && a.habilidade !== foco.habilidade);
  const itens = [], por = (codigo, vezes, motivo, hab) => { const c = dificuldade(codigo, rodadas), ja = itens.find((i) => i.codigo === c); if (ja) ja.vezes += vezes; else itens.push(item(c, vezes, motivo, objetivo(diag, hab || TREINOS[c].treina[0]))); };
  if (foco) por(foco.treinos[0], 2, "foco", foco.habilidade);
  if (segundo) por(segundo.treinos[0], 1, "segundo ponto", segundo.habilidade);
  if (!foco?.mapa) por(MAPAS.Split[0], 1, "aplicar no mapa", "mira"); // com mapa no foco, o foco já é no mapa
  if (!foco) por(AVALIACAO[1], 1, "manutenção", "primeiro");
  // Corta do fim até caber no tempo, sem tirar o foco.
  while (itens.length > 1 && minutos(itens) * 60 > LIMITE_SEGUNDOS) { const u = itens[itens.length - 1]; if (u.vezes > 1) u.vezes--; else itens.pop(); }
  for (const i of itens) i.feitas = Math.min(i.vezes, feitoHoje(rodadas, i.codigo, agora));
  return { versao: VERSAO_PLANO, tipo: "treino", foco: foco?.id || null, titulo: foco ? foco.titulo : "Manutenção", porque: foco ? foco.oQueFazer : Object.values(diag.notas.habilidades).some((h) => h.valor === null || h.confianca === "baixa") ? "Ainda faltam lances em algumas habilidades. Estas rodadas completam a leitura." : "Nada ficou abaixo da meta nos últimos 14 dias. Mantenha o ritmo.", minutos: minutos(itens), itens };
}
// Diz se a rodada que acabou bateu a meta do plano para aquele treino.
function conferirMeta(plano, r) {
  const i = plano?.itens?.find((x) => x.codigo === r.codigo), o = i?.objetivo; if (!o?.habilidade || o.alvo === null) return null;
  const n = notas([r]).habilidades[o.habilidade]; if (n.valor === null || n.amostra < 5) return null;
  const v = Math.round(n.valor), nome = n.nome.toLowerCase();
  return v >= o.alvo ? `Meta batida: ${v}% de ${nome} (meta ${o.alvo}%).` : `${n.nome}: ${v}%. Faltaram ${o.alvo - v} pontos para a meta de ${o.alvo}%.`;
}
module.exports = { diagnosticar, montarPlano, dificuldade, conferirMeta, VERSAO_PLANO };
