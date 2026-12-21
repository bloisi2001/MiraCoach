// Gera dist/miracoach-codigo.zip (o código que o MiraCoach.exe instala e atualiza) e dist/MiraCoach-Setup.exe.
// Uso: npm ci && npm run build   (o .exe sai para Windows mesmo rodando no Linux)
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import esbuild from "esbuild"; import yazl from "yazl";
const aqui = path.dirname(fileURLToPath(import.meta.url)), raiz = path.join(aqui, ".."), dist = path.join(aqui, "dist");
const { versao } = JSON.parse(fs.readFileSync(path.join(raiz, "versao.json"), "utf8"));
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist);

// 1. O código da plataforma. Datas fixas para o zip sair igual a cada build.
const arquivos = ["versao.json", "aplicar.mjs", "preparar.mjs", "README.md"];
const andar = (d) => fs.readdirSync(path.join(raiz, d), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === "testes" ? [] : andar(path.join(d, e.name))) : [path.join(d, e.name)]);
arquivos.push(...andar("plataforma"));
const zip = new yazl.ZipFile(), data = new Date("2026-01-01T00:00:00Z");
for (const f of arquivos.sort()) zip.addFile(path.join(raiz, f), f.split(path.sep).join("/"), { mtime: data, mode: 0o644 });
zip.end();
await new Promise((ok, erro) => zip.outputStream.pipe(fs.createWriteStream(path.join(dist, "miracoach-codigo.zip"))).on("close", ok).on("error", erro));
fs.copyFileSync(path.join(dist, "miracoach-codigo.zip"), path.join(dist, "codigo.zip"));

// 2. O executável. Sem bytecode: o bytecode gerado no Linux é recusado pelo Node do Windows.
// o launcher num arquivo só, com o código embutido para a primeira instalação.
await esbuild.build({ entryPoints: [path.join(aqui, "launcher.cjs")], bundle: true, platform: "node", target: "node22", format: "cjs", outfile: path.join(dist, "launcher.cjs"), logLevel: "warning" });
fs.writeFileSync(path.join(dist, "package.json"), JSON.stringify({ name: "miracoach", version: versao, bin: "launcher.cjs", pkg: { assets: ["codigo.zip"] } }));
const pkg = path.join(aqui, "node_modules", ".bin", process.platform === "win32" ? "pkg.cmd" : "pkg");
execFileSync(pkg, [dist, "--targets", "node22-win-x64", "--output", path.join(dist, "MiraCoach-Setup.exe"), "--compress", "GZip", "--no-bytecode", "--public-packages", "*", "--public"], { stdio: "inherit", shell: process.platform === "win32" });
for (const f of ["launcher.cjs", "package.json", "codigo.zip"]) fs.rmSync(path.join(dist, f));
console.log(`MiraCoach ${versao}: dist/MiraCoach-Setup.exe e dist/miracoach-codigo.zip`);
