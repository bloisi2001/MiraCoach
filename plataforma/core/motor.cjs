// Acha o motor nativo: primeiro o que o MiraCoach.exe baixou em motor/, depois uma instalação oficial do openVaim.
"use strict";
const fs = require("node:fs"), path = require("node:path"), { execFileSync } = require("node:child_process");
const VERSAO = "1.6.0", PASTA = path.join(__dirname, "..", "..", "motor"), CLONE = path.join(__dirname, "..", "..", "trainer"), ARQUIVOS = 4000;
// Conta até o limite: uma instalação com download pela metade tem a pasta, mas não os arquivos.
function contar(dir, ate) { let n = 0; const fila = [dir]; while (fila.length && n < ate) { let l = []; try { l = fs.readdirSync(fila.pop(), { withFileTypes: true }); } catch {} for (const e of l) e.isDirectory() ? fila.push(path.join(e.parentPath || e.path, e.name)) : n++; } return n; }
function doRegistro() {
  const pastas = [];
  for (const raiz of ["HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall", "HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall"]) {
    try {
      const t = execFileSync("reg", ["query", raiz, "/s", "/f", "openVaim", "/d"], { encoding: "utf8", windowsHide: true, timeout: 5000, stdio: ["ignore", "pipe", "ignore"] });
      for (const m of t.matchAll(/(?:InstallLocation|DisplayIcon|UninstallString)\s+REG_(?:EXPAND_)?SZ\s+"?([^"\r\n]+)/g)) {
        const v = m[1].replace(/,\d+$/, "").trim(); pastas.push(/\.exe/i.test(v) ? path.win32.dirname(v.replace(/(\.exe).*$/i, "$1")) : v);
      }
    } catch {}
  }
  return pastas;
}
function versaoDe(resources) {
  try { const a = fs.readFileSync(path.join(resources, "app.asar", "package.json"), "utf8"); return JSON.parse(a).version || null; } catch { return null; } // o Electron lê dentro do asar
}
function examinar(pasta) {
  const resources = path.join(pasta, "resources"), exe = path.join(resources, "native", "aimval-engine.exe");
  if (!fs.existsSync(exe)) return null;
  let nosso = null; try { nosso = JSON.parse(fs.readFileSync(path.join(pasta, "pronto.json"), "utf8")); } catch {}
  const baixado = path.resolve(pasta) === path.resolve(PASTA), pronto = baixado ? nosso?.versao === VERSAO : contar(path.join(resources, "native", "assets-local"), ARQUIVOS) >= ARQUIVOS;
  // O motor também lê site/ e base/. Os do clone são os mesmos arquivos da release.
  return { pasta, exe, native: path.join(resources, "native"), resources: baixado ? CLONE : resources, pronto, versao: baixado ? nosso?.versao || null : versaoDe(resources) };
}
function procurar(escolhida, { plataforma = process.platform, env = process.env } = {}) {
  const lista = [escolhida, PASTA, ...(plataforma === "win32" ? [env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, "Programs", "openVaim"), env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, "Programs", "aim-trainer"), env.ProgramFiles && path.join(env.ProgramFiles, "openVaim")] : [])].filter(Boolean);
  let parcial = null;
  const tentar = (l) => { for (const p of l) { const r = examinar(p); if (r?.pronto) return r; parcial ||= r; } return null; };
  return tentar(lista) || (plataforma === "win32" ? tentar(doRegistro()) : null) || parcial;
}
function estado(m) {
  if (!m) return { modo: "web", texto: "Falta baixar o motor 3D novo. Feche o MiraCoach e abra de novo pelo atalho: ele baixa o que falta.", versaoEsperada: VERSAO };
  if (!m.pronto) return { modo: "web", pasta: m.pasta, texto: "O download do motor 3D ficou pela metade. Feche o MiraCoach e abra de novo pelo atalho: ele continua de onde parou.", versaoEsperada: VERSAO };
  const outra = m.versao && m.versao !== VERSAO;
  return { modo: "nativo", pasta: m.pasta, versao: m.versao, aviso: !!outra, versaoEsperada: VERSAO, texto: outra ? `Usando o motor ${m.versao}; esta plataforma foi montada para o ${VERSAO}. Se uma rodada não abrir, é por isso.` : `Motor 3D ${m.versao || VERSAO} pronto.` };
}
module.exports = { procurar, examinar, estado, VERSAO, PASTA };
