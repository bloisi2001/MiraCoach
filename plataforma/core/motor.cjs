// Acha o motor nativo da instalação oficial do openVaim. As rodadas 3D da versão 1.6 rodam nele.
"use strict";
const fs = require("node:fs"), path = require("node:path"), { execFileSync } = require("node:child_process");
const VERSAO = "1.6.0";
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
  const pacotes = path.join(resources, "native", "assets-local");
  let pronto = false; try { pronto = fs.readdirSync(pacotes).length > 0; } catch {}
  return { pasta, exe, native: path.join(resources, "native"), resources, pronto, versao: versaoDe(resources) };
}
function procurar(escolhida, { plataforma = process.platform, env = process.env } = {}) {
  if (plataforma !== "win32" && !escolhida) return null;
  const lista = [escolhida, ...(plataforma === "win32" ? [env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, "Programs", "openVaim"), env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, "Programs", "aim-trainer"), env.ProgramFiles && path.join(env.ProgramFiles, "openVaim")] : [])].filter(Boolean);
  for (const p of lista) { const r = examinar(p); if (r) return r; }
  if (plataforma === "win32") for (const p of doRegistro()) { const r = examinar(p); if (r) return r; }
  return null;
}
function estado(m) {
  if (!m) return { modo: "web", texto: "Motor 3D novo não encontrado. Instale o openVaim oficial e abra uma vez para baixar os mapas.", versaoEsperada: VERSAO };
  if (!m.pronto) return { modo: "web", pasta: m.pasta, texto: "O openVaim está instalado, mas os mapas ainda não foram baixados. Abra o openVaim uma vez e espere terminar.", versaoEsperada: VERSAO };
  const outra = m.versao && m.versao !== VERSAO;
  return { modo: "nativo", pasta: m.pasta, versao: m.versao, aviso: !!outra, versaoEsperada: VERSAO, texto: outra ? `Usando o motor ${m.versao}; esta plataforma foi montada para o ${VERSAO}. Se uma rodada não abrir, é por isso.` : `Motor 3D ${m.versao || VERSAO} pronto.` };
}
module.exports = { procurar, examinar, estado, VERSAO };
