// MiraCoach.exe: instala na primeira vez e, depois, procura atualizações e abre o jogo.
// Um só executável: se a pasta dele ainda não tem o MiraCoach, ele instala; se já tem, atualiza e abre.
"use strict";
const fs = require("node:fs"), path = require("node:path"), os = require("node:os"), crypto = require("node:crypto");
const { spawn, spawnSync } = require("node:child_process"), readline = require("node:readline");
const yauzl = require("yauzl");

const EXE_VERSAO = require("../versao.json").versao;
const REPO = process.env.MIRACOACH_REPO || "bloisi2001/MiraCoach";
const API = process.env.MIRACOACH_API || "https://api.github.com";
const ELECTRON_URL = process.env.MIRACOACH_ELECTRON_URL || "https://github.com/electron/electron/releases/download";
const WIN = process.platform === "win32";
const NOME_EXE = "MiraCoach.exe";
const EMBUTIDO = path.join(__dirname, "codigo.zip"); // o código da plataforma desta versão, para instalar sem internet no GitHub do MiraCoach

// Tudo o que aparece na janela também vai para MiraCoach.log, ao lado do exe, para dar para ver o que houve depois.
const LOG = path.join(path.dirname(process.execPath), "MiraCoach.log");
const anotar = (t) => { try { fs.appendFileSync(LOG, `[${new Date().toISOString()}] ${t}\n`); } catch {} };
anotar(`início ${process.execPath} ${process.argv.slice(2).join(" ")}`);
process.on("uncaughtException", (e) => { anotar(`erro: ${e?.stack || e}`); console.error(e); });
process.on("unhandledRejection", (e) => { anotar(`erro: ${e?.stack || e}`); console.error(e); });
const dizer = (t = "") => { anotar(t); console.log(t); };
const mb = (n) => (n / 1e6).toFixed(0) + " MB";
const novo = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const lerJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };

function perguntar(texto) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((ok) => rl.question(texto, (r) => { rl.close(); ok(r.trim()); }));
}
async function falhar(texto) {
  anotar(`falha: ${texto}`); console.error("\n" + texto);
  if (process.stdin.isTTY) await perguntar("\nAperte Enter para fechar.");
  process.exit(1);
}

async function pegar(url, { json = false, tempo = 120000, progresso } = {}) {
  const r = await fetch(url, { headers: { "User-Agent": "MiraCoach", ...(json ? { Accept: "application/vnd.github+json" } : {}) }, signal: AbortSignal.timeout(tempo) });
  if (!r.ok) throw new Error(`${url} respondeu ${r.status}`);
  if (json) return r.json();
  const total = Number(r.headers.get("content-length")) || 0, partes = []; let feito = 0, ultimo = 0;
  for await (const p of r.body) {
    partes.push(p); feito += p.length;
    if (progresso && Date.now() - ultimo > 500) { ultimo = Date.now(); process.stdout.write(`\r  ${total ? String(Math.floor((feito / total) * 100)).padStart(3) + "%  " : ""}${mb(feito)}${total ? " de " + mb(total) : ""}   `); }
  }
  if (progresso) process.stdout.write("\r  100%" + " ".repeat(30) + "\n");
  return Buffer.concat(partes);
}

// Extrai um zip. tirarRaiz: tira a primeira pasta de dentro do zip (o zip do Electron não tem, o nosso não tem).
function extrair(zip, destino) {
  return new Promise((ok, erro) => {
    yauzl.fromBuffer(zip, { lazyEntries: true }, (e, z) => {
      if (e) return erro(e);
      z.on("error", erro); z.on("end", ok); z.readEntry();
      z.on("entry", (en) => {
        const alvo = path.join(destino, en.fileName);
        if (!alvo.startsWith(path.resolve(destino) + path.sep)) return erro(new Error("Zip com caminho inválido."));
        if (/\/$/.test(en.fileName)) { fs.mkdirSync(alvo, { recursive: true }); return z.readEntry(); }
        fs.mkdirSync(path.dirname(alvo), { recursive: true });
        z.openReadStream(en, (e2, s) => {
          if (e2) return erro(e2);
          const w = fs.createWriteStream(alvo, { mode: (en.externalFileAttributes >>> 16) & 0o777 || 0o644 });
          s.pipe(w); w.on("close", () => z.readEntry()); w.on("error", erro);
        });
      });
    });
  });
}
const versaoDoZip = (zip) => new Promise((ok) => {
  yauzl.fromBuffer(zip, { lazyEntries: true }, (e, z) => {
    if (e) return ok(null);
    z.on("entry", (en) => { if (en.fileName !== "versao.json") return z.readEntry(); z.openReadStream(en, (e2, s) => { if (e2) return ok(null); const p = []; s.on("data", (d) => p.push(d)); s.on("end", () => { try { ok(JSON.parse(Buffer.concat(p))); } catch { ok(null); } }); }); });
    z.on("end", () => ok(null)); z.readEntry();
  });
});

// ---------- onde instalar ----------
function pastaPadrao() { return path.join(process.env.LOCALAPPDATA || os.homedir(), "MiraCoach"); }
function escolherNoWindows(inicial) {
  const ps = `Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = 'Pasta onde instalar o MiraCoach (precisa de 25 GB livres)'; $d.SelectedPath = '${inicial.replace(/'/g, "''")}'; if ($d.ShowDialog() -eq 'OK') { $d.SelectedPath }`;
  const r = spawnSync("powershell", ["-NoProfile", "-STA", "-Command", ps], { encoding: "utf8" });
  return String(r.stdout || "").trim() || null;
}
async function escolherPasta() {
  let pasta = pastaPadrao();
  dizer("Onde instalar? O MiraCoach precisa de uns 25 GB livres (trainer, motor 3D e mapas).");
  dizer(`  ${pasta}`);
  const r = (await perguntar("Enter para instalar aqui, ou digite O para escolher outra pasta: ")).toLowerCase();
  if (r === "o") {
    const escolhida = WIN ? escolherNoWindows(path.dirname(pasta)) : await perguntar("Pasta: ");
    if (!escolhida) await falhar("Nenhuma pasta escolhida. Nada foi instalado.");
    // Uma pasta que já tem o MiraCoach (por exemplo um git clone antigo) é usada como está; senão cria a subpasta MiraCoach.
    pasta = fs.existsSync(path.join(escolhida, "plataforma")) || path.basename(escolhida).toLowerCase() === "miracoach" ? escolhida : path.join(escolhida, "MiraCoach");
  }
  fs.mkdirSync(pasta, { recursive: true });
  const { bavail, bsize } = fs.statfsSync(pasta), livre = bavail * bsize;
  if (livre < 20e9 && !fs.existsSync(path.join(pasta, "motor"))) await falhar(`Essa unidade tem só ${(livre / 1e9).toFixed(0)} GB livres. Libere espaço ou escolha outra pasta e abra o instalador de novo.`);
  return pasta;
}

// ---------- atualização ----------
async function ultimaVersao() {
  try {
    const r = await pegar(`${API}/repos/${REPO}/releases/latest`, { json: true, tempo: 8000 });
    const asset = (n) => r.assets?.find((a) => a.name === n);
    const v = String(r.tag_name || "").replace(/^v/, "");
    return v ? { versao: v, codigo: asset("miracoach-codigo.zip"), exe: asset("MiraCoach-Setup.exe") } : null;
  } catch { return null; }
}
async function baixarAsset(a) {
  const b = await pegar(a.browser_download_url, { progresso: true });
  const esperado = String(a.digest || "").replace(/^sha256:/, "");
  if (esperado && crypto.createHash("sha256").update(b).digest("hex") !== esperado) throw new Error(`${a.name} chegou corrompido.`);
  return b;
}
async function instalarCodigo(raiz, zip) {
  // Só o código da plataforma é trocado; trainer, motor, dados e Electron ficam.
  for (const f of ["plataforma"]) fs.rmSync(path.join(raiz, f), { recursive: true, force: true });
  await extrair(zip, raiz);
}
async function trocarExe(raiz, b) {
  const atual = path.join(raiz, NOME_EXE), velho = path.join(raiz, "MiraCoach.old.exe"), novoExe = path.join(raiz, "MiraCoach.new.exe");
  fs.writeFileSync(novoExe, b);
  fs.rmSync(velho, { force: true });
  if (fs.existsSync(atual)) fs.renameSync(atual, velho); // o Windows deixa renomear o exe que está rodando
  fs.renameSync(novoExe, atual);
  return atual;
}

// ---------- Electron ----------
function electronExe(raiz) { return path.join(raiz, "electron", WIN ? "electron.exe" : "electron"); }
async function garantirElectron(raiz, versao) {
  const pasta = path.join(raiz, "electron");
  if (lerJson(path.join(pasta, "miracoach.json"))?.versao === versao && fs.existsSync(electronExe(raiz))) return;
  const plat = WIN ? "win32" : process.platform, nome = `electron-v${versao}-${plat}-${process.arch}.zip`;
  dizer(`Baixando o Electron ${versao}.`);
  const somas = (await pegar(`${ELECTRON_URL}/v${versao}/SHASUMS256.txt`)).toString("utf8");
  const zip = await pegar(`${ELECTRON_URL}/v${versao}/${nome}`, { progresso: true });
  const linha = somas.split(/\r?\n/).find((l) => l.endsWith(" *" + nome) || l.endsWith("  " + nome));
  if (!linha || crypto.createHash("sha256").update(zip).digest("hex") !== linha.split(" ")[0]) throw new Error("O Electron chegou corrompido.");
  fs.rmSync(pasta, { recursive: true, force: true });
  await extrair(zip, pasta);
  fs.writeFileSync(path.join(pasta, "miracoach.json"), JSON.stringify({ versao }));
}

// ---------- atalhos ----------
function criarAtalhos(raiz) {
  if (!WIN) return;
  const alvo = path.join(raiz, NOME_EXE).replace(/'/g, "''"), dir = raiz.replace(/'/g, "''");
  const ps = `$s = New-Object -ComObject WScript.Shell; foreach ($p in @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('Programs')) ''))) { $l = $s.CreateShortcut((Join-Path $p 'MiraCoach.lnk')); $l.TargetPath = '${alvo}'; $l.WorkingDirectory = '${dir}'; $l.IconLocation = '${alvo},0'; $l.Description = 'Trainer de mira, tracker e coach'; $l.Save() }`;
  spawnSync("powershell", ["-NoProfile", "-Command", ps], { stdio: "ignore" });
}

// ---------- principal ----------
async function main() {
  process.title = "MiraCoach";
  dizer(`MiraCoach ${EXE_VERSAO}\n`);
  const aqui = path.dirname(process.execPath);
  const instalado = (p) => fs.existsSync(path.join(p, "plataforma")) && fs.existsSync(path.join(p, "versao.json"));
  const desenvolvimento = !!process.env.MIRACOACH_RAIZ;
  let raiz = process.env.MIRACOACH_RAIZ || (instalado(aqui) ? aqui : null), primeira = process.argv.includes("--primeira");
  if (!raiz) { primeira = true; raiz = await escolherPasta(); }
  else if (primeira) dizer("Terminando a instalação.");
  fs.rmSync(path.join(raiz, "MiraCoach.old.exe"), { force: true });
  const git = fs.existsSync(path.join(raiz, ".git")); // pasta de desenvolvimento: o código é o do git, não o da release

  // 1. Código da plataforma: o mais novo entre o instalado, o que vem dentro deste exe e o da última release.
  const local = lerJson(path.join(raiz, "versao.json"));
  dizer("Procurando atualizações.");
  const remoto = await ultimaVersao();
  if (!remoto) dizer("  Não deu para consultar o GitHub agora. Seguindo com a versão instalada.");
  let mudou = primeira, trocado = false;
  if (!git) {
    const embutido = fs.existsSync(EMBUTIDO) ? fs.readFileSync(EMBUTIDO) : null, vEmbutido = embutido ? (await versaoDoZip(embutido))?.versao : null;
    const vLocal = instalado(raiz) ? local?.versao || "0.0.0" : "0.0.0";
    if (remoto?.codigo && novo(remoto.versao, vLocal) && !(vEmbutido && !novo(remoto.versao, vEmbutido))) {
      dizer(`Baixando a versão ${remoto.versao}.`);
      try { await instalarCodigo(raiz, await baixarAsset(remoto.codigo)); mudou = trocado = true; }
      catch (e) { dizer(`  A atualização não baixou (${e.message}).`); }
    }
    if (!trocado && vEmbutido && novo(vEmbutido, vLocal)) { await instalarCodigo(raiz, embutido); mudou = true; }
    if (!instalado(raiz)) await falhar("Não consegui colocar os arquivos do MiraCoach na pasta. Confira a internet e abra de novo.");
  }
  // 2. O próprio exe: troca por um mais novo e reabre (não em desenvolvimento).
  if (!desenvolvimento && WIN && remoto?.exe && novo(remoto.versao, EXE_VERSAO)) {
    try {
      dizer("Atualizando o MiraCoach.exe.");
      const exe = await trocarExe(raiz, await baixarAsset(remoto.exe));
      spawn(exe, primeira ? ["--primeira"] : [], { cwd: raiz, detached: true, stdio: "inherit" }).unref(); return;
    } catch (e) { dizer(`  Não consegui trocar o MiraCoach.exe (${e.message}). Sigo com este.`); }
  }
  if (primeira && !desenvolvimento && path.resolve(process.execPath) !== path.resolve(raiz, NOME_EXE)) fs.copyFileSync(process.execPath, path.join(raiz, NOME_EXE));

  // 3. Electron e trainer.
  const versao = lerJson(path.join(raiz, "versao.json"));
  try { await garantirElectron(raiz, versao.electron); } catch (e) { await falhar(`Não consegui baixar o Electron: ${e.message}\nConfira a internet e abra o MiraCoach de novo.`); }
  const pronto = lerJson(path.join(raiz, "trainer", ".miracoach-pronto.json"));
  if (mudou || pronto?.versao !== versao.versao || process.argv.includes("--conferir")) {
    const args = [path.join(raiz, "preparar.mjs"), ...(process.argv.includes("--conferir") ? ["--conferir"] : [])];
    const r = spawnSync(electronExe(raiz), args, { cwd: raiz, stdio: "inherit", env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } });
    if (r.status !== 0) await falhar("A preparação parou. Leia a mensagem acima e abra o MiraCoach de novo: ele continua de onde parou.");
  }
  if (primeira) { criarAtalhos(raiz); dizer("\nInstalado. Os atalhos do MiraCoach estão na área de trabalho e no menu Iniciar."); }

  // 4. Abre o jogo.
  if (process.argv.includes("--nao-abrir")) return;
  dizer("Abrindo o MiraCoach.");
  const app = path.join(raiz, "trainer", "app"), env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  spawn(electronExe(raiz), [app], { cwd: app, detached: true, stdio: "ignore", env }).unref();
}

main().then(() => anotar("fim"), (e) => { anotar(`erro: ${e?.stack || e}`); falhar(`Algo deu errado: ${e.message}`); });
