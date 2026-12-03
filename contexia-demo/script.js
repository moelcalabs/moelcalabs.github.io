/* ContexIA · prototipo demostrativo de MOELCA LABS.
 * Todo es estático y ficticio: no hay servidor, base de datos ni IA real.
 * Las notas se generan con una semilla fija, así cada visita ve lo mismo y
 * todas las cifras (perfil, notas, asistente) salen de los mismos datos. */
"use strict";

/* ---------- Datos ficticios ---------- */
const STUDENTS = 30;
const PASS = 4.0;

const OUTCOMES = [
  { code: "RA1", name: "Planifica el proyecto: alcance, tareas y plazos" },
  { code: "RA2", name: "Implementa e integra una solución verificable" },
  { code: "RA3", name: "Diseña y ejecuta pruebas de la solución" },
  { code: "RA4", name: "Comunica y defiende decisiones técnicas" }
];

const EVALUATIONS = [
  { id: "e1", title: "Plan de proyecto", kind: "Proyecto", date: "05-09", weight: 15, outcome: "RA1", mean: 5.5 },
  { id: "e2", title: "Avance 1: prototipo", kind: "Proyecto", date: "03-10", weight: 20, outcome: "RA2", mean: 4.8 },
  { id: "e3", title: "Avance 2: integración", kind: "Proyecto", date: "07-11", weight: 25, outcome: "RA2", mean: 3.9 },
  { id: "e4", title: "Control de pruebas", kind: "Control", date: "14-11", weight: 20, outcome: "RA3", mean: 4.7 },
  { id: "e5", title: "Presentación de avance", kind: "Presentación", date: "21-11", weight: 20, outcome: "RA4", mean: 5.1 }
];

const SOURCES = [
  { title: "Guía de gestión de proyectos de software", kind: "Libro (ficticio)", version: "v3", rights: "ok", rightsText: "Autorizado", fragments: 142, use: true },
  { title: "Apuntes de pruebas de integración", kind: "Apunte docente", version: "v2", rights: "ok", rightsText: "Autorizado", fragments: 38, use: true },
  { title: "Programa del taller (ficticio)", kind: "Programa del ramo", version: "v1", rights: "ok", rightsText: "Uso institucional", fragments: 12, use: true },
  { title: "Artículo: métricas de calidad en equipos ágiles", kind: "Artículo", version: "v1", rights: "open", rightsText: "Licencia abierta", fragments: 21, use: false },
  { title: "Presentación de otro curso", kind: "Presentación", version: "v1", rights: "pending", rightsText: "Derechos sin declarar", fragments: 0, use: false }
];

const SURVEY = {
  responses: 24,
  invited: STUDENTS,
  ratings: [
    { text: "¿Qué tan seguro te sientes planificando tareas y plazos?", outcome: "RA1", avg: 3.9 },
    { text: "¿Qué tan seguro te sientes integrando y probando tu solución?", outcome: "RA2", avg: 2.6 },
    { text: "¿Qué tan preparado te sientes para presentar tus decisiones?", outcome: "RA4", avg: 3.3 }
  ],
  choice: {
    text: "¿Qué tipo de apoyo te serviría más ahora?",
    options: [["Ejemplos resueltos", 9], ["Revisión guiada de avances", 8], ["Ensayos de presentación", 4], ["Material de lectura", 3]]
  }
};

/* ---------- Generador con semilla (mulberry32) ---------- */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = seeded(20261202);
function normal(mean, sd) {
  const u = Math.max(rand(), 1e-9);
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}
const clampGrade = (v) => Math.min(7, Math.max(1, Math.round(v * 10) / 10));

// Cada estudiante tiene un nivel propio; cada evaluación, su dificultad.
const ability = Array.from({ length: STUDENTS }, () => normal(0, 0.6));
EVALUATIONS.forEach((e) => {
  e.grades = ability.map((a) => clampGrade(e.mean + a + normal(0, 0.55)));
});

/* ---------- Cálculos agregados ---------- */
const avg = (list) => list.reduce((s, v) => s + v, 0) / list.length;
const pctBelow = (list) => (list.filter((g) => g < PASS).length / list.length) * 100;
const fmt = (n, d = 1) => n.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });

function outcomeStats() {
  return OUTCOMES.map((o) => {
    const evals = EVALUATIONS.filter((e) => e.outcome === o.code);
    const all = evals.flatMap((e) => e.grades);
    const first = avg(evals[0].grades);
    const last = avg(evals[evals.length - 1].grades);
    const delta = evals.length > 1 ? last - first : 0;
    const survey = SURVEY.ratings.find((r) => r.outcome === o.code);
    return {
      ...o,
      mean: avg(all),
      below: pctBelow(all),
      trend: delta <= -0.4 ? "down" : delta >= 0.4 ? "up" : "flat",
      perception: survey ? survey.avg : null
    };
  });
}
const STATS = outcomeStats();
const WEAKEST = [...STATS].sort((a, b) => a.mean - b.mean)[0];
const TREND_TEXT = { down: "en descenso", flat: "estable", up: "en alza" };

/* ---------- Utilidades ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, attrs = {}, html = "") => {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  node.innerHTML = html;
  return node;
};
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms));

/* ---------- Tema claro / oscuro ---------- */
function currentTheme() {
  const set = document.documentElement.dataset.theme;
  if (set) return set;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
function syncThemeButton() {
  const btn = $("#theme-toggle");
  btn.setAttribute("aria-label", currentTheme() === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
}
$("#theme-toggle").addEventListener("click", () => {
  const next = currentTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("contexia-demo-theme", next); } catch (e) { /* sin almacenamiento: solo esta visita */ }
  syncThemeButton();
});
syncThemeButton();

/* ---------- Navegación por pantallas ---------- */
const VIEWS = ["inicio", "asistente", "fuentes", "perfil", "notas", "encuestas", "capturas"];
function showView(name, { focus = true } = {}) {
  const view = VIEWS.includes(name) ? name : "inicio";
  document.querySelectorAll(".view").forEach((v) => { v.hidden = v.dataset.view !== view; });
  document.querySelectorAll("[data-nav]").forEach((a) => {
    if (a.dataset.nav === view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  const title = $(`.view[data-view="${view}"] h1`);
  document.title = `${title ? title.textContent : "ContexIA"} · ContexIA · Prototipo`;
  if (focus) { $("#main").focus({ preventScroll: true }); window.scrollTo(0, 0); }
}
window.addEventListener("hashchange", () => showView(location.hash.slice(1)));

/* ---------- Inicio ---------- */
function renderHome() {
  $("#home-alert-title").textContent = `${WEAKEST.code} · ${WEAKEST.name}`;
  $("#home-alert-detail").textContent = `Promedio ${fmt(WEAKEST.mean)} · ${fmt(WEAKEST.below, 0)} % bajo 4,0 · ${TREND_TEXT[WEAKEST.trend]}.`;
}

/* ---------- Fuentes ---------- */
function renderSources() {
  const list = $("#source-list");
  list.innerHTML = "";
  SOURCES.forEach((s, i) => {
    const badge = s.rights === "pending" ? "badge-warn" : "badge-ok";
    const state = s.processing ? "Procesando…" : s.fragments ? `Indexado · ${s.fragments} fragmentos` : "Sin indexar";
    const li = el("li", { class: "source" }, `
      <div>
        <h3>${s.title}</h3>
        <p class="source-meta"><span>${s.kind}</span><span class="mono">${s.version}</span><span class="badge ${badge}">${s.rightsText}</span><span>${state}</span></p>
      </div>
      <label class="switch"><input type="checkbox" data-src="${i}" ${s.use ? "checked" : ""} ${s.rights === "pending" || s.processing ? "disabled" : ""}> Usar en el asistente</label>`);
    list.append(li);
  });
}
$("#source-list").addEventListener("change", (ev) => {
  const i = ev.target.dataset.src;
  if (i !== undefined) SOURCES[i].use = ev.target.checked;
});
$("#add-source").addEventListener("click", async () => {
  const doc = { title: "Documento nuevo (simulado)", kind: "PDF", version: "v1", rights: "pending", rightsText: "Derechos sin declarar", fragments: 0, use: false, processing: true };
  SOURCES.unshift(doc);
  renderSources();
  await wait(1400);
  doc.processing = false;
  renderSources();
});

/* ---------- Perfil del curso ---------- */
function renderProfile() {
  const box = $("#outcomes");
  box.innerHTML = "";
  STATS.forEach((o) => {
    const weak = o === WEAKEST;
    const arrow = { down: "↓", flat: "→", up: "↑" }[o.trend];
    box.append(el("article", { class: `outcome${weak ? " is-weak" : ""}` }, `
      <h3>${o.code} · ${o.name}</h3>
      <span class="trend ${o.trend}">${arrow} ${TREND_TEXT[o.trend]}</span>
      <p class="stats"><span>Promedio <strong>${fmt(o.mean)}</strong></span><span>Bajo 4,0 <strong>${fmt(o.below, 0)} %</strong></span>${o.perception ? `<span>Percepción <strong>${fmt(o.perception)}/5</strong></span>` : ""}</p>
      <div class="bar" role="img" aria-label="Promedio ${fmt(o.mean)} de 7,0"><span style="width:${((o.mean - 1) / 6) * 100}%"></span><i class="pass" style="left:${((PASS - 1) / 6) * 100}%"></i></div>`));
  });
  const per = $("#perception");
  per.innerHTML = "";
  SURVEY.ratings.forEach((r) => {
    per.append(el("div", { class: "option" }, `<span class="label">${r.text}</span><span class="track"><span style="width:${(r.avg / 5) * 100}%"></span></span><span class="val">${fmt(r.avg)}</span>`));
  });
  $("#profile-suggestion").textContent = `Prioriza ${WEAKEST.code}: promedio ${fmt(WEAKEST.mean)}, ${fmt(WEAKEST.below, 0)} % bajo 4,0 y ${TREND_TEXT[WEAKEST.trend]}. La encuesta coincide: la seguridad al integrar y probar es la más baja (${fmt(SURVEY.ratings[1].avg)} de 5).`;
}

/* ---------- Notas ---------- */
function renderEvaluations() {
  const body = $("#eval-table tbody");
  body.innerHTML = "";
  EVALUATIONS.forEach((e, i) => {
    const tr = el("tr", { tabindex: "0", "data-eval": e.id, "aria-selected": i === 2 ? "true" : "false" }, `
      <td><span class="eval-name">${e.title}</span><span class="eval-sub">${e.kind} · ${e.date}</span></td>
      <td class="mono hide-sm">${e.outcome}</td>
      <td class="num hide-sm">${e.weight} %</td>
      <td class="num">${fmt(avg(e.grades))}</td>
      <td class="num">${fmt(pctBelow(e.grades), 0)} %</td>`);
    body.append(tr);
  });
  renderEvalDetail(EVALUATIONS[2]);
}
function renderEvalDetail(e) {
  const bins = [1, 2, 3, 4, 5, 6].map((lo) => e.grades.filter((g) => g >= lo && (lo === 6 ? g <= 7 : g < lo + 1)).length);
  const max = Math.max(...bins, 1);
  const cols = bins.map((n, i) => `<div class="col${i < 3 ? " fail" : ""}"><span>${n}</span><i style="height:${(n / max) * 100}%"></i><span>${i + 1}–${i + 2}</span></div>`).join("");
  const grades = e.grades.map((g, i) => `<span class="${g < PASS ? "low" : ""}">Estudiante ${String(i + 1).padStart(2, "0")} <b>${fmt(g)}</b></span>`).join("");
  $("#eval-detail").innerHTML = `
    <p class="card-label mono">${e.outcome} · ${e.kind} · ponderación ${e.weight} %</p>
    <h2 class="section-title" style="margin:0">${e.title}</h2>
    <p class="muted">Promedio ${fmt(avg(e.grades))} · ${fmt(pctBelow(e.grades), 0)} % bajo 4,0 · ${STUDENTS} estudiantes. Solo tú ves las notas individuales; la IA recibe agregados.</p>
    <div class="histogram" role="img" aria-label="Distribución de notas por tramo">${cols}</div>
    <div class="grades">${grades}</div>`;
}
function selectEvaluation(row) {
  document.querySelectorAll("#eval-table tbody tr").forEach((r) => r.setAttribute("aria-selected", r === row ? "true" : "false"));
  renderEvalDetail(EVALUATIONS.find((e) => e.id === row.dataset.eval));
}
$("#eval-table tbody").addEventListener("click", (ev) => { const row = ev.target.closest("tr"); if (row) selectEvaluation(row); });
$("#eval-table tbody").addEventListener("keydown", (ev) => {
  const row = ev.target.closest("tr");
  if (row && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); selectEvaluation(row); }
});

/* ---------- Encuestas ---------- */
function renderSurvey() {
  $("#survey-count").textContent = `${SURVEY.responses} de ${SURVEY.invited} respuestas.`;
  const box = $("#survey");
  box.innerHTML = "";
  SURVEY.ratings.forEach((r) => {
    box.append(el("article", { class: "question" }, `<h3>${r.text}</h3><p class="rating"><strong>${fmt(r.avg)}</strong><span class="muted">promedio de 1 a 5 · vinculada a ${r.outcome}</span></p>`));
  });
  const total = SURVEY.choice.options.reduce((s, [, n]) => s + n, 0);
  const options = SURVEY.choice.options.map(([label, n]) => `<div class="option"><span class="label">${label}</span><span class="track"><span style="width:${(n / total) * 100}%"></span></span><span class="val">${fmt((n / total) * 100, 0)} %</span></div>`).join("");
  box.append(el("article", { class: "question" }, `<h3>${SURVEY.choice.text}</h3>${options}`));
}

/* ---------- Asistente (respuestas simuladas) ---------- */
const chat = $("#chat-log");
let busy = false;

function addUser(text) {
  const p = el("div", { class: "msg msg-user" });
  p.textContent = text;
  chat.append(p);
  p.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
}
function addBot(html) {
  const m = el("div", { class: "msg msg-bot" }, `<p class="who">ContexIA</p>${html}`);
  chat.append(m);
  m.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
  return m;
}
async function thinking(stages) {
  const m = addBot(`<p class="stage"></p><span class="typing" aria-hidden="true"><span></span><span></span><span></span></span>`);
  for (const s of stages) { $(".stage", m).textContent = s; await wait(800); }
  m.remove();
}
const cite = (n) => `<span class="cite">[F${n}]</span>`;
const activeSources = () => SOURCES.filter((s) => s.use);

const ANSWERS = {
  debil: {
    q: "¿En qué está más débil mi curso?",
    stages: ["Leyendo el perfil agregado de la sección…"],
    html: () => `<p>Según el perfil agregado de la sección, lo más débil es <strong>${WEAKEST.code} · ${WEAKEST.name.toLowerCase()}</strong>: promedio ${fmt(WEAKEST.mean)}, ${fmt(WEAKEST.below, 0)} % bajo 4,0 y ${TREND_TEXT[WEAKEST.trend]}.</p>
      <p>La encuesta apunta a lo mismo: la seguridad al integrar y probar la solución tiene ${fmt(SURVEY.ratings[1].avg)} de 5. ¿Te preparo una actividad de refuerzo para la próxima clase?</p>
      <p class="sources">Basado en datos agregados de ${STUDENTS} estudiantes. Ningún dato individual se usa en la respuesta.</p>`
  },
  ruta: {
    q: "¿Qué dice la guía sobre la ruta crítica?",
    stages: ["Buscando en las fuentes autorizadas…", "Redactando con citas…"],
    html: () => `<p>La guía define la ruta crítica como la secuencia de tareas dependientes que determina la duración mínima del proyecto: si una de ellas se atrasa, se atrasa todo ${cite(1)}.</p>
      <p>Recomienda identificarla al planificar y revisarla en cada avance, porque las tareas de integración suelen quedar en ella ${cite(2)}. Con tus estudiantes, sirve para justificar plazos en el plan de proyecto.</p>
      <div class="sources">Fuentes consultadas<ul><li>[F1] Guía de gestión de proyectos de software · v3 · p. 48</li><li>[F2] Guía de gestión de proyectos de software · v3 · p. 51</li></ul></div>`
  },
  pelicula: {
    q: "Recomiéndame una película",
    stages: ["Revisando el ámbito de la pregunta…"],
    html: () => `<p>Solo puedo ayudarte en asuntos educativos: tu ramo, tus clases o la evaluación de tus estudiantes. ¿Quieres que revisemos cómo va el curso o preparemos material para la próxima clase?</p>`
  }
};

async function answer(key, typed) {
  if (busy) return;
  busy = true;
  try {
    if (key === "refuerzo") return await materialFlow(typed);
    const a = ANSWERS[key];
    addUser(typed || a.q);
    await thinking(a.stages);
    addBot(a.html());
  } finally { busy = false; }
}

async function materialFlow(typed) {
  addUser(typed || "Prepara una actividad de refuerzo sobre pruebas de integración");
  await thinking(["Interpretando tu solicitud…"]);
  const sources = activeSources();
  const m = addBot(`
    <p>Antes de generar, revisa lo que entendí. Puedes ajustarlo:</p>
    <form class="confirm-card" id="confirm-form">
      <h3>Esto entendí</h3>
      <div class="confirm-grid">
        <div class="field"><label for="f-type">Tipo de material</label><select id="f-type"><option>Actividad de refuerzo</option><option>Guía de ejercicios</option><option>Caso práctico</option></select></div>
        <div class="field"><label for="f-topic">Tema</label><input id="f-topic" value="Pruebas de integración"></div>
        <div class="field"><label for="f-time">Duración</label><select id="f-time"><option>30 minutos</option><option selected>45 minutos</option><option>90 minutos</option></select></div>
        <div class="field"><label for="f-focus">Enfoque</label><input id="f-focus" value="${WEAKEST.code} (prioridad del perfil)"></div>
      </div>
      <p class="muted" style="margin-top:10px">Fuentes seleccionadas: ${sources.length ? sources.map((s) => s.title).join(" · ") : "ninguna (activa al menos una en Fuentes)"}</p>
      <div class="confirm-actions">
        <button class="btn btn-primary" type="submit" ${sources.length ? "" : "disabled"}>Confirmar y generar</button>
        <button class="btn btn-secondary" type="button" id="f-cancel">Cancelar</button>
      </div>
    </form>`);
  const form = $("#confirm-form", m);
  $("#f-topic", m).focus({ preventScroll: true });
  return new Promise((resolve) => {
    $("#f-cancel", m).addEventListener("click", () => {
      form.outerHTML = `<p class="muted">Solicitud cancelada. No se generó nada.</p>`;
      resolve();
    });
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const data = { type: $("#f-type", m).value, topic: $("#f-topic", m).value.trim() || "Pruebas de integración", time: $("#f-time", m).value };
      form.outerHTML = `<p class="muted">Confirmado por el docente: ${data.type.toLowerCase()} · ${data.topic} · ${data.time}.</p>`;
      await thinking(["Buscando en las fuentes autorizadas…", "Considerando el perfil del curso…", "Generando el material…"]);
      addBot(`
        <p>Listo. Este es el borrador; revísalo antes de usarlo en clase.</p>
        <div class="material">
          <p class="card-label mono">${data.type} · ${data.time} · ${WEAKEST.code}</p>
          <h3>${data.topic}: del componente a la solución completa</h3>
          <p class="muted">Objetivo: que cada equipo integre dos componentes de su proyecto y verifique la integración con casos de prueba ${cite(1)}.</p>
          <h4>Secuencia</h4>
          <ol>
            <li>Activación (5 min): ¿qué falló en la última integración de tu equipo?</li>
            <li>Ejemplo guiado (10 min): un caso de prueba de integración paso a paso ${cite(2)}.</li>
            <li>Práctica en equipo (20 min): diseñar y ejecutar tres casos sobre su propio prototipo.</li>
            <li>Cierre (10 min): cada equipo comparte un error encontrado y cómo lo corregiría.</li>
          </ol>
          <h4>Criterios de revisión</h4>
          <ul><li>Los casos cubren la comunicación entre componentes.</li><li>Cada caso tiene resultado esperado y obtenido.</li><li>El equipo registra y explica los errores.</li></ul>
          <div class="sources">Fuentes citadas<ul><li>[F1] Apuntes de pruebas de integración · v2 · p. 3</li><li>[F2] Apuntes de pruebas de integración · v2 · p. 7</li></ul></div>
        </div>
        <p class="muted">Material simulado para este prototipo.</p>`);
      resolve();
    });
  });
}

function keyFor(text) {
  const t = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/pelicula|serie|futbol|receta|chiste/.test(t)) return "pelicula";
  if (/prepara|actividad|refuerzo|genera|disena|crea/.test(t)) return "refuerzo";
  if (/ruta critica|guia|libro|fuente/.test(t)) return "ruta";
  if (/debil|decae|cuesta|curso|notas|rendimiento/.test(t)) return "debil";
  return null;
}

$("#composer").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const input = $("#composer-input");
  const text = input.value.trim();
  if (!text || busy) return;
  input.value = "";
  const key = keyFor(text);
  if (key) return answer(key, text);
  busy = true;
  addUser(text);
  await thinking(["Interpretando tu mensaje…"]);
  addBot(`<p>En este prototipo las respuestas están simuladas, así que solo reconozco algunos temas. Prueba con una de las preguntas sugeridas: el estado del curso, lo que dice la guía o preparar una actividad de refuerzo.</p>`);
  busy = false;
});
$("#composer-input").addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); $("#composer").requestSubmit(); }
});

// Botones con data-ask: en el asistente responden; desde otras pantallas, llevan al asistente y preguntan.
document.addEventListener("click", (ev) => {
  const trigger = ev.target.closest("[data-ask]");
  if (!trigger) return;
  ev.preventDefault();
  if (location.hash !== "#asistente") location.hash = "asistente";
  answer(trigger.dataset.ask);
});

/* ---------- Visor de capturas ----------
   Click en una captura: se abre centrada sobre un fondo desenfocado.
   Teclas ← → o deslizar en el celular para cambiar de imagen (sin flechas en pantalla).
   Esc, la X o un click fuera de la imagen para cerrar. */
function initLightbox() {
  const box = $("#lightbox");
  const shots = [...document.querySelectorAll(".shot")];
  if (!box || !shots.length || typeof box.showModal !== "function") return;
  const img = $("#lb-img"), caption = $("#lb-caption"), count = $("#lb-count");
  let actual = 0;

  function mostrar(i) {
    actual = (i + shots.length) % shots.length;
    const fig = shots[actual], fuente = fig.querySelector("img");
    img.src = fuente.getAttribute("src");
    img.alt = fuente.alt;
    caption.innerHTML = fig.querySelector("figcaption").innerHTML;
    count.textContent = `${actual + 1} / ${shots.length}`;
    // Precarga las vecinas para que el cambio sea inmediato.
    [actual - 1, actual + 1].forEach((n) => { new Image().src = shots[(n + shots.length) % shots.length].querySelector("img").getAttribute("src"); });
  }
  function abrir(i) { mostrar(i); box.showModal(); document.body.classList.add("lb-open"); box.focus(); }
  function cerrar() { box.close(); }

  shots.forEach((fig, i) => {
    fig.querySelector("a").addEventListener("click", (e) => { e.preventDefault(); abrir(i); });
  });
  box.addEventListener("close", () => {
    document.body.classList.remove("lb-open");
    shots[actual].querySelector("a").focus({ preventScroll: false });
  });
  $("#lb-close").addEventListener("click", cerrar);
  // Click en el fondo (fuera de la imagen y los controles) cierra el visor.
  box.addEventListener("click", (e) => { if (e.target === box || e.target.classList.contains("lb-stage")) cerrar(); });
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); mostrar(actual - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); mostrar(actual + 1); }
  });
  // Deslizar con el dedo en el celular.
  let inicioX = null;
  box.addEventListener("touchstart", (e) => { inicioX = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", (e) => {
    if (inicioX === null) return;
    const dx = e.changedTouches[0].clientX - inicioX; inicioX = null;
    if (Math.abs(dx) > 50) mostrar(actual + (dx < 0 ? 1 : -1));
  });
  // Sin menú del click derecho ni arrastre sobre las capturas.
  document.querySelectorAll(".shot img, #lb-img").forEach((el) => {
    el.setAttribute("draggable", "false");
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    el.addEventListener("dragstart", (e) => e.preventDefault());
  });
}

/* ---------- Arranque ---------- */
initLightbox();
renderHome();
renderSources();
renderProfile();
renderEvaluations();
renderSurvey();
addBot(`<p>Hola. Trabajo con las fuentes autorizadas de <strong>Taller de Proyectos de Software · Sección A</strong> y con el perfil agregado del curso. ¿En qué te ayudo?</p>`);
showView(location.hash.slice(1), { focus: false });
