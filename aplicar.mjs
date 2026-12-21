// Encaixa a plataforma no clone do trainer. Só muda 7 arquivos, e para se algum trecho não for o esperado.
// Uso: node aplicar.mjs            (aplica; pode repetir)
//      node aplicar.mjs --checar   (só confere)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const raiz = path.dirname(fileURLToPath(import.meta.url)), app = path.join(raiz, "trainer", "app"), checar = process.argv.includes("--checar"), VERSAO = "1.6.0";
const versao = JSON.parse(fs.readFileSync(path.join(app, "package.json"), "utf8")).version;
if (versao !== VERSAO) { console.error(`O trainer clonado é ${versao}; esta plataforma foi feita para ${VERSAO}.`); process.exit(1); }
const REGRAS = {
  "main.js": [
    // Ícone do MiraCoach na janela e na barra de tarefas.
    ['    icon: path.join(__dirname, "build", "icon.ico"),', '    icon: path.join(__dirname, "..", "..", "plataforma", "ui", "miracoach.ico"), /* miracoach */'],
    ['process.env.AIM_PROFILE = path.join(TEST_ROOT, "test-data");', 'process.env.AIM_PROFILE = path.join(TEST_ROOT, "..", "dados", "trainer"); /* miracoach */'],
    ['const communityFeed = require("./community-feed");', 'const communityFeed = require("./community-feed");\nconst miracoach = require("../../plataforma/index.cjs").noElectron(); /* miracoach */'],
    ['  ["BRAND NAME", BRAND_NAME_JS],\n', '  ["BRAND NAME", BRAND_NAME_JS],\n  ["MIRACOACH", miracoach.scriptDoLobby], /* miracoach */\n'],
    ['async function handle(req, res) {\n', 'async function handle(req, res) {\n  if (await miracoach.atender(req, res, PORT)) return; /* miracoach */\n'],
    ['    if (pagePath.startsWith(STUDIO_PATH)) {\n      win.webContents.mainFrame', '    if (pagePath.startsWith("/coach")) { show(); return; } /* miracoach */\n    if (pagePath.startsWith(STUDIO_PATH)) {\n      win.webContents.mainFrame'],
    ['mainWindow = createWindow(ORIGIN + START_PATH);', 'mainWindow = createWindow(ORIGIN + "/coach/"); /* miracoach */'],
  ],
  "native-round.js": [
    // Sem isto, fora do instalador oficial o motor procura os gráficos (assets-local) numa pasta de desenvolvimento que não existe.
    ['const NATIVE_ROOT = PACKAGED ?', 'const NATIVE_ROOT = process.env.AIM_NATIVE_ROOT /* miracoach */ ? process.env.AIM_NATIVE_ROOT : PACKAGED ?'],
    ['const UPSTREAM = (PACKAGED ?', 'const UPSTREAM = (process.env.MIRACOACH_UPSTREAM /* miracoach */ ? process.env.MIRACOACH_UPSTREAM : PACKAGED ?'],
    ['    if (m.type === "result") {\n      if (m.runFile)', '    if (m.type === "result") {\n      try { require("../../plataforma/index.cjs").noElectron().resultadoNativo(m); } catch (err) { log(`miracoach: ${err.message}`); } /* miracoach */\n      if (m.runFile)'],
  ],
};
// Português como idioma inicial (uma vez; depois vale o que a pessoa escolher em Configurações > Idioma).
REGRAS["main.js"].push(['const LANG_HEAD = `<script>(() => { let c = "en";\n', 'const LANG_HEAD = `<script>(() => { let c = "pt-BR"; /* miracoach */\ntry { if (!localStorage.getItem("mc-idioma-v1")) { localStorage.setItem("aim-ui-lang", "pt-BR"); localStorage.setItem("mc-idioma-v1", "1"); } } catch {}\n']);
REGRAS["main.js"].push(['    langStrings.set(code, strings);', '    strings = require("../../plataforma/idioma.cjs").completar(code, strings); /* miracoach */\n    langStrings.set(code, strings);']);
// Sem pedidos de doação. O crédito ao autor do trainer continua no README e em Ajustes.
REGRAS["lobby-bar.js"] = [['    bar.prepend(supportLink);\n    perkCard(supportLink);\n', '    /* miracoach: sem botão de doação */\n']];
REGRAS["leaderboards.js"] = [
  ['const teaserHtml = () => `', 'const teaserHtml = () => ""; /* miracoach */ const teaserAntigo = () => `'],
  ['Supporter</b>${esc(name)} supports openVaim on Ko-fi. Supporters get a coloured name, this badge and a title.<a href="${KOFI}" target="_blank" rel="noopener noreferrer">Buy me a Ko-fi ↗</a>`;', 'Supporter</b>${esc(name)}`; /* miracoach */'],
];
const JOGO = [
  ['const wt=up(G,Yn.value,zn);In();', 'const wt=up(G,Yn.value,zn);globalThis.__coachRound?.(wt,ge,zn,gt);/* miracoach */In();'],
  ['const wt=up(G,Yn.value,zn),pn=Gt.value?.workshop??null;', 'const wt=up(G,Yn.value,zn);globalThis.__coachRound?.(wt,ge,zn,gt);/* miracoach */const pn=Gt.value?.workshop??null;'],
];
// Se o motor 3D novo falhar ao abrir a rodada, a rodada segue no motor web e o Coach explica o motivo.
REGRAS["site/local/native-game-bridge.mjs"] = [['      // native-only-v1 (16 Dec 2026, user test): no switch to the web engine; the load error shows instead.\n      throw err;\n', '      // miracoach: troca para o motor web em vez de parar em "Preparation failed".\n      globalThis.__coachMotorFalhou?.(err?.message);\n      toWeb("native load failed");\n      return web.engine.prepareScenario(report, signal);\n']];
REGRAS["site/next/js/OkAdunfX.js"] = JOGO; REGRAS["site/_assets/r20261021-1/next/js/OkAdunfX.js"] = JOGO;
const prontos = [];
for (const [arq, regras] of Object.entries(REGRAS)) {
  // Parte sempre do arquivo original (guardado na primeira vez), para uma versão nova da plataforma poder mudar as regras.
  const f = path.join(app, arq), original = path.join(raiz, "trainer", ".miracoach-original", "app", arq);
  let s = fs.existsSync(original) ? fs.readFileSync(original, "utf8") : fs.readFileSync(f, "utf8");
  if (!fs.existsSync(original) && !s.includes("miracoach") && !checar) { fs.mkdirSync(path.dirname(original), { recursive: true }); fs.copyFileSync(f, original); }
  const crlf = s.includes("\r\n"); if (crlf) s = s.replaceAll("\r\n", "\n");
  for (const [de, para] of regras) {
    if (s.split(para).length === 2) continue; // já aplicado
    if (s.split(de).length !== 2) { console.error(`Parei: o trecho esperado não está em ${arq}.\n  ${de.trim().slice(0, 90)}\nNada foi alterado.`); process.exit(1); }
    s = s.replace(de, () => para);
  }
  prontos.push([f, crlf ? s.replaceAll("\n", "\r\n") : s]);
}
if (!checar) for (const [f, s] of prontos) fs.writeFileSync(f, s);
console.log(checar ? "Tudo certo: os trechos batem com o trainer " + VERSAO + "." : "Plataforma encaixada no trainer " + VERSAO + ".");
