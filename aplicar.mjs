// Encaixa a plataforma no clone do trainer. Só muda 4 arquivos, e para se algum trecho não for o esperado.
// Uso: node aplicar.mjs            (aplica; pode repetir)
//      node aplicar.mjs --checar   (só confere)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const raiz = path.dirname(fileURLToPath(import.meta.url)), app = path.join(raiz, "trainer", "app"), checar = process.argv.includes("--checar"), VERSAO = "1.6.0";
const versao = JSON.parse(fs.readFileSync(path.join(app, "package.json"), "utf8")).version;
if (versao !== VERSAO) { console.error(`O trainer clonado é ${versao}; esta plataforma foi feita para ${VERSAO}.`); process.exit(1); }
const REGRAS = {
  "main.js": [
    ['process.env.AIM_PROFILE = path.join(TEST_ROOT, "test-data");', 'process.env.AIM_PROFILE = path.join(TEST_ROOT, "..", "dados", "trainer"); /* miracoach */'],
    ['const communityFeed = require("./community-feed");', 'const communityFeed = require("./community-feed");\nconst miracoach = require("../../plataforma/index.cjs").noElectron(); /* miracoach */'],
    ['  ["BRAND NAME", BRAND_NAME_JS],\n', '  ["BRAND NAME", BRAND_NAME_JS],\n  ["MIRACOACH", miracoach.scriptDoLobby], /* miracoach */\n'],
    ['async function handle(req, res) {\n', 'async function handle(req, res) {\n  if (await miracoach.atender(req, res, PORT)) return; /* miracoach */\n'],
    ['    if (pagePath.startsWith(STUDIO_PATH)) {\n      win.webContents.mainFrame', '    if (pagePath.startsWith("/coach")) { show(); return; } /* miracoach */\n    if (pagePath.startsWith(STUDIO_PATH)) {\n      win.webContents.mainFrame'],
    ['mainWindow = createWindow(ORIGIN + START_PATH);', 'mainWindow = createWindow(ORIGIN + "/coach/"); /* miracoach */'],
  ],
  "native-round.js": [
    ['const UPSTREAM = (PACKAGED ?', 'const UPSTREAM = (process.env.MIRACOACH_UPSTREAM /* miracoach */ ? process.env.MIRACOACH_UPSTREAM : PACKAGED ?'],
    ['    if (m.type === "result") {\n      if (m.runFile)', '    if (m.type === "result") {\n      try { require("../../plataforma/index.cjs").noElectron().resultadoNativo(m); } catch (err) { log(`miracoach: ${err.message}`); } /* miracoach */\n      if (m.runFile)'],
  ],
};
const JOGO = [
  ['const wt=up(G,Yn.value,zn);In();', 'const wt=up(G,Yn.value,zn);globalThis.__coachRound?.(wt,ge,zn,gt);/* miracoach */In();'],
  ['const wt=up(G,Yn.value,zn),pn=Gt.value?.workshop??null;', 'const wt=up(G,Yn.value,zn);globalThis.__coachRound?.(wt,ge,zn,gt);/* miracoach */const pn=Gt.value?.workshop??null;'],
];
REGRAS["site/next/js/OkAdunfX.js"] = JOGO; REGRAS["site/_assets/r20261021-1/next/js/OkAdunfX.js"] = JOGO;
const prontos = [];
for (const [arq, regras] of Object.entries(REGRAS)) {
  const f = path.join(app, arq); let s = fs.readFileSync(f, "utf8"); const crlf = s.includes("\r\n"); if (crlf) s = s.replaceAll("\r\n", "\n");
  for (const [de, para] of regras) {
    if (s.split(para).length === 2) continue; // já aplicado
    if (s.split(de).length !== 2) { console.error(`Parei: o trecho esperado não está em ${arq}.\n  ${de.trim().slice(0, 90)}\nNada foi alterado.`); process.exit(1); }
    s = s.replace(de, () => para);
  }
  prontos.push([f, crlf ? s.replaceAll("\n", "\r\n") : s]);
}
if (!checar) for (const [f, s] of prontos) fs.writeFileSync(f, s);
console.log(checar ? "Tudo certo: os trechos batem com o trainer " + VERSAO + "." : "Plataforma encaixada no trainer " + VERSAO + ".");
