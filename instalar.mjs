// Clona o trainer, encaixa a plataforma e instala o Electron. Pode rodar de novo sem problema.
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const raiz = path.dirname(fileURLToPath(import.meta.url)), app = path.join(raiz, "trainer", "app"), win = process.platform === "win32";
const parar = (t) => { console.error("\n" + t); process.exit(1); };
// npm e npx são arquivos .cmd no Windows e precisam do cmd; os argumentos aqui são fixos.
const rodar = (linha, pasta = raiz) => spawnSync(linha, { cwd: pasta, stdio: "inherit", shell: true }).status === 0;

if (Number(process.versions.node.split(".")[0]) < 20) parar(`O Node.js precisa ser 20 ou mais novo. O seu é ${process.versions.node}.`);
if (spawnSync("git", ["--version"]).status !== 0) parar("Falta o Git. Instale em https://git-scm.com e rode de novo.");

if (!fs.existsSync(path.join(app, "package.json"))) {
  if (fs.existsSync(path.join(raiz, "trainer"))) parar("A pasta trainer existe, mas está incompleta. Apague essa pasta e rode de novo.");
  console.log("Baixando o trainer 1.6.0. São alguns GB, pode demorar.");
  const origem = process.env.MIRACOACH_TRAINER || "https://github.com/unkwsr/open-aim.git";
  const r = spawnSync("git", ["-c", "core.autocrlf=false", "-c", "core.longpaths=true", "-c", "advice.detachedHead=false", "clone", "--depth", "1", "--branch", "v1.6.0", origem, "trainer"], { cwd: raiz, stdio: "inherit" });
  if (r.status !== 0) parar("O download do trainer falhou. Confira a internet e o espaço em disco.");
}
console.log("Encaixando a plataforma.");
if (spawnSync(process.execPath, ["aplicar.mjs"], { cwd: raiz, stdio: "inherit" }).status !== 0) parar("Não consegui encaixar a plataforma no trainer.");
console.log("Instalando o Electron.");
if (!rodar("npm install --no-audit --no-fund", app) || !rodar("npx install-electron", app)) parar("A instalação do Electron falhou. Rode de novo.");
if (spawnSync(process.execPath, ["--test", path.join("plataforma", "testes", "tudo.test.cjs")], { cwd: raiz }).status !== 0) console.warn("Aviso: um teste da plataforma falhou neste computador.");

console.log("\nPronto. Abra com INICIAR.bat.");
const motor = createRequire(import.meta.url)("./plataforma/core/motor.cjs").procurar();
if (win && !motor?.pronto) console.log("Para usar o motor 3D novo, instale o openVaim e abra uma vez até baixar os mapas (cerca de 14 GB):\nhttps://github.com/unkwsr/open-aim/releases/download/v1.6.0/openVaim-Setup.exe");
