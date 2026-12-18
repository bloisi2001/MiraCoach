// Completa a tradução pt-BR do trainer: descrições dos treinos e avisos que ele ainda mostra em inglês.
"use strict";
const fs = require("node:fs"), path = require("node:path");
const ATIRAM = { "Bots don't shoot.": "Os bots não atiram.", "Bots shoot back.": "Os bots atiram de volta." };
const TEXTOS = {
  "Some spots are random. Route through Mid to B.": "Algumas posições são aleatórias. Rota do Meio até a B.",
  "Same spots as the Hard version. Bots don't shoot.": "Mesmas posições da versão difícil. Os bots não atiram.",
  "15 bots at random spots, including two off-angles you can't pre-aim. Bots don't shoot.": "15 bots em posições aleatórias, com dois ângulos incomuns que não dá para pré-mirar. Os bots não atiram.",
  "Retake B site through Mid. Bots don't shoot.": "Retake da B pelo Meio. Os bots não atiram.",
  "Enter the corner from A Main, without going through A Short. Always spawns 15 bots at random positions.": "Entre no canto pelo A Main, sem passar pelo A Short. Sempre 15 bots em posições aleatórias.",
  "Route from A Long onto A site. Bots don't shoot.": "Rota do A Long até o site A. Os bots não atiram.",
  "A Short only. Bots don't shoot. Basic angles.": "Só o A Short, com ângulos básicos. Os bots não atiram.",
  "Route from A Main onto A site. Bots don't shoot.": "Rota do A Main até o site A. Os bots não atiram.",
  "Standard pre-aim spots. Watch the corners. Bots don't shoot.": "Posições comuns de pré-mira. Cuidado com os cantos. Os bots não atiram.",
  "Route from A Main onto A site. Bots don't move or shoot.": "Rota do A Main até o site A. Os bots não se movem nem atiram.",
  "13 bots at random spots. Retake A site from CT.": "13 bots em posições aleatórias. Retake da A pela base defensora.",
  "Learn the route and the bot spots. Bots don't shoot.": "Aprenda a rota e as posições dos bots. Eles não atiram.",
  "15 bots at random spots. Retake B site through Heaven.": "15 bots em posições aleatórias. Retake da B pelo Heaven.",
  "Route from Mid up to B Heaven. Bots don't shoot.": "Rota do Meio até o Heaven da B. Os bots não atiram.",
  "Some bots move. Route from A Main to the front of CT.": "Alguns bots se movem. Rota do A Main até a frente da base defensora.",
  "60 seconds. Bots shoot back.": "60 segundos. Os bots atiram de volta.",
  "150 health, 30 seconds. Bots shoot back.": "150 de vida, 30 segundos. Os bots atiram de volta.",
  "15 bots at random spots. Bots shoot back.": "15 bots em posições aleatórias. Eles atiram de volta.",
  "18 bots at random spots. Bots shoot faster. Watch crossfires and corners.": "18 bots em posições aleatórias, que atiram mais rápido. Cuidado com fogo cruzado e cantos.",
  "Hold the dock angles while bots flash and swing. Catch as many of them as you can through the flashes.": "Segure os ângulos da doca enquanto os bots jogam flash e abrem. Acerte o máximo que conseguir entre as flashes.",
  "Follow the route around the A corner. Watch the crossfire from A Short and the corner. Always spawns 15 bots.": "Siga a rota pelo canto da A. Cuidado com o fogo cruzado do A Short e do canto. Sempre 15 bots.",
  "Same route and bots as the Easy version. Bots shoot back; clear the angles one at a time.": "Mesma rota e bots da versão fácil, mas eles atiram de volta. Limpe um ângulo por vez.",
  "Bots shoot faster. 15 bots at random spots.": "15 bots em posições aleatórias, que atiram mais rápido.",
  "Bots shoot back. Watch the crossfires. Fixed spots.": "Posições fixas. Os bots atiram de volta. Cuidado com o fogo cruzado.",
  "20 bots, random from fixed spots, with crossfires. Bots shoot back.": "20 bots sorteados entre posições fixas, com fogo cruzado. Eles atiram de volta.",
  "Same spots as the Easy version. Crouching and swinging bots shoot faster.": "Mesmas posições da versão fácil. Bots agachados e que abrem o ângulo atiram mais rápido.",
  "Watch the route and the crossfires. Bots shoot back.": "Atenção à rota e ao fogo cruzado. Os bots atiram de volta.",
  "Same route as the Easy version. Bots shoot back, and dying ends the round.": "Mesma rota da versão fácil. Os bots atiram de volta, e morrer encerra a rodada.",
  "13 bots at random spots. Watch the crossfires. Bots shoot back.": "13 bots em posições aleatórias. Cuidado com o fogo cruzado. Eles atiram de volta.",
  "Same route and bots as the Easy version. Bots shoot back.": "Mesma rota e bots da versão fácil. Eles atiram de volta.",
  "15 bots at random spots. Bots shoot faster; watch the crossfires.": "15 bots em posições aleatórias, que atiram mais rápido. Cuidado com o fogo cruzado.",
  "15 bots at random spots. Route from Heaven to site, dead ends included; clear carefully. Bots shoot back.": "15 bots em posições aleatórias. Rota do Heaven até o site, com becos sem saída: limpe com calma. Os bots atiram de volta.",
  "18 bots, random from fixed spots. Bots shoot faster; watch crossfires.": "18 bots sorteados entre posições fixas, que atiram mais rápido. Cuidado com o fogo cruzado.",
  "Same bots as the Easy version. Bots shoot back, and dying restarts the round.": "Mesmos bots da versão fácil. Eles atiram de volta, e morrer reinicia a rodada.",
  "Push from B main through Yellow onto B site. 10 static bots on the common angles: Yellow, site, Snowman, Back site and Hall.": "Avance do B Main pelo Yellow até o site B. 10 bots parados nos ângulos comuns: Yellow, site, Snowman, fundo do site e Hall.",
  "5 bots (Sova and Jett, Phantoms and Vandals) rush you. Pick the rank you play against on the card. Open yard: crate clusters, head-height cover and one long lane on the right. Random start each Play; bots never appear in your view. Kill them all, the next round starts 2 s later. Rounds repeat for 5 minutes; one life.": "5 bots (Sova e Jett, de Phantom e Vandal) correm até você. Escolha no cartão o elo deles. Pátio aberto, com grupos de caixas, cobertura na altura da cabeça e um corredor longo à direita. O início é aleatório, e os bots nunca surgem na sua visão. Mate todos e a próxima rodada começa em 2 s. As rodadas se repetem por 5 minutos, com uma vida só.",
  "Pure tracking. A training bot runs side to side in a 7 m lane 8 m away: it runs 1-2 s, stops for a moment, then turns around. Track it for 60 s: only time with left mouse HELD and the crosshair on it counts. Score = time on the head x 2 + time on the body (in ms). You stand still with no gun, only your crosshair.": "Tracking puro. Um bot corre de um lado para o outro em uma faixa de 7 m, a 8 m de você: corre de 1 a 2 s, para um instante e volta. Siga o bot por 60 s: só conta o tempo com o botão esquerdo SEGURADO e a mira nele. Pontos = tempo na cabeça x 2 + tempo no corpo (em ms). Você fica parado, sem arma, só com a mira.",
  "Pure tracking, all round you. A training bot runs circles round you 6 m away: it runs 1-2 s, stops for a moment, then runs on, sometimes the other way. Track it for 60 s: only time with left mouse HELD and the crosshair on it counts. Score = time on the head x 2 + time on the body (in ms). You stand still in the middle with no gun, only your crosshair.": "Tracking puro, à sua volta. Um bot corre em círculos a 6 m de você: corre de 1 a 2 s, para um instante e continua, às vezes para o outro lado. Siga o bot por 60 s: só conta o tempo com o botão esquerdo SEGURADO e a mira nele. Pontos = tempo na cabeça x 2 + tempo no corpo (em ms). Você fica parado no meio, sem arma, só com a mira.",
  "The desktop app is rendering on the CPU (software rendering), usually because the graphics driver isn't installed properly. Download the latest driver from your GPU maker's website (NVIDIA / AMD / Intel), install it, restart the computer and open the app again.": "O app está usando o processador para desenhar o jogo, em geral porque o driver de vídeo não está instalado direito. Baixe o driver mais novo no site do fabricante da sua placa (NVIDIA, AMD ou Intel), instale, reinicie o computador e abra o app de novo.",
};
// Descrições que só mudam nos números, como "15 of 23 spots each round, new spots every round. Bots shoot back."
function traduzir(t) {
  if (TEXTOS[t]) return TEXTOS[t];
  let m = /^(SUNSET B SITE EASY-HARD )?(\d+) of (\d+) spots each round, new spots every round\. (Bots .+)$/.exec(t);
  if (m && ATIRAM[m[4]]) return `${m[1] || ""}${m[2]} de ${m[3]} posições por rodada, sempre sorteadas. ${ATIRAM[m[4]]}`;
  m = /^(Trades: kill one and the next swings in\.|One enemy, comes back after each kill\.) (Bots .+)$/.exec(t);
  if (m && ATIRAM[m[2]]) return `${m[1][0] === "T" ? "Trocas: mate um e o próximo abre o ângulo." : "Um inimigo, que volta depois de cada kill."} ${ATIRAM[m[2]]}`;
  return null;
}
function completar(codigo, textos) {
  if (codigo !== "pt-BR") return textos;
  const extra = { ...TEXTOS };
  try { for (const i of JSON.parse(fs.readFileSync(path.join(__dirname, "../trainer/app/training-set.json"), "utf8")).items) { const p = traduzir(i.description || ""); if (p) extra[i.description] = p; } } catch {}
  return { ...extra, ...textos }; // a tradução oficial, quando existe, vale mais
}
module.exports = { completar, traduzir };
