// Arquivos em dados/: config.json (chaves cifradas pelo Windows), rodadas.jsonl, partidas.json, plano.json, coach.json.
"use strict";
const fs = require("node:fs"), path = require("node:path");
function criar(pasta, cifra) {
  fs.mkdirSync(pasta, { recursive: true });
  const de = (n) => path.join(pasta, n);
  const ler = (n, padrao) => { try { return JSON.parse(fs.readFileSync(de(n), "utf8")); } catch { return padrao; } };
  const gravar = (n, v) => { const tmp = de(n + ".tmp"); fs.writeFileSync(tmp, JSON.stringify(v)); fs.renameSync(tmp, de(n)); };
  let rodadas = null; const memoria = {};
  return {
    pasta, ler, gravar,
    rodadas() {
      if (rodadas) return rodadas;
      rodadas = [];
      try { for (const l of fs.readFileSync(de("rodadas.jsonl"), "utf8").split("\n")) if (l.trim()) try { rodadas.push(JSON.parse(l)); } catch {} } catch {}
      return rodadas;
    },
    novaRodada(r) { this.rodadas(); fs.appendFileSync(de("rodadas.jsonl"), JSON.stringify(r) + "\n"); rodadas.push(r); },
    segredo(nome) { if (memoria[nome]) return memoria[nome]; const c = ler("config.json", {}).segredos?.[nome]; if (!c) return ""; try { return cifra.abrir(c); } catch { return ""; } },
    guardarSegredo(nome, valor) {
      const c = ler("config.json", {}); c.segredos ||= {}; delete c.segredos[nome]; delete memoria[nome];
      if (valor) { if (cifra.disponivel()) c.segredos[nome] = cifra.fechar(valor); else memoria[nome] = valor; } // sem cifra: vale só até fechar o app
      gravar("config.json", c);
    },
    apagarTudo() { for (const n of ["rodadas.jsonl", "partidas.json", "plano.json", "coach.json", "config.json"]) try { fs.unlinkSync(de(n)); } catch {} rodadas = []; for (const k of Object.keys(memoria)) delete memoria[k]; },
  };
}
module.exports = { criar };
