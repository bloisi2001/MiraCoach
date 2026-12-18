"use strict";
// Endereços das imagens que o trainer já serve. Nenhuma imagem do jogo fica no repositório do MiraCoach.
const MAPA_ARQ = { Ascent: "ascent", Split: "bonsai", Haven: "triad", Bind: "duality", Icebox: "port", Fracture: "canyon", Pearl: "pitt", Lotus: "jam", Sunset: "juliett", Abyss: "infinity", Corrode: "rook", Summit: "plummet" };
const ELOS = { iron: "Ferro", bronze: "Bronze", silver: "Prata", gold: "Ouro", platinum: "Platina", diamond: "Diamante", ascendant: "Ascendente", immortal: "Imortal", radiant: "Radiante" };
const ARMAS = new Set(["ares", "bandit", "bucky", "bulldog", "classic", "frenzy", "ghost", "guardian", "headhunter", "judge", "marshal", "odin", "operator", "outlaw", "phantom", "sheriff", "shorty", "spectre", "stinger", "tour-de-force", "vandal", "warden"]);
const img = {
  mapa: (n) => (MAPA_ARQ[n] ? `/aim-maps/${MAPA_ARQ[n]}.cover.webp` : "/local/loading/maps/range.cover.webp"),
  treino(nome) {
    const m = Object.keys(MAPA_ARQ).find((k) => String(nome).toLowerCase().startsWith(k.toLowerCase())); if (m) return this.mapa(m);
    if (/reflex/i.test(nome)) return "/aim-maps/fastreflex.cover.webp"; if (/boxyard/i.test(nome)) return "/aim-maps/boxyard.cover.webp"; if (/aim rush/i.test(nome)) return "/aim-maps/aimrush1.cover.webp";
    return "/local/loading/maps/range.cover.webp";
  },
  slug: (a) => String(a || "").toLowerCase().replace(/[^a-z]/g, ""),
  agente(a) { const s = this.slug(a); return `/local/loading/agents/${s === "kayo" ? "kay-o" : s}.webp`; },
  rosto(a) { return `/studio/icons/agents/${this.slug(a)}.png`; },
  elo(r) { const k = String(r || "").toLowerCase().split(" ")[0]; if (!ELOS[k]) return null;
    const div = Number(String(r).split(" ")[1]) || 0, id = k === "radiant" ? 27 : 3 + Object.keys(ELOS).indexOf(k) * 3 + Math.max(0, div - 1); // numeração da própria Riot: Ferro 1 é 3, Radiante é 27
    return { src: `/coach/elo/${id}.png`, reserva: `/studio/icons/ranks/${k}.png`, div, nome: `${ELOS[k]} ${div || ""}`.trim() }; },
  // Ícone da divisão certa. Se não der para baixar, usa o do trainer (um por elo) com o número por cima.
  eloHtml: (e, classe = "") => `<span class="eloi ${classe}" title="${e.nome}"><img src="${e.src}" data-reserva="${e.reserva}" alt="${e.nome}">${e.div ? `<b>${e.div}</b>` : ""}</span>`,
  arma(n) { const k = String(n || "").toLowerCase().trim().replace(/\s+/g, "-"); return ARMAS.has(k) ? `/local/equipment-icons/${k}.png` : null; },
};
// Agente novo que o trainer ainda não tem: some com a imagem em vez de mostrar o ícone quebrado.
addEventListener("error", (e) => {
  const i = e.target; if (!(i instanceof HTMLImageElement)) return;
  if (i.dataset.reserva) { i.src = i.dataset.reserva; delete i.dataset.reserva; i.parentElement.classList.add("numerado"); } else i.style.visibility = "hidden";
}, true);
