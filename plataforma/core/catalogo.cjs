// Treinos do trainer v1.6.0 que o coach pode indicar. Todo código daqui existe em trainer/scenarios (há teste para isso).
"use strict";
const MAPAS = {
  Abyss: ["36afa3da2e3134c5", "bcc026278b45c206"], Ascent: ["8bc169307d5a99cd", "87a361b2c17e0042"],
  Bind: ["9da50a5d6e9f75a6", "a5f55fd4b78ff0f1"], Corrode: ["901ae2e9901e0828", "7cdde140321c07dd"],
  Fracture: ["2e05f7001200e024", null], Haven: ["17b1d2dfe79fd055", "f4dd449a25c0afdf"],
  Icebox: ["fe3d754fd25c37d1", "a2e2559855580291"], Lotus: ["789f9e6dc075e747", "e759f847c60c90e5"],
  Pearl: ["4d3463ed551be971", null], Split: ["42892b6f8794298d", "0a18b502eae99be7"],
  Summit: ["b212f6540b47679a", "ba9af09e219369fd"], Sunset: ["1071e62347b16dcb", null],
};
const TREINOS = {
  fa57a1ef00000002: { nome: "Aim Reflex Rush", treina: ["flick", "primeiro"] },
  a17a008000000120: { nome: "Aim Rush Boxyard", treina: ["flick", "estabilidade"] },
  a17a005000000110: { nome: "Aim Rush Layout 1", treina: ["flick", "estabilidade"] },
  "453dc8365b6c993c": { nome: "Sunset: peekers e strafe", treina: ["estabilidade", "parado", "primeiro"] },
  b07c4a1e8d2f0612: { nome: "Bot Tracking", treina: ["tracking"] },
  b07c4a1e8d2f0613: { nome: "Bot Tracking 360", treina: ["tracking"] },
  b07c4a1e8d2f0614: { nome: "Air Tracking", treina: ["tracking"] },
  "95db7dec27f4fb1c": { nome: "Haven: segurar A contra flashes (fácil)", treina: ["flash"] },
  d5a8557a5d9537e3: { nome: "Ascent: Dock contra flashes (difícil)", treina: ["flash"] },
  bb7624010563ab6b: { nome: "Split: segurar o site A (difícil)", treina: ["defesa"] },
  ba57eaef9806416c: { nome: "Pearl: segurar A", treina: ["defesa"] },
  fe8b1eeba462f3bd: { nome: "Icebox: segurar o site", treina: ["defesa"] },
};
for (const [mapa, [facil, dificil]] of Object.entries(MAPAS)) {
  TREINOS[facil] = { nome: `${mapa}: pré-mira${dificil ? " (fácil)" : ""}`, treina: ["mira"], mapa, proximo: dificil || undefined };
  if (dificil) TREINOS[dificil] = { nome: `${mapa}: pré-mira (difícil)`, treina: ["mira"], mapa };
}
// Duração de cada treino em segundos (campo duration dos cenários do trainer 1.6.0), para o plano caber no tempo.
const SEGUNDOS = { a17a008000000120: 300, a17a005000000110: 300, fa57a1ef00000002: 120, "453dc8365b6c993c": 120, d5a8557a5d9537e3: 90, "95db7dec27f4fb1c": 90,
  bb7624010563ab6b: 90, ba57eaef9806416c: 90, fe8b1eeba462f3bd: 90, "9da50a5d6e9f75a6": 90, a5f55fd4b78ff0f1: 90, "901ae2e9901e0828": 90, "7cdde140321c07dd": 90,
  fe3d754fd25c37d1: 120, a2e2559855580291: 120, "4d3463ed551be971": 120, "1071e62347b16dcb": 120 };
for (const [c, t] of Object.entries(TREINOS)) t.segundos = SEGUNDOS[c] || 60;
// Teste curto (uns 5 minutos): pré-mira, puxada com primeiro tiro e mira parada contra quem dá strafe.
// Tracking e flash não entram: quase não decidem duelo no VALORANT e só são medidos se virarem foco.
const AVALIACAO = ["8bc169307d5a99cd", "fa57a1ef00000002", "453dc8365b6c993c"];

// Cada nota é uma porcentagem medida, e não uma comparação com outros jogadores.
// "meta" é a referência inicial definida por este projeto; recalibrar quando houver dados dos amigos.
const HABILIDADES = {
  mira: { nome: "Altura da mira", mede: "tempo com a mira na altura da cabeça", meta: 70, unidade: "segundos de pré-mira", minimo: 60, alto: 240,
    dica: "Antes de abrir o ângulo, encoste a mira onde a cabeça vai aparecer e só depois ande.", treinos: ["17b1d2dfe79fd055", "42892b6f8794298d", "b212f6540b47679a"] },
  flick: { nome: "Flick", mede: "puxadas que param em cima do alvo", meta: 60, unidade: "puxadas", minimo: 30, alto: 120,
    dica: "Faça a puxada um pouco mais devagar e termine com um ajuste curto.", treinos: ["fa57a1ef00000002"] },
  primeiro: { nome: "Primeiro tiro", mede: "inimigos acertados já no primeiro tiro", meta: 50, unidade: "inimigos", minimo: 30, alto: 120,
    dica: "Espere a mira chegar na cabeça. Um tiro certo vale mais que três rápidos.", treinos: ["fa57a1ef00000002"] },
  estabilidade: { nome: "Mira parada no tiro", mede: "primeiros tiros com a mira já estável", meta: 70, unidade: "primeiros tiros", minimo: 30, alto: 120,
    dica: "Você clica com a mira ainda correndo. Chegue, pare a mão e então atire.", treinos: ["453dc8365b6c993c"] },
  parado: { nome: "Parar para atirar", mede: "tiros dados sem erro de movimento", meta: 85, unidade: "tiros", minimo: 60, alto: 300,
    dica: "Toque a tecla contrária antes do tiro para zerar o movimento.", treinos: ["ba57eaef9806416c"] },
  tracking: { nome: "Tracking", mede: "tempo com a mira no alvo em movimento", meta: 50, unidade: "rodadas", minimo: 3, alto: 8,
    dica: "Siga o corpo com movimento contínuo e corrija pouco a pouco.", treinos: ["b07c4a1e8d2f0613", "b07c4a1e8d2f0614"] },
  flash: { nome: "Virar da flash", mede: "flashes de que você escapou", meta: 70, unidade: "flashes", minimo: 10, alto: 30,
    dica: "Vire assim que ouvir a flash e volte com a mira no mesmo ângulo.", treinos: ["d5a8557a5d9537e3"] },
};
module.exports = { MAPAS, TREINOS, AVALIACAO, HABILIDADES };
