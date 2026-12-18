// Entra na página do trainer: aba Coach, registro das rodadas e aviso com a dica.
(() => {
  if (window.__miraCoach) return; window.__miraCoach = true;
  const api = (rota, corpo) => fetch("/coach/api/" + rota, { method: "POST", headers: { "Content-Type": "application/json", "X-MiraCoach": "1" }, body: JSON.stringify(corpo) }).then((r) => r.json());
  // Sem o motor 3D novo instalado, as rodadas usam o motor web que vem no trainer.
  const nativo = window.__aimDesktop?.native;
  nativo?.state().then((s) => { if (!s?.available) localStorage.setItem("aim-3d-engine-v1", "web"); }).catch(() => {});

  let caixa = null, some = 0;
  function aviso(texto) {
    if (!caixa) {
      caixa = document.createElement("div"); caixa.setAttribute("role", "status");
      Object.assign(caixa.style, { position: "fixed", left: "24px", bottom: "24px", zIndex: 2147482000, maxWidth: "380px", padding: "14px 16px", background: "#10131af5", color: "#f4f5f7", borderLeft: "4px solid #ff4655", font: "400 16px/1.45 Bahnschrift, 'Segoe UI', sans-serif", transition: "opacity .25s", opacity: 0, pointerEvents: "none" });
      document.body.appendChild(caixa);
    }
    const t = document.createElement("div"); t.textContent = "Coach"; Object.assign(t.style, { color: "#ff6b77", fontWeight: 700, fontSize: "19px", textTransform: "uppercase", fontStretch: "75%", marginBottom: "4px" });
    caixa.replaceChildren(t, document.createTextNode(texto)); caixa.style.opacity = 1; clearTimeout(some); some = setTimeout(() => { caixa.style.opacity = 0; }, 9000);
  }
  window.__coachRound = (resultado, desfecho, vidas, preaim) => {
    try {
      const b = globalThis.__aimSceneBrief?.() || {};
      api("rodada", { codigo: b.shareCode, nome: b.name, tipo: b.type, mapa: b.mapId, resultado, fim: desfecho?.endReason, vidas: vidas?.lives, preaim }).then((r) => { if (r.dica) aviso((r.recorde ? "Novo recorde neste treino. " : "") + r.dica); }).catch(() => {});
    } catch (e) { console.warn("MiraCoach:", e); }
  };
  function aba() {
    const abas = document.querySelector(".hall-topnav .hall-tabs"); if (!abas || abas.querySelector(".mc-aba")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "hall-tab mc-aba"; b.textContent = "Coach"; b.title = "Voltar para o seu plano, estatísticas e coach";
    b.addEventListener("click", (e) => { e.stopPropagation(); location.assign("/coach/"); }, true); (abas.querySelector(".hall-tab") || abas.lastChild)?.after(b); // depois da primeira: o trainer abre os treinos pela primeira aba
  }
  aba(); setInterval(aba, 800);
})();
