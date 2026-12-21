// Deixa a pasta pronta para jogar: baixa o trainer, encaixa a plataforma, gera os treinos e baixa o motor 3D.
// Quem roda é o MiraCoach.exe, com o Node que vem dentro do Electron. Pode rodar de novo: só baixa o que falta.
// Uso: preparar.mjs [--conferir]   (--conferir confere o hash de todos os arquivos do trainer)
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const raiz = path.dirname(fileURLToPath(import.meta.url)), trainer = path.join(raiz, "trainer"), app = path.join(trainer, "app");
const { trainer: VERSAO } = JSON.parse(fs.readFileSync(path.join(raiz, "versao.json"), "utf8"));
const REPO = process.env.MIRACOACH_FONTE_TRAINER || "unkwsr/open-aim";
const API = process.env.MIRACOACH_API || "https://api.github.com", RAW = process.env.MIRACOACH_RAW || "https://raw.githubusercontent.com";
const MARCA = path.join(trainer, ".miracoach-trainer.json"), ORIGINAIS = path.join(trainer, ".miracoach-original");
// O que não é preciso para jogar: o código-fonte do motor (ele vem pronto da release) e a documentação.
const FORA = ["native/", "docs/", ".github/"];
const parar = (t) => { console.error("\n" + t); process.exit(1); };
const mb = (n) => (n / 1e6).toFixed(0) + " MB";
const blob = (b) => crypto.createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex"); // o mesmo hash que o Git usa

async function pegar(url, tentativas = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "MiraCoach" }, signal: AbortSignal.timeout(120000) });
      if (r.ok) return Buffer.from(await r.arrayBuffer());
      if (r.status === 404 || r.status === 403 && i >= 2) throw Object.assign(new Error(`O GitHub respondeu ${r.status} para ${url}`), { fatal: r.status === 404 });
      throw new Error(`O GitHub respondeu ${r.status}`);
    } catch (e) { if (e.fatal || i >= tentativas) throw e; await new Promise((ok) => setTimeout(ok, 1500 * i)); }
  }
}

async function baixarTrainer(conferir) {
  let marca = null; try { marca = JSON.parse(fs.readFileSync(MARCA, "utf8")); } catch {}
  if (marca?.versao === VERSAO && !conferir && fs.existsSync(path.join(app, "main.js"))) return false;
  console.log(`Conferindo o trainer ${VERSAO}.`);
  const lista = JSON.parse((await pegar(`${API}/repos/${REPO}/git/trees/v${VERSAO}?recursive=1`)).toString("utf8"));
  if (lista.truncated) parar("A lista de arquivos do trainer veio incompleta. Tente de novo mais tarde.");
  const arquivos = lista.tree.filter((e) => e.type === "blob" && !FORA.some((p) => e.path.startsWith(p)));
  // Os arquivos que a plataforma muda são conferidos pela cópia original guardada.
  const confere = (e) => {
    for (const f of [path.join(ORIGINAIS, e.path), path.join(trainer, e.path)]) { try { if (blob(fs.readFileSync(f)) === e.sha) return true; } catch {} }
    return false;
  };
  const faltam = arquivos.filter((e) => !confere(e)), total = faltam.reduce((a, e) => a + e.size, 0);
  if (faltam.length) {
    const { bavail, bsize } = fs.statfsSync(fs.existsSync(trainer) ? trainer : raiz);
    if (bavail * bsize < total + 2e9) parar(`Falta espaço em disco: o trainer precisa de ${mb(total + 2e9)} e há ${mb(bavail * bsize)} livres.`);
    console.log(`Baixando ${faltam.length} arquivos do trainer (${mb(total)}). Se a internet cair, abra de novo e continua daqui.`);
    let feito = 0, n = 0, ultimo = 0; const fila = [...faltam];
    const trabalhar = async () => {
      for (let e; (e = fila.shift()); ) {
        const b = await pegar(`${RAW}/${REPO}/v${VERSAO}/${e.path.split("/").map(encodeURIComponent).join("/")}`);
        if (blob(b) !== e.sha) throw new Error(`O arquivo ${e.path} chegou corrompido.`);
        const destino = path.join(trainer, e.path); fs.mkdirSync(path.dirname(destino), { recursive: true });
        fs.rmSync(path.join(ORIGINAIS, e.path), { force: true }); fs.writeFileSync(destino, b);
        feito += e.size; n++;
        if (Date.now() - ultimo > 1000) { ultimo = Date.now(); process.stdout.write(`\r  ${String(Math.floor((feito / Math.max(total, 1)) * 100)).padStart(3)}%  ${n} de ${faltam.length} arquivos   `); }
      }
    };
    await Promise.all(Array.from({ length: 8 }, trabalhar));
    process.stdout.write("\r  100%" + " ".repeat(40) + "\n");
  }
  fs.writeFileSync(MARCA, JSON.stringify({ versao: VERSAO, arquivos: arquivos.length }));
  return true;
}

const rodarNode = (args, cwd) => spawnSync(process.execPath, args, { cwd, stdio: "inherit", env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } }).status === 0;
try { await baixarTrainer(process.argv.includes("--conferir")); }
catch (e) { parar(`Não consegui baixar o trainer: ${e.message}\nConfira a internet e abra o MiraCoach de novo.`); }
console.log("Encaixando a plataforma.");
if (!rodarNode(["aplicar.mjs"], raiz)) parar("Não consegui encaixar a plataforma no trainer.");
if (!rodarNode([path.join("..", "scripts", "build-scenarios.mjs")], app)) parar("Não consegui montar a lista de treinos.");
// A marca de pronto só é gravada com o motor completo; sem ela, a próxima abertura continua o download.
const { versao } = JSON.parse(fs.readFileSync(path.join(raiz, "versao.json"), "utf8"));
try { if (await (await import("./plataforma/baixar-motor.mjs")).baixarMotor()) fs.writeFileSync(path.join(trainer, ".miracoach-pronto.json"), JSON.stringify({ versao })); }
catch (e) { console.warn(`\nO motor 3D não foi baixado: ${e.message}\nO MiraCoach abre assim mesmo, com o motor web. Abra de novo para continuar o download.`); }
// Placa de vídeo: sem o driver dela, o Windows usa um adaptador básico e nenhum dos motores 3D abre.
if (process.platform === "win32") {
  const r = spawnSync("powershell", ["-NoProfile", "-Command", "(Get-CimInstance Win32_VideoController).Name"], { encoding: "utf8" });
  const placas = String(r.stdout || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  if (r.status === 0 && placas.length && placas.every((n) => /microsoft basic|basic display|basic render|remote display/i.test(n)))
    console.log(`\nATENÇÃO: o Windows está usando "${placas[0]}", sem o driver da placa de vídeo. Sem ele as rodadas não abrem.\nInstale o driver e reinicie o PC:\n  AMD: https://www.amd.com/pt/support/download/drivers.html\n  NVIDIA: https://www.nvidia.com/pt-br/drivers/\n  Intel: https://www.intel.com.br/content/www/br/pt/support/detect.html\n`);
}
