// ─────────────────────────────────────────────────────────────
// PELADA CERTA — MVP
// Organize a pelada em um link só: presença, times equilibrados
// e vaquinha da diária. Realtime via Firebase, com fallback local.
// ─────────────────────────────────────────────────────────────

const firebaseConfig = {
  apiKey:            "AIzaSyD87An_tilOqKznmHcWAOzGIpkTEkUCnhY",
  authDomain:        "ppfc-uniformes.firebaseapp.com",
  databaseURL:       "https://ppfc-uniformes-default-rtdb.firebaseio.com",
  projectId:         "ppfc-uniformes",
  storageBucket:     "ppfc-uniformes.firebasestorage.app",
  messagingSenderId: "570179377619",
  appId:             "1:570179377619:web:46dc461ced8db952b8f726",
};

// Cores dos times (até 4)
const TEAM_COLORS = [
  { name: "Coletes",  dot: "#f1f5f9" },
  { name: "Pretos",   dot: "#374151" },
  { name: "Azuis",    dot: "#3b82f6" },
  { name: "Vermelhos",dot: "#ef4444" },
];

let db = null;
let rachaId = null;
let isOwner = false;
let selectedLevel = 3;
let racha = { meta: {}, players: {}, times: null, numTimes: 2 };

// ─────────────────────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────────────────────
function init() {
  try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.database();
  } catch (e) {
    console.warn("Firebase indisponível, usando modo local:", e);
    db = null;
  }

  bindSetup();
  bindRacha();

  rachaId = location.hash.replace(/^#/, "") || null;
  if (rachaId) {
    isOwner = localStorage.getItem("pc_owner_" + rachaId) === "1";
    openRacha(rachaId);
  } else {
    show("screen-setup");
  }
}

// ─────────────────────────────────────────────────────────────
// SETUP — criar racha
// ─────────────────────────────────────────────────────────────
function bindSetup() {
  document.getElementById("setup-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const meta = {
      nome:     val("f-nome").trim() || "Pelada",
      data:     val("f-data").trim(),
      local:    val("f-local").trim(),
      porTime:  parseInt(val("f-portime"), 10) || 5,
      valor:    parseFloat(val("f-valor")) || 0,
      pix:      val("f-pix").trim(),
      criadoEm: nowTs(),
    };
    const id = genId();
    isOwner = true;
    localStorage.setItem("pc_owner_" + id, "1");

    if (db) {
      await db.ref("racha/" + id + "/meta").set(meta);
    } else {
      saveLocal(id, { meta, players: {}, times: null, numTimes: 2 });
    }
    location.hash = id;
    rachaId = id;
    openRacha(id);
  });
}

// ─────────────────────────────────────────────────────────────
// ABRIR RACHA + realtime
// ─────────────────────────────────────────────────────────────
function openRacha(id) {
  show("screen-racha");
  if (db) {
    db.ref("racha/" + id).on("value", (snap) => {
      const data = snap.val();
      if (!data) {
        toast("Pelada não encontrada. Crie uma nova.");
        location.hash = "";
        show("screen-setup");
        return;
      }
      racha = {
        meta:     data.meta || {},
        players:  data.players || {},
        times:    data.times || null,
        numTimes: data.numTimes || 2,
      };
      renderAll();
    });
  } else {
    racha = loadLocal(id) || { meta: {}, players: {}, times: null, numTimes: 2 };
    renderAll();
  }
}

// ─────────────────────────────────────────────────────────────
// EVENTOS DA TELA DO RACHA
// ─────────────────────────────────────────────────────────────
function bindRacha() {
  // Tabs
  document.querySelectorAll(".tab").forEach((t) => {
    t.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
      t.classList.add("active");
      document.getElementById(t.dataset.tab).classList.remove("hidden");
    });
  });

  // Estrelas de nível
  const stars = document.querySelectorAll("#level-pick .star");
  stars.forEach((s) => {
    s.addEventListener("click", () => {
      selectedLevel = parseInt(s.dataset.n, 10);
      stars.forEach((x) => x.classList.toggle("on", parseInt(x.dataset.n, 10) <= selectedLevel));
    });
  });
  setStars(selectedLevel);

  // Confirmar presença
  document.getElementById("join-form").addEventListener("submit", handleJoin);

  // Sortear
  document.getElementById("btn-sortear").addEventListener("click", handleSortear);
  document.getElementById("num-times").addEventListener("change", (e) => {
    racha.numTimes = parseInt(e.target.value, 10);
  });

  // Compartilhar
  document.getElementById("btn-share").addEventListener("click", copyLink);
  document.getElementById("btn-copy-pix").addEventListener("click", () => {
    copy(racha.meta.pix || "");
    toast("Pix copiado!");
  });

  // Nova pelada
  document.getElementById("btn-new").addEventListener("click", () => {
    if (db) db.ref("racha/" + rachaId).off();
    location.hash = "";
    rachaId = null;
    isOwner = false;
    show("screen-setup");
    document.getElementById("setup-form").reset();
  });
}

function handleJoin(e) {
  e.preventDefault();
  const nome = val("j-nome").trim();
  if (!nome) return;
  const player = { nome, nivel: selectedLevel, pago: false, ts: nowTs() };

  if (db) {
    const ref = db.ref("racha/" + rachaId + "/players").push();
    ref.set(player);
    localStorage.setItem("pc_me_" + rachaId, ref.key);
  } else {
    const key = "p" + Object.keys(racha.players).length + "_" + nowTs();
    racha.players[key] = player;
    localStorage.setItem("pc_me_" + rachaId, key);
    persistLocal();
    renderAll();
  }
  document.getElementById("j-nome").value = "";
  toast("Presença confirmada! 🎉");
}

function removePlayer(key) {
  const meKey = localStorage.getItem("pc_me_" + rachaId);
  if (!isOwner && key !== meKey) {
    toast("Só o organizador pode remover outros jogadores.");
    return;
  }
  if (db) {
    db.ref("racha/" + rachaId + "/players/" + key).remove();
  } else {
    delete racha.players[key];
    persistLocal();
    renderAll();
  }
}

function togglePaid(key) {
  if (!isOwner) { toast("Só o organizador marca os pagamentos."); return; }
  const p = racha.players[key];
  if (!p) return;
  const novo = !p.pago;
  if (db) {
    db.ref("racha/" + rachaId + "/players/" + key + "/pago").set(novo);
  } else {
    racha.players[key].pago = novo;
    persistLocal();
    renderAll();
  }
}

// ─────────────────────────────────────────────────────────────
// SORTEIO EQUILIBRADO (snake draft por nível)
// ─────────────────────────────────────────────────────────────
function handleSortear() {
  const ativos = playersArray();
  if (ativos.length < 2) { toast("Confirme pelo menos 2 jogadores."); return; }

  const numTimes = parseInt(document.getElementById("num-times").value, 10) || 2;
  const ordenados = [...ativos].sort((a, b) => b.nivel - a.nivel);
  const times = Array.from({ length: numTimes }, () => []);

  let idx = 0, dir = 1;
  for (const p of ordenados) {
    times[idx].push({ nome: p.nome, nivel: p.nivel });
    idx += dir;
    if (idx >= numTimes) { idx = numTimes - 1; dir = -1; }
    else if (idx < 0)    { idx = 0; dir = 1; }
  }

  racha.times = times;
  racha.numTimes = numTimes;
  if (db) {
    db.ref("racha/" + rachaId).update({ times, numTimes });
  } else {
    persistLocal();
    renderAll();
  }
  toast("Times sorteados! 🔀");
}

// ─────────────────────────────────────────────────────────────
// RENDER
// ─────────────────────────────────────────────────────────────
function renderAll() {
  renderHead();
  renderPresenca();
  renderTimes();
  renderCaixa();
}

function renderHead() {
  const m = racha.meta || {};
  document.getElementById("r-nome").textContent = m.nome || "Pelada";
  document.getElementById("r-data").textContent = m.data || "";
  document.getElementById("r-local").textContent = m.local || "";
  const sel = document.getElementById("num-times");
  if (racha.numTimes) sel.value = racha.numTimes;
}

function renderPresenca() {
  const arr = playersArray();
  document.getElementById("count-in").textContent = arr.length;
  const list = document.getElementById("player-list");
  const meKey = localStorage.getItem("pc_me_" + rachaId);

  if (!arr.length) {
    list.innerHTML = '<li class="empty-state">Ninguém confirmou ainda. Seja o primeiro! ⚽</li>';
    return;
  }
  list.innerHTML = arr.map((p) => {
    const canRemove = isOwner || p.key === meKey;
    return `
      <li class="player-item">
        <span class="p-name">${esc(p.nome)}${p.key === meKey ? " (você)" : ""}</span>
        <span class="p-stars">${"★".repeat(p.nivel)}</span>
        ${canRemove ? `<button class="p-remove" data-key="${p.key}" title="Remover">✕</button>` : ""}
      </li>`;
  }).join("");

  list.querySelectorAll(".p-remove").forEach((b) =>
    b.addEventListener("click", () => removePlayer(b.dataset.key)));
}

function renderTimes() {
  const wrap = document.getElementById("teams-wrap");
  if (!racha.times || !racha.times.length) {
    wrap.className = "teams-wrap";
    wrap.innerHTML = '<p class="empty-state">Ninguém sorteado ainda. Confirme a galera e clique em <strong>Sortear</strong>.</p>';
    return;
  }
  wrap.className = "teams-wrap" + (racha.times.length === 3 ? " cols-3" : "");
  wrap.innerHTML = racha.times.map((time, i) => {
    const c = TEAM_COLORS[i] || TEAM_COLORS[0];
    const forca = time.reduce((s, p) => s + (p.nivel || 0), 0);
    const media = time.length ? (forca / time.length).toFixed(1) : "0";
    return `
      <div class="team-card">
        <h3><span class="team-dot" style="background:${c.dot}"></span>${c.name}</h3>
        <div class="team-strength">${time.length} jogadores · força média ${media}★</div>
        <ul>
          ${time.map((p) => `<li>${esc(p.nome)} <span>${"★".repeat(p.nivel)}</span></li>`).join("")}
        </ul>
      </div>`;
  }).join("");
}

function renderCaixa() {
  const m = racha.meta || {};
  const arr = playersArray();
  const total = m.valor || 0;
  const n = arr.length;
  const porCabeca = n > 0 ? total / n : 0;
  const pagos = arr.filter((p) => p.pago).length;
  const arrecadado = pagos * porCabeca;
  const falta = Math.max(0, total - arrecadado);

  document.getElementById("c-total").textContent = brl(total);
  document.getElementById("c-head").textContent = brl(porCabeca);
  document.getElementById("c-got").textContent = brl(arrecadado);
  document.getElementById("c-miss").textContent = brl(falta);
  document.getElementById("caixa-bar").style.width =
    (total > 0 ? Math.min(100, (arrecadado / total) * 100) : 0) + "%";

  const pixBox = document.getElementById("pix-box");
  if (m.pix) {
    pixBox.classList.remove("hidden");
    document.getElementById("pix-key").textContent = m.pix;
  } else {
    pixBox.classList.add("hidden");
  }

  const list = document.getElementById("pay-list");
  if (!arr.length) {
    list.innerHTML = '<li class="empty-state">Sem jogadores pra dividir ainda.</li>';
    return;
  }
  list.innerHTML = arr.map((p) => `
    <li class="pay-item ${p.pago ? "paid" : ""}" data-key="${p.key}">
      <span class="pay-check">${p.pago ? "✓" : ""}</span>
      <span class="p-name">${esc(p.nome)}</span>
      <span class="pay-amount">${brl(porCabeca)}</span>
    </li>`).join("");

  list.querySelectorAll(".pay-item").forEach((el) =>
    el.addEventListener("click", () => togglePaid(el.dataset.key)));
}

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────
function playersArray() {
  return Object.entries(racha.players || {})
    .map(([key, p]) => ({ key, ...p }))
    .sort((a, b) => (a.ts || 0) - (b.ts || 0));
}

function copyLink() {
  const url = location.origin + location.pathname + "#" + rachaId;
  copy(url);
  toast("Link copiado! Cola no grupo do zap 📲");
}

function copy(text) {
  if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  else fallbackCopy(text);
}
function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text; document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); } catch (e) {}
  document.body.removeChild(ta);
}

let toastTimer;
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
}

function setStars(n) {
  document.querySelectorAll("#level-pick .star").forEach((x) =>
    x.classList.toggle("on", parseInt(x.dataset.n, 10) <= n));
}

function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.add("hidden"));
  document.getElementById(id).classList.remove("hidden");
}

function saveLocal(id, data) { localStorage.setItem("pc_racha_" + id, JSON.stringify(data)); }
function loadLocal(id) { try { return JSON.parse(localStorage.getItem("pc_racha_" + id)); } catch (e) { return null; } }
function persistLocal() { saveLocal(rachaId, racha); }

function val(id) { return document.getElementById(id).value; }
function genId() { return Math.abs(hashStr(String(nowTs()) + Math.floor(performance.now() * 1000))).toString(36).slice(0, 8); }
function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) { h = (h << 5) - h + s.charCodeAt(i); h |= 0; } return h; }
function nowTs() { return new Date().getTime(); }
function brl(v) { return "R$ " + (Math.round(v * 100) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

init();
