// Baixa o motor 3D do openVaim 1.6.0 para a pasta motor/, direto da release oficial no GitHub.
// Usa a lista oficial (openVaim-manifest.json): cada arquivo é conferido por sha256, e um download interrompido continua de onde parou.
// Não instala o openVaim nem mexe no registro do Windows. Uso: node plataforma/baixar-motor.mjs
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url), raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), motor = require("./core/motor.cjs");
const VERSAO = motor.VERSAO, resources = path.join(motor.PASTA, "resources"), gb = (n) => (n / 1e9).toFixed(1).replace(".", ",") + " GB";

export async function baixarMotor({ fetchImpl = fetch } = {}) {
  // Um motor de outra instalação (o openVaim oficial) é usado como está; as colisões dos mapas ainda podem faltar no trainer.
  const pronto = motor.procurar(), deFora = pronto?.pronto && path.resolve(pronto.pasta) !== path.resolve(motor.PASTA);
  const app = path.join(raiz, "trainer", "app"), oficial = require(path.join(app, "game-files.js")); // o mesmo baixador que o openVaim usa
  const resposta = await fetchImpl(`https://github.com/unkwsr/open-aim/releases/download/v${VERSAO}/openVaim-manifest.json`);
  if (!resposta.ok) throw new Error(`O GitHub respondeu com erro ${resposta.status} ao pedir a lista de arquivos.`);
  const todos = require(path.join(app, "patch-update.js")).parseManifest(await resposta.json(), VERSAO).files;
  // native/ vai para motor/. As colisões prontas dos mapas (*.terrain.bin) não estão no repositório e vão para o clone, onde o motor procura.
  const grupos = [...(deFora ? [] : [[resources, (f) => f.path.startsWith("native/")]]), [app, (f) => /^site\/.+\.terrain\.bin$/.test(f.path)], [path.join(raiz, "trainer"), (f) => /^base\/.+\.terrain\.bin$/.test(f.path)]]
    .map(([destino, f]) => ({ destino, lista: todos.filter(f) })), falta = (g) => oficial.missingFiles(g.destino, g.lista.map((f) => [f.path, f.size]));
  for (const g of grupos) { g.faltam = falta(g); const nomes = new Set(g.faltam.map((f) => f.path)); g.pedir = g.lista.filter((f) => nomes.has(f.path)); }
  const soma = (k) => grupos.reduce((a, g) => a + g.pedir.reduce((b, f) => b + f[k], 0), 0), total = soma("length"), disco = soma("size");
  if (total) {
    fs.mkdirSync(resources, { recursive: true });
    const { bavail, bsize } = fs.statfsSync(resources), livre = bavail * bsize;
    if (livre < disco + 1e9) throw new Error(`Falta espaço em disco. O motor precisa de ${gb(disco + 1e9)} e há ${gb(livre)} livres.`);
    console.log(`Baixando o motor 3D e os mapas: ${gb(total)}, que ocupam ${gb(disco)} em disco. Se parar, rode de novo e continua daqui.`);
    const inicio = Date.now(); let antes = 0, ultimo = inicio;
    for (const g of grupos) {
      if (!g.faltam.length) continue;
      await oficial.download({ version: VERSAO, resources: g.destino, missing: g.faltam, fetchImpl, onProgress: ({ done }) => {
        const agora = Date.now(), feito = antes + done; if (agora - ultimo < 1000) return; ultimo = agora;
        const vel = feito / ((agora - inicio) / 1000); process.stdout.write(`\r  ${String(Math.floor((feito / total) * 100)).padStart(3)}%  ${gb(feito)} de ${gb(total)}  ${(vel / 1e6).toFixed(1).replace(".", ",")} MB/s  ${vel > 0 ? `faltam ${Math.ceil((total - feito) / vel / 60)} min ` : ""}   `);
      } });
      antes += g.pedir.reduce((a, f) => a + f.length, 0);
    }
    process.stdout.write("\r  100%" + " ".repeat(50) + "\n");
    if (grupos.some((g) => falta(g).length)) throw new Error("Alguns arquivos do motor não foram salvos. Rode de novo.");
  }
  if (deFora) { console.log(`Usando o motor 3D de ${pronto.pasta}.`); return true; }
  fs.mkdirSync(motor.PASTA, { recursive: true });
  fs.writeFileSync(path.join(motor.PASTA, "pronto.json"), JSON.stringify({ versao: VERSAO })); // só existe quando tudo chegou
  console.log("Motor 3D pronto."); return true;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) baixarMotor().catch((e) => { console.error("\n" + e.message); process.exit(1); });
