// Clona o trainer, encaixa a plataforma, instala o Electron e baixa o motor 3D. Pode rodar de novo sem problema.
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const raiz = path.dirname(fileURLToPath(import.meta.url)), app = path.join(raiz, "trainer", "app");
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
// Confere se o Electron chegou de verdade: o download dele às vezes falha sem dar erro.
const electronOk = () => { try { return fs.existsSync(path.join(app, "node_modules", "electron", "dist", fs.readFileSync(path.join(app, "node_modules", "electron", "path.txt"), "utf8").trim())); } catch { return false; } };
for (let tentativa = 1; !electronOk(); tentativa++) {
  if (tentativa > 2) parar("O Electron não foi baixado. Confira a internet ou se o antivírus bloqueou, e rode de novo.");
  if (tentativa === 2) { console.log("Tentando de novo do zero."); fs.rmSync(path.join(app, "node_modules", "electron"), { recursive: true, force: true }); }
  if (!rodar("npm install --no-audit --no-fund", app)) continue;
  rodar("npx install-electron", app);
}
if (spawnSync(process.execPath, ["--test", path.join("plataforma", "testes", "tudo.test.cjs")], { cwd: raiz }).status !== 0) console.warn("Aviso: um teste da plataforma falhou neste computador.");

let motorOk = false;
try { motorOk = await (await import("./plataforma/baixar-motor.mjs")).baixarMotor(); }
catch (e) { console.warn(`\nO motor 3D não foi baixado: ${e.message}\nO MiraCoach abre assim mesmo, com o motor antigo. Rode o INSTALAR.bat de novo para continuar o download.`); }
// Placa de vídeo: sem o driver dela, o Windows usa um adaptador básico e nenhum dos motores 3D abre.
if (process.platform === "win32") {
  const r = spawnSync("powershell", ["-NoProfile", "-Command", "(Get-CimInstance Win32_VideoController | Where-Object { $_.Status -eq 'OK' -or $_.ConfigManagerErrorCode -eq 0 }).Name"], { encoding: "utf8" });
  const placas = String(r.stdout || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const reais = placas.filter((n) => !/microsoft basic|basic display|basic render|remote display/i.test(n));
  if (placas.length) console.log(`\nPlaca de vídeo: ${placas.join(", ")}`);
  if (r.status === 0 && !reais.length) console.log("\nATENÇÃO: o driver da placa de vídeo não está instalado, e sem ele o trainer não desenha as rodadas (\"Preparação falhou\").\nInstale o driver e reinicie o PC:\n  AMD: https://www.amd.com/pt/support/download/drivers.html\n  NVIDIA: https://www.nvidia.com/pt-br/drivers/\n  Intel: https://www.intel.com.br/content/www/br/pt/support/detect.html");
}
console.log(motorOk ? "\nTudo pronto. Abra com INICIAR.bat." : "\nInstalado sem o motor 3D novo. Abra com INICIAR.bat.");
