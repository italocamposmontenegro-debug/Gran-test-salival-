
/* Gran Test Integrado de Control Salival
   - Minimal UI
   - 100% local storage
   - Offline-friendly via service worker
*/

const APP_VERSION = "1.1.0-minimal-local";

// Storage keys
const KEY_CASES = "gts_cases_v1";
const KEY_ACTIVE = "gts_active_case_id_v1";
const KEY_CONFIG = "gts_config_v1";

// Default DIS items (editable)
const DEFAULT_DIS_ITEMS = [
  "Impacto en higiene personal",
  "Necesidad de cambiar ropa/babero",
  "Irritación de piel/dermatitis perioral",
  "Interferencia en alimentación",
  "Interferencia en habla/comunicación",
  "Impacto en interacción social",
  "Molestia para el usuario",
  "Carga para cuidadores/familia",
  "Limitación en participación escolar/comunitaria",
  "Dificultad en manejo diario (toallas, limpieza, etc.)"
];

// Default ranges (orientative)
const DEFAULT_RANGES = {
  dq5Low: 10,
  dq5Mild: 30,
  dq5Mod: 60,
  disLow: 20,
  disMod: 50
};

// Templates
const DEFAULT_TEMPLATES = {
  objective: "Optimizar el control salival y minimizar el impacto funcional y psicosocial de la sialorrea.",
  method: "Nota aclaratoria: La sialorrea se evalúa con instrumentos observacionales y funcionales. El DQ5 cuantifica frecuencia como porcentaje continuo y no posee puntos de corte universales; se utiliza para objetivar frecuencia y seguimiento. Thomas‑Stonell & Greenberg aporta tipificación funcional (severidad/frecuencia) y la Drooling Impact Scale mide repercusión en calidad de vida. La interpretación es integral y clínica."
};

// Sections meta
const SECTIONS = [
  { title: "Sección 0 — Identificación y Contexto", subtitle: "Campos clínicos básicos para contextualizar la evaluación." },
  { title: "Sección 1 — DQ5 (Frecuencia objetiva)", subtitle: "20 intervalos de 15s durante 5 minutos. Registro 0/1." },
  { title: "Sección 2 — Thomas‑Stonell & Greenberg", subtitle: "Severidad (1–5) y Frecuencia funcional (1–4)." },
  { title: "Sección 3 — Drooling Impact Scale (DIS)", subtitle: "Impacto funcional y psicosocial (escala 0–10 por ítem)." },
  { title: "Sección 4 — Integración transversal", subtitle: "Concordancia y detección de discordancias con comentario obligatorio si corresponde." },
  { title: "Sección 5 — Perfil clínico resultante", subtitle: "Tipificación automática con transparencia del razonamiento." },
  { title: "Sección 6 — Diagnóstico fonoaudiológico orientador", subtitle: "Texto editable y listo para informe (copiable)." },
  { title: "Sección 7 — Indicaciones y plan", subtitle: "Plan automático + editable, orientado a seguimiento." },
  { title: "Sección 8 — Reporte final", subtitle: "Vista previa, copiar informe, exportar JSON/CSV y PDF (imprimir)." }
];

// Default form data
function defaultFormData() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    // Meta
    _version: APP_VERSION,
    _createdAt: new Date().toISOString(),
    _updatedAt: new Date().toISOString(),

    // Sección 0
    nombrePaciente: "",
    idFicha: "",
    fechaEvaluacion: today,
    edadAnios: "",
    edadMeses: "",
    diagnosticoBase: "",
    contextoEvaluacion: "clinico",
    evaluador: "",
    observacionesGenerales: "",

    // Sección 1 DQ5
    intervalos: Array(20).fill(0),
    condicionesDQ5: {
      vigilia: false,
      sedente: false,
      sinIngesta: false,
      actividadBasal: false,
      otro: false,
      otroTexto: ""
    },
    patronObservado: {
      escapeAnterior: false,
      posturaAbierta: false,
      bajaDeglusion: false,
      hipotonia: false,
      otro: false,
      otroTexto: ""
    },

    // Sección 2 Thomas-Stonell
    severidad: 1,
    frecuencia: 1,

    // Sección 3 DIS
    disItems: Array(DEFAULT_DIS_ITEMS.length).fill(0),

    // Sección 4 Integración
    comentarioIntegracion: "",

    // Sección 6 Diagnóstico
    etiologiaOrientativa: "neuromotor",

    // Sección 7 Plan
    objetivosSeleccionados: {
      selladoLabial: true,
      aumentoDeglusion: true,
      concienciaSensorial: false,
      manejoPostural: false,
      entrenamientoCuidadores: true
    },
    semanasReevaluacion: 10,
    derivaciones: {
      medico: false,
      dermatologia: false,
      odontologia: false
    },
    planLibre: ""
  };
}

// Config state
let mode = "completo"; // or "rapido"
let currentStep = 0;
let timer = { active: false, intervalIndex: 0, seconds: 0 };
let timerHandle = null;

// Loaded config (local)
let config = loadConfig();

// Cases (multiple evaluations)
let cases = loadCases();
let activeCaseId = localStorage.getItem(KEY_ACTIVE) || null;
if (!activeCaseId || !cases[activeCaseId]) {
  activeCaseId = createNewCase("Evaluación 1");
}
setActiveCase(activeCaseId);

// DOM refs
const el = {
  stepTitle: document.getElementById("stepTitle"),
  stepSubtitle: document.getElementById("stepSubtitle"),
  stepContent: document.getElementById("stepContent"),
  stepper: document.getElementById("stepper"),
  progressBar: document.getElementById("progressBar"),
  progressMeta: document.getElementById("progressMeta"),
  completionChip: document.getElementById("completionChip"),
  validationHint: document.getElementById("validationHint"),

  btnPrev: document.getElementById("btnPrev"),
  btnNext: document.getElementById("btnNext"),

  // case manager
  caseSelect: document.getElementById("caseSelect"),
  btnNew: document.getElementById("btnNew"),
  btnSave: document.getElementById("btnSave"),
  btnDuplicate: document.getElementById("btnDuplicate"),
  btnDelete: document.getElementById("btnDelete"),
  btnClearAll: document.getElementById("btnClearAll"),
  btnDemo: document.getElementById("btnDemo"),

  // mode
  modeCompleto: document.getElementById("modeCompleto"),
  modeRapido: document.getElementById("modeRapido"),

  // config modal
  btnConfig: document.getElementById("btnConfig"),
  configModal: document.getElementById("configModal"),
  disConfigList: document.getElementById("disConfigList"),
  btnAddDisItem: document.getElementById("btnAddDisItem"),
  btnResetDis: document.getElementById("btnResetDis"),
  dq5Low: document.getElementById("dq5Low"),
  dq5Mild: document.getElementById("dq5Mild"),
  dq5Mod: document.getElementById("dq5Mod"),
  disLow: document.getElementById("disLow"),
  disMod: document.getElementById("disMod"),
  btnSaveRanges: document.getElementById("btnSaveRanges"),
  tplObjective: document.getElementById("tplObjective"),
  tplMethod: document.getElementById("tplMethod"),
  btnSaveTemplates: document.getElementById("btnSaveTemplates"),
  btnResetTemplates: document.getElementById("btnResetTemplates"),
};

// Helpers
function uid() {
  return "case_" + Math.random().toString(16).slice(2) + "_" + Date.now().toString(16);
}
function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}
function nowISO() {
  return new Date().toISOString();
}
function safeNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function toast(msg) {
  // Minimal feedback: validationHint + alert fallback if needed
  el.validationHint.textContent = msg || "";
}
function downloadText(filename, text, mime = "text/plain") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Config load/save
function loadConfig() {
  const raw = localStorage.getItem(KEY_CONFIG);
  if (!raw) {
    return {
      disItems: DEFAULT_DIS_ITEMS.slice(),
      ranges: { ...DEFAULT_RANGES },
      templates: { ...DEFAULT_TEMPLATES }
    };
  }
  try {
    const parsed = JSON.parse(raw);
    const disItems = Array.isArray(parsed.disItems) && parsed.disItems.length > 0 ? parsed.disItems : DEFAULT_DIS_ITEMS.slice();
    const ranges = parsed.ranges ? { ...DEFAULT_RANGES, ...parsed.ranges } : { ...DEFAULT_RANGES };
    const templates = parsed.templates ? { ...DEFAULT_TEMPLATES, ...parsed.templates } : { ...DEFAULT_TEMPLATES };
    return { disItems, ranges, templates };
  } catch {
    return {
      disItems: DEFAULT_DIS_ITEMS.slice(),
      ranges: { ...DEFAULT_RANGES },
      templates: { ...DEFAULT_TEMPLATES }
    };
  }
}
function saveConfig() {
  localStorage.setItem(KEY_CONFIG, JSON.stringify(config));
}

// Cases load/save
function loadCases() {
  const raw = localStorage.getItem(KEY_CASES);
  if (!raw) return {};
  try {
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}
function saveCases() {
  localStorage.setItem(KEY_CASES, JSON.stringify(cases));
}

// Active case
function setActiveCase(caseId) {
  activeCaseId = caseId;
  localStorage.setItem(KEY_ACTIVE, caseId);
  renderCaseSelect();
  render();
}
function activeCase() {
  return cases[activeCaseId];
}
function activeData() {
  return cases[activeCaseId].data;
}
function updateActiveData(patch) {
  const c = activeCase();
  c.data = { ...c.data, ...patch, _updatedAt: nowISO() };
  c.updatedAt = nowISO();
  // persist quietly
  saveCases();
}

// Create / duplicate / delete
function createNewCase(label) {
  const id = uid();
  cases[id] = {
    id,
    label: label || "Nueva evaluación",
    createdAt: nowISO(),
    updatedAt: nowISO(),
    data: defaultFormData()
  };
  saveCases();
  return id;
}
function duplicateCase(sourceId) {
  const src = cases[sourceId];
  const id = uid();
  const copy = JSON.parse(JSON.stringify(src.data));
  copy._createdAt = nowISO();
  copy._updatedAt = nowISO();
  cases[id] = {
    id,
    label: (src.label || "Evaluación") + " (copia)",
    createdAt: nowISO(),
    updatedAt: nowISO(),
    data: copy
  };
  saveCases();
  return id;
}
function deleteCase(caseId) {
  if (!cases[caseId]) return;
  delete cases[caseId];
  saveCases();
  // pick another
  const ids = Object.keys(cases);
  if (ids.length === 0) {
    setActiveCase(createNewCase("Evaluación 1"));
  } else {
    setActiveCase(ids[0]);
  }
}

// Wizard validation
function validateStep(step) {
  const d = activeData();
  if (step === 0) {
    // fecha obligatoria; edad > 0; permitir NN como texto en nombre/id
    const fechaOk = !!d.fechaEvaluacion;
    const edadA = safeNum(d.edadAnios, 0);
    const edadM = safeNum(d.edadMeses, 0);
    const edadOk = (edadA > 0) || (edadA === 0 && edadM > 0);
    return fechaOk && edadOk;
  }
  if (step === 4) {
    const integ = analyzeIntegration();
    if (integ.requiresComment) {
      return (d.comentarioIntegracion || "").trim().length > 0;
    }
    return true;
  }
  return true; // other steps optional, but computed
}

// Stepper + progress
function computeCompletion() {
  // 0..8 steps
  const status = [];
  for (let i = 0; i < SECTIONS.length; i++) status.push(validateStep(i));
  return status;
}
function renderStepper() {
  const completion = computeCompletion();
  el.stepper.innerHTML = "";
  for (let i = 0; i < SECTIONS.length; i++) {
    const b = document.createElement("button");
    b.className = "step" + (i === currentStep ? " active" : "") + (completion[i] ? " done" : "");
    b.type = "button";
    b.innerHTML = `<span class="dot"></span> <span>${i}</span>`;
    b.title = SECTIONS[i].title;
    b.addEventListener("click", () => {
      if (mode === "rapido" || i <= currentStep + 1 || completion[i]) {
        currentStep = i;
        render();
      } else {
        toast("Completa la sección actual antes de saltar.");
      }
    });
    el.stepper.appendChild(b);
  }

  const doneCount = completion.slice(0, 8).filter(Boolean).length; // core steps 0-7
  const pct = Math.round((doneCount / 8) * 100);
  el.progressBar.style.width = pct + "%";
  el.progressMeta.textContent = `${doneCount}/8`;
  const chip = el.completionChip;
  chip.className = "chip";
  if (doneCount === 8) {
    chip.classList.add("ok");
    chip.textContent = "Completo";
  } else if (doneCount >= 4) {
    chip.classList.add("warn");
    chip.textContent = "Parcial";
  } else {
    chip.classList.add("bad");
    chip.textContent = "Incompleto";
  }
}

// Clinical calculations
function calcDQ5() {
  const d = activeData();
  const nEscape = d.intervalos.filter(v => v === 1).length;
  const pct = (nEscape / 20) * 100;
  const { dq5Low, dq5Mild, dq5Mod } = config.ranges;

  let category = "";
  if (pct <= dq5Low) category = "Frecuencia baja / dentro de rangos funcionales habituales";
  else if (pct <= dq5Mild) category = "Frecuencia leve";
  else if (pct <= dq5Mod) category = "Frecuencia moderada";
  else category = "Frecuencia alta";

  return { nEscape, pct: Number(pct.toFixed(1)), category };
}
function calcThomas() {
  const d = activeData();
  let sevCat = "";
  if (d.severidad <= 2) sevCat = "Leve";
  else if (d.severidad === 3) sevCat = "Moderada";
  else sevCat = "Severa";

  let frecCat = "";
  if (d.frecuencia === 1) frecCat = "Ausente";
  else if (d.frecuencia === 2) frecCat = "Ocasional";
  else if (d.frecuencia === 3) frecCat = "Frecuente";
  else frecCat = "Constante";

  return { sevCat, frecCat };
}
function calcDIS() {
  const d = activeData();
  const items = d.disItems || [];
  const total = items.reduce((a, b) => a + safeNum(b, 0), 0);
  const max = (config.disItems.length) * 10; // 0-10
  const pct = max > 0 ? (total / max) * 100 : 0;
  const { disLow, disMod } = config.ranges;

  let cat = "";
  if (pct <= disLow) cat = "Impacto leve";
  else if (pct <= disMod) cat = "Impacto moderado";
  else cat = "Impacto severo";

  return { total, max, pct: Number(pct.toFixed(1)), cat };
}
function analyzeIntegration() {
  const dq5 = calcDQ5();
  const th = calcThomas();
  const dis = calcDIS();

  const dq5High = dq5.pct > config.ranges.dq5Mod; // > upper mod -> high
  const thHigh = (th.sevCat === "Severa") || (th.frecCat === "Constante");
  const disHigh = (dis.cat === "Impacto severo");

  const nHigh = [dq5High, thHigh, disHigh].filter(Boolean).length;

  if (dq5High && disHigh && thHigh) {
    return { type: "Concordante alto", requiresComment: false };
  }
  if (!dq5High && disHigh) {
    return { type: "Discordante (DQ5 bajo pero DIS alto — posible sesgo contextual)", requiresComment: true };
  }
  if (dq5High && !disHigh) {
    return { type: "Discordante (DQ5 alto pero DIS bajo — posible adaptación familiar)", requiresComment: true };
  }
  if (nHigh >= 2) {
    return { type: "Concordante alto", requiresComment: false };
  }
  return { type: "Concordante", requiresComment: false };
}
function deriveProfile() {
  const dq5 = calcDQ5();
  const th = calcThomas();
  const dis = calcDIS();

  const isHigh = [
    dq5.pct > config.ranges.dq5Mod,
    th.sevCat === "Severa" || th.frecCat === "Constante",
    dis.cat === "Impacto severo"
  ].filter(Boolean).length;

  const isLow = [
    dq5.pct <= config.ranges.dq5Low,
    th.sevCat === "Leve" && th.frecCat !== "Constante" && th.frecCat !== "Frecuente",
    dis.cat === "Impacto leve"
  ].filter(Boolean).length;

  if (isHigh >= 2) {
    return {
      profile: "Sialorrea persistente de alto impacto funcional",
      reason: `Indicadores altos en ≥2 escalas: DQ5 ${dq5.pct}% (${dq5.category}); Thomas‑Stonell ${th.sevCat}/${th.frecCat}; DIS ${dis.pct}% (${dis.cat}).`
    };
  }
  if (isLow >= 2) {
    return {
      profile: "Sialorrea de baja frecuencia y bajo impacto",
      reason: `Predominio de rangos bajos/funcionales: DQ5 ${dq5.pct}% (${dq5.category}); Thomas‑Stonell ${th.sevCat}/${th.frecCat}; DIS ${dis.pct}% (${dis.cat}).`
    };
  }
  return {
    profile: "Sialorrea funcional moderada",
    reason: `Valores intermedios y/o mixtos: DQ5 ${dq5.pct}% (${dq5.category}); Thomas‑Stonell ${th.sevCat}/${th.frecCat}; DIS ${dis.pct}% (${dis.cat}).`
  };
}
function etiologiaLabel(code) {
  const map = {
    neuromotor: "de origen neuromotor",
    sensorial: "con componente sensorial predominante",
    mixto: "de etiología mixta (neuromotor‑sensorial)",
    evaluacion: "en proceso de evaluación etiológica"
  };
  return map[code] || map.neuromotor;
}
function generateDiagnosisText() {
  const d = activeData();
  const dq5 = calcDQ5();
  const th = calcThomas();
  const dis = calcDIS();
  const prof = deriveProfile();

  return `DIAGNÓSTICO FONOAUDIOLÓGICO ORIENTADOR

Trastorno del control salival ${etiologiaLabel(d.etiologiaOrientativa)}, caracterizado por:

• Frecuencia objetiva (DQ5): ${dq5.pct}% de intervalos con escape visible (${dq5.nEscape}/20). ${dq5.category}.
• Severidad funcional (Thomas‑Stonell & Greenberg): ${th.sevCat}, con frecuencia ${th.frecCat}.
• Impacto funcional/psicosocial (DIS): ${dis.total}/${dis.max} puntos (${dis.pct}%), clasificado como ${dis.cat}.

Perfil clínico resultante: ${prof.profile}.

El DQ5 no posee puntos de corte universales; se interpreta como indicador continuo de frecuencia integrado a escalas funcionales y al contexto clínico.

(Edición interna permitida según juicio clínico.)`;
}
function generateReportText() {
  const d = activeData();
  const dq5 = calcDQ5();
  const th = calcThomas();
  const dis = calcDIS();
  const integ = analyzeIntegration();
  const prof = deriveProfile();

  const name = d.nombrePaciente?.trim() || "NN";
  const id = d.idFicha?.trim() || "NN";
  const edadA = (d.edadAnios === "" ? "NN" : d.edadAnios);
  const edadM = (d.edadMeses === "" ? "NN" : d.edadMeses);

  const cond = [];
  for (const [k, v] of Object.entries(d.condicionesDQ5 || {})) {
    if (!v) continue;
    if (k === "otroTexto") continue;
    if (k === "otro" && d.condicionesDQ5.otroTexto) cond.push("Otro: " + d.condicionesDQ5.otroTexto);
    else if (k !== "otro") cond.push(labelKey(k));
  }
  const pat = [];
  for (const [k, v] of Object.entries(d.patronObservado || {})) {
    if (!v) continue;
    if (k === "otroTexto") continue;
    if (k === "otro" && d.patronObservado.otroTexto) pat.push("Otro: " + d.patronObservado.otroTexto);
    else if (k !== "otro") pat.push(labelKey(k));
  }

  const objectives = selectedObjectivesText(d.objetivosSeleccionados || {});
  const derivs = selectedDerivationsText(d.derivaciones || {});
  const diagnosis = (d.diagnosisText && d.diagnosisText.trim()) ? d.diagnosisText : generateDiagnosisText();

  const intervalsText = d.intervalos.map((v, i) => `  Intervalo ${String(i+1).padStart(2,"0")}: ${v === 1 ? "ESCAPE" : "sin escape"}`).join("\n");

  return `════════════════════════════════════════════════════════════
GRAN TEST INTEGRADO DE CONTROL SALIVAL
Informe de evaluación (uso clínico interno)
════════════════════════════════════════════════════════════

IDENTIFICACIÓN
• Nombre/Iniciales: ${name}
• ID/Ficha: ${id}
• Fecha de evaluación: ${d.fechaEvaluacion || "NN"}
• Edad: ${edadA} años ${edadM} meses
• Diagnóstico médico de base: ${d.diagnosticoBase?.trim() || "No especificado"}
• Contexto: ${contextoLabel(d.contextoEvaluacion)}
• Evaluador/a: ${d.evaluador?.trim() || "No especificado"}
• Observaciones generales: ${d.observacionesGenerales?.trim() || "—"}

────────────────────────────────────────────────────────────

1) DQ5 (Drooling Quotient 5) — Frecuencia objetiva
• 5 minutos (20 intervalos de 15 segundos)
• Intervalos con escape: ${dq5.nEscape}/20
• DQ5: ${dq5.pct}%
• Interpretación orientativa: ${dq5.category}
• Nota: El DQ5 no posee puntos de corte universales; estas bandas son orientativas para lectura clínica y seguimiento.

Registro de intervalos:
${intervalsText}

Condiciones durante DQ5: ${cond.length ? cond.join(", ") : "—"}
Patrón observado: ${pat.length ? pat.join(", ") : "—"}

────────────────────────────────────────────────────────────

2) Thomas‑Stonell & Greenberg — Severidad / Frecuencia funcional
• Severidad: ${d.severidad} → ${th.sevCat}
• Frecuencia: ${d.frecuencia} → ${th.frecCat}
Resumen: Severidad ${th.sevCat}, Frecuencia ${th.frecCat}

────────────────────────────────────────────────────────────

3) Drooling Impact Scale (DIS) — Impacto funcional y psicosocial
${config.disItems.map((t, i) => `• ${t}: ${safeNum(d.disItems?.[i], 0)}/10`).join("\n")}
• Total DIS: ${dis.total}/${dis.max}
• Porcentaje: ${dis.pct}%
• Categoría orientativa: ${dis.cat}

────────────────────────────────────────────────────────────

4) Integración transversal
• Resultado: ${integ.type}
${integ.requiresComment ? `• Comentario clínico de integración: ${(d.comentarioIntegracion || "—").trim()}` : ""}

────────────────────────────────────────────────────────────

5) Perfil clínico resultante
• Perfil: ${prof.profile}
• Fundamentación: ${prof.reason}

────────────────────────────────────────────────────────────

6) Diagnóstico fonoaudiológico orientador (editable)
${diagnosis}

────────────────────────────────────────────────────────────

7) Indicaciones y plan (editable)
OBJETIVO GENERAL:
${config.templates.objective}

OBJETIVOS ESPECÍFICOS:
${objectives}

SEGUIMIENTO:
• Reevaluación recomendada: ${safeNum(d.semanasReevaluacion, 10)} semanas
${derivs}

Plan/indicaciones adicionales (texto libre):
${(d.planLibre || "—").trim()}

────────────────────────────────────────────────────────────

NOTA METODOLÓGICA ESTÁNDAR
${config.templates.method}

AVISO: Esta herramienta apoya el registro clínico interno; no reemplaza el juicio profesional.
════════════════════════════════════════════════════════════`;
}

function labelKey(k) {
  const map = {
    vigilia: "Vigilia",
    sedente: "Sedente",
    sinIngesta: "Sin ingesta",
    actividadBasal: "Actividad basal",
    escapeAnterior: "Escape anterior",
    posturaAbierta: "Postura oral abierta",
    bajaDeglusion: "Baja deglución espontánea",
    hipotonia: "Hipotonía orofacial aparente"
  };
  return map[k] || k;
}
function contextoLabel(v) {
  const map = { clinico: "Clínico", educacional: "Educacional", domiciliario: "Domiciliario", otro: "Otro" };
  return map[v] || "Clínico";
}
function selectedObjectivesText(obj) {
  const map = {
    selladoLabial: "• Mejorar competencia de sellado labial",
    aumentoDeglusion: "• Aumentar frecuencia de deglución espontánea",
    concienciaSensorial: "• Desarrollar conciencia sensorial oral",
    manejoPostural: "• Optimizar manejo postural y estabilidad proximal",
    entrenamientoCuidadores: "• Capacitar a cuidadores en estrategias de manejo"
  };
  const lines = Object.entries(obj).filter(([,v]) => !!v).map(([k]) => map[k] || k);
  return lines.length ? lines.join("\n") : "—";
}
function selectedDerivationsText(der) {
  const map = {
    medico: "Interconsulta médica",
    dermatologia: "Interconsulta dermatología",
    odontologia: "Interconsulta odontología"
  };
  const lines = Object.entries(der).filter(([,v]) => !!v).map(([k]) => "• " + (map[k] || k));
  if (!lines.length) return "";
  return "DERIVACIONES SUGERIDAS (orientación):\n" + lines.join("\n");
}

// Timer logic (DQ5)
function stopTimer() {
  if (timerHandle) {
    clearInterval(timerHandle);
    timerHandle = null;
  }
  timer.active = false;
}
function startTimer() {
  if (timer.active) return;
  timer.active = true;
  timerHandle = setInterval(() => {
    timer.seconds += 1;
    if (timer.seconds >= 15) {
      timer.seconds = 0;
      if (timer.intervalIndex < 19) timer.intervalIndex += 1;
      else {
        stopTimer();
        timer.intervalIndex = 0;
        timer.seconds = 0;
      }
    }
    // re-render only on step 1
    if (currentStep === 1) render();
  }, 1000);
}
function toggleTimer() {
  if (timer.active) stopTimer();
  else startTimer();
  render();
}
function resetTimer(andResetIntervals = false) {
  stopTimer();
  timer.intervalIndex = 0;
  timer.seconds = 0;
  if (andResetIntervals) {
    updateActiveData({ intervalos: Array(20).fill(0) });
  }
  render();
}

// Render functions per section
function render() {
  toast("");
  // Header texts
  el.stepTitle.textContent = SECTIONS[currentStep].title;
  el.stepSubtitle.textContent = SECTIONS[currentStep].subtitle;

  renderStepper();

  // Buttons
  el.btnPrev.disabled = currentStep === 0;
  el.btnNext.textContent = currentStep === 8 ? "Finalizar" : "Siguiente";

  // Validation hint
  if (!validateStep(currentStep)) {
    if (currentStep === 0) el.validationHint.textContent = "Requerido: fecha y edad (>0 en años o meses).";
    else if (currentStep === 4) el.validationHint.textContent = "Requerido: comentario clínico de integración por discordancia.";
  } else {
    el.validationHint.textContent = "";
  }

  // Content
  el.stepContent.innerHTML = "";
  if (currentStep === 0) el.stepContent.appendChild(section0());
  if (currentStep === 1) el.stepContent.appendChild(section1());
  if (currentStep === 2) el.stepContent.appendChild(section2());
  if (currentStep === 3) el.stepContent.appendChild(section3());
  if (currentStep === 4) el.stepContent.appendChild(section4());
  if (currentStep === 5) el.stepContent.appendChild(section5());
  if (currentStep === 6) el.stepContent.appendChild(section6());
  if (currentStep === 7) el.stepContent.appendChild(section7());
  if (currentStep === 8) el.stepContent.appendChild(section8());
}

function field(label, inputEl, required = false) {
  const wrap = document.createElement("div");
  const l = document.createElement("label");
  l.className = "label";
  l.textContent = label + (required ? " *" : "");
  wrap.appendChild(l);
  wrap.appendChild(inputEl);
  return wrap;
}
function inputText(value, placeholder, onChange) {
  const i = document.createElement("input");
  i.className = "input";
  i.type = "text";
  i.value = value || "";
  i.placeholder = placeholder || "";
  i.addEventListener("input", e => onChange(e.target.value));
  return i;
}
function inputNumber(value, min, max, onChange) {
  const i = document.createElement("input");
  i.className = "input";
  i.type = "number";
  if (min !== null && min !== undefined) i.min = String(min);
  if (max !== null && max !== undefined) i.max = String(max);
  i.value = value === null || value === undefined ? "" : String(value);
  i.addEventListener("input", e => onChange(e.target.value));
  return i;
}
function inputDate(value, onChange) {
  const i = document.createElement("input");
  i.className = "input";
  i.type = "date";
  i.value = value || "";
  i.addEventListener("input", e => onChange(e.target.value));
  return i;
}
function textarea(value, rows, placeholder, onChange) {
  const t = document.createElement("textarea");
  t.className = "textarea";
  t.rows = rows || 3;
  t.placeholder = placeholder || "";
  t.value = value || "";
  t.addEventListener("input", e => onChange(e.target.value));
  return t;
}
function select(options, value, onChange) {
  const s = document.createElement("select");
  s.className = "input";
  for (const opt of options) {
    const o = document.createElement("option");
    o.value = opt.value;
    o.textContent = opt.label;
    if (opt.value === value) o.selected = true;
    s.appendChild(o);
  }
  s.addEventListener("change", e => onChange(e.target.value));
  return s;
}
function checkbox(labelText, checked, onChange) {
  const wrap = document.createElement("div");
  wrap.className = "row gap";
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = !!checked;
  cb.addEventListener("change", e => onChange(e.target.checked));
  const lab = document.createElement("div");
  lab.style.fontSize = "12px";
  lab.textContent = labelText;
  wrap.appendChild(cb);
  wrap.appendChild(lab);
  return wrap;
}

function section0() {
  const d = activeData();
  const grid = document.createElement("div");
  grid.className = "smallgrid";

  const left = document.createElement("div");
  left.className = "card soft";
  left.innerHTML = `<div class="card-header soft"><div class="h3">Identificación</div></div>`;
  const lc = document.createElement("div");
  lc.className = "card-content soft";

  lc.appendChild(field("Nombre/Iniciales (puede ser NN)", inputText(d.nombrePaciente, "Ej: J.P.", v => updateActiveData({ nombrePaciente: v }))));
  lc.appendChild(field("ID/Ficha (puede ser NN)", inputText(d.idFicha, "Ej: 12345", v => updateActiveData({ idFicha: v }))));
  lc.appendChild(field("Fecha de evaluación", inputDate(d.fechaEvaluacion, v => updateActiveData({ fechaEvaluacion: v })), true));

  const rowA = document.createElement("div");
  rowA.className = "grid-2";
  rowA.style.gridTemplateColumns = "1fr 1fr";
  rowA.style.gap = "10px";
  rowA.appendChild(field("Edad (años)", inputNumber(d.edadAnios, 0, 120, v => updateActiveData({ edadAnios: v })), true));
  rowA.appendChild(field("Meses", inputNumber(d.edadMeses, 0, 11, v => updateActiveData({ edadMeses: v }))));
  lc.appendChild(rowA);

  left.appendChild(lc);

  const right = document.createElement("div");
  right.className = "card soft";
  right.innerHTML = `<div class="card-header soft"><div class="h3">Contexto</div></div>`;
  const rc = document.createElement("div");
  rc.className = "card-content soft";

  rc.appendChild(field("Diagnóstico médico de base", textarea(d.diagnosticoBase, 2, "Texto libre", v => updateActiveData({ diagnosticoBase: v }))));
  rc.appendChild(field("Contexto de evaluación", select([
    { value: "clinico", label: "Clínico" },
    { value: "educacional", label: "Educacional" },
    { value: "domiciliario", label: "Domiciliario" },
    { value: "otro", label: "Otro" }
  ], d.contextoEvaluacion, v => updateActiveData({ contextoEvaluacion: v }))));
  rc.appendChild(field("Evaluador/a", inputText(d.evaluador, "Nombre profesional", v => updateActiveData({ evaluador: v }))));
  rc.appendChild(field("Observaciones generales", textarea(d.observacionesGenerales, 3, "Observaciones relevantes del contexto", v => updateActiveData({ observacionesGenerales: v }))));

  right.appendChild(rc);

  grid.appendChild(left);
  grid.appendChild(right);

  // validation summary
  const note = document.createElement("div");
  note.className = "notice mt";
  note.innerHTML = `<div class="notice-title">Validación</div>
    <div class="notice-body">Fecha obligatoria. Edad debe ser > 0 (en años o meses). Se permite “NN” cuando no existe dato.</div>`;
  grid.appendChild(note);

  return grid;
}

function section1() {
  const d = activeData();
  const wrapper = document.createElement("div");

  const intro = document.createElement("div");
  intro.className = "notice";
  intro.innerHTML = `<div class="notice-title">Instrucciones</div>
    <div class="notice-body">
      Observe durante <strong>5 minutos</strong>. Registre cada <strong>15 segundos</strong> (20 intervalos) si existe escape visible.
      0 = sin escape; 1 = escape visible (labios/mentón/ropa).
      <br><br><strong>Nota:</strong> El DQ5 entrega un valor continuo y no posee puntos de corte universales; las bandas son <strong>orientativas</strong> para seguimiento interno.
    </div>`;
  wrapper.appendChild(intro);

  // timer
  const t = document.createElement("div");
  t.className = "timer mt";
  const secsLeft = 15 - timer.seconds;
  t.innerHTML = `<div>
      <div class="big">Intervalo ${timer.intervalIndex + 1}/20 — ${secsLeft}s</div>
      <div class="small">Cronómetro guiado (15s por intervalo)</div>
    </div>`;
  const btns = document.createElement("div");
  btns.className = "row gap";
  const b1 = document.createElement("button");
  b1.className = "btn btn-primary";
  b1.textContent = timer.active ? "Pausar" : "Iniciar";
  b1.addEventListener("click", toggleTimer);
  const b2 = document.createElement("button");
  b2.className = "btn btn-ghost";
  b2.textContent = "Reiniciar";
  b2.addEventListener("click", () => resetTimer(false));
  const b3 = document.createElement("button");
  b3.className = "btn btn-ghost";
  b3.textContent = "Reiniciar + borrar intervalos";
  b3.addEventListener("click", () => resetTimer(true));
  btns.appendChild(b1); btns.appendChild(b2); btns.appendChild(b3);
  t.appendChild(btns);
  wrapper.appendChild(t);

  // DQ5 grid
  const grid = document.createElement("div");
  grid.className = "dq-grid mt";
  d.intervalos.forEach((val, idx) => {
    const it = document.createElement("div");
    it.className = "interval";
    it.innerHTML = `<div class="n">${idx + 1}</div>`;
    const tog = document.createElement("div");
    tog.className = "toggle";
    const z = document.createElement("button");
    z.className = "tbtn" + (val === 0 ? " on0" : "");
    z.textContent = "0";
    z.addEventListener("click", () => {
      const arr = d.intervalos.slice();
      arr[idx] = 0;
      updateActiveData({ intervalos: arr });
      render();
    });
    const o = document.createElement("button");
    o.className = "tbtn" + (val === 1 ? " on1" : "");
    o.textContent = "1";
    o.addEventListener("click", () => {
      const arr = d.intervalos.slice();
      arr[idx] = 1;
      updateActiveData({ intervalos: arr });
      render();
    });

    tog.appendChild(z); tog.appendChild(o);
    it.appendChild(tog);
    grid.appendChild(it);
  });
  wrapper.appendChild(grid);

  // results
  const r = calcDQ5();
  const res = document.createElement("div");
  res.className = "notice mt";
  res.innerHTML = `<div class="notice-title">Resultados DQ5 (en vivo)</div>
    <div class="notice-body">
      Intervalos con escape: <strong>${r.nEscape}/20</strong> · DQ5: <strong>${r.pct}%</strong><br>
      Etiqueta orientativa: <strong>${r.category}</strong>
    </div>`;
  wrapper.appendChild(res);

  // conditions + patterns
  const blocks = document.createElement("div");
  blocks.className = "smallgrid mt";

  const c1 = document.createElement("div");
  c1.className = "card soft";
  c1.innerHTML = `<div class="card-header soft"><div class="h3">Condiciones durante DQ5</div></div>`;
  const c1c = document.createElement("div");
  c1c.className = "card-content soft";
  c1c.appendChild(checkbox("Vigilia", d.condicionesDQ5.vigilia, v => { d.condicionesDQ5.vigilia = v; updateActiveData({ condicionesDQ5: d.condicionesDQ5 }); }));
  c1c.appendChild(checkbox("Sedente", d.condicionesDQ5.sedente, v => { d.condicionesDQ5.sedente = v; updateActiveData({ condicionesDQ5: d.condicionesDQ5 }); }));
  c1c.appendChild(checkbox("Sin ingesta", d.condicionesDQ5.sinIngesta, v => { d.condicionesDQ5.sinIngesta = v; updateActiveData({ condicionesDQ5: d.condicionesDQ5 }); }));
  c1c.appendChild(checkbox("Actividad basal", d.condicionesDQ5.actividadBasal, v => { d.condicionesDQ5.actividadBasal = v; updateActiveData({ condicionesDQ5: d.condicionesDQ5 }); }));
  c1c.appendChild(checkbox("Otro", d.condicionesDQ5.otro, v => { d.condicionesDQ5.otro = v; updateActiveData({ condicionesDQ5: d.condicionesDQ5 }); render(); }));
  if (d.condicionesDQ5.otro) {
    c1c.appendChild(field("Especifique", inputText(d.condicionesDQ5.otroTexto, "Texto", v => { d.condicionesDQ5.otroTexto = v; updateActiveData({ condicionesDQ5: d.condicionesDQ5 }); })));
  }
  c1.appendChild(c1c);

  const c2 = document.createElement("div");
  c2.className = "card soft";
  c2.innerHTML = `<div class="card-header soft"><div class="h3">Patrón observado</div></div>`;
  const c2c = document.createElement("div");
  c2c.className = "card-content soft";
  c2c.appendChild(checkbox("Escape anterior", d.patronObservado.escapeAnterior, v => { d.patronObservado.escapeAnterior = v; updateActiveData({ patronObservado: d.patronObservado }); }));
  c2c.appendChild(checkbox("Postura oral abierta", d.patronObservado.posturaAbierta, v => { d.patronObservado.posturaAbierta = v; updateActiveData({ patronObservado: d.patronObservado }); }));
  c2c.appendChild(checkbox("Baja deglución espontánea", d.patronObservado.bajaDeglusion, v => { d.patronObservado.bajaDeglusion = v; updateActiveData({ patronObservado: d.patronObservado }); }));
  c2c.appendChild(checkbox("Hipotonía orofacial aparente", d.patronObservado.hipotonia, v => { d.patronObservado.hipotonia = v; updateActiveData({ patronObservado: d.patronObservado }); }));
  c2c.appendChild(checkbox("Otro", d.patronObservado.otro, v => { d.patronObservado.otro = v; updateActiveData({ patronObservado: d.patronObservado }); render(); }));
  if (d.patronObservado.otro) {
    c2c.appendChild(field("Especifique", inputText(d.patronObservado.otroTexto, "Texto", v => { d.patronObservado.otroTexto = v; updateActiveData({ patronObservado: d.patronObservado }); })));
  }
  c2.appendChild(c2c);

  blocks.appendChild(c1);
  blocks.appendChild(c2);
  wrapper.appendChild(blocks);

  return wrapper;
}

function section2() {
  const d = activeData();
  const wrapper = document.createElement("div");

  const note = document.createElement("div");
  note.className = "notice";
  note.innerHTML = `<div class="notice-title">Thomas‑Stonell & Greenberg</div>
    <div class="notice-body">Seleccione <strong>Severidad</strong> (1–5) y <strong>Frecuencia</strong> (1–4). La interpretación funcional se muestra automáticamente.</div>`;
  wrapper.appendChild(note);

  const grid = document.createElement("div");
  grid.className = "smallgrid mt";

  // Severidad
  const sevCard = document.createElement("div");
  sevCard.className = "card soft";
  sevCard.innerHTML = `<div class="card-header soft"><div class="h3">A) Severidad</div></div>`;
  const sevC = document.createElement("div");
  sevC.className = "card-content soft";
  const sevSel = select([
    { value: 1, label: "1 — Seco (sin babeo)" },
    { value: 2, label: "2 — Solo labios húmedos" },
    { value: 3, label: "3 — Labios y mentón húmedos" },
    { value: 4, label: "4 — Ropa húmeda" },
    { value: 5, label: "5 — Ropa empapada, requiere cambio frecuente" }
  ], d.severidad, v => updateActiveData({ severidad: Number(v) }));
  sevC.appendChild(field("Seleccione severidad", sevSel, true));
  sevCard.appendChild(sevC);

  // Frecuencia
  const frecCard = document.createElement("div");
  frecCard.className = "card soft";
  frecCard.innerHTML = `<div class="card-header soft"><div class="h3">B) Frecuencia funcional</div></div>`;
  const frecC = document.createElement("div");
  frecC.className = "card-content soft";
  const frecSel = select([
    { value: 1, label: "1 — Nunca babea" },
    { value: 2, label: "2 — Ocasional (no diario)" },
    { value: 3, label: "3 — Frecuente (diario)" },
    { value: 4, label: "4 — Constante (casi siempre)" }
  ], d.frecuencia, v => updateActiveData({ frecuencia: Number(v) }));
  frecC.appendChild(field("Seleccione frecuencia", frecSel, true));
  frecCard.appendChild(frecC);

  grid.appendChild(sevCard);
  grid.appendChild(frecCard);
  wrapper.appendChild(grid);

  const th = calcThomas();
  const sum = document.createElement("div");
  sum.className = "notice mt";
  sum.innerHTML = `<div class="notice-title">Resumen automático</div>
    <div class="notice-body">Thomas‑Stonell: Severidad <strong>${th.sevCat}</strong>, Frecuencia <strong>${th.frecCat}</strong>.</div>`;
  wrapper.appendChild(sum);

  return wrapper;
}

function section3() {
  const d = activeData();
  // ensure disItems length matches config
  if (!Array.isArray(d.disItems) || d.disItems.length !== config.disItems.length) {
    const prev = Array.isArray(d.disItems) ? d.disItems.slice() : [];
    const next = Array(config.disItems.length).fill(0).map((_,i) => safeNum(prev[i], 0));
    updateActiveData({ disItems: next });
  }

  const wrapper = document.createElement("div");
  const note = document.createElement("div");
  note.className = "notice";
  note.innerHTML = `<div class="notice-title">Drooling Impact Scale (DIS)</div>
    <div class="notice-body">Escala 0–10 por ítem (0 = sin impacto; 10 = impacto máximo). Los ítems son editables en Configuración.</div>`;
  wrapper.appendChild(note);

  const list = document.createElement("div");
  config.disItems.forEach((text, idx) => {
    const row = document.createElement("div");
    row.className = "scale-row";
    row.innerHTML = `<div class="left">
        <div class="title">${text}</div>
        <div class="sub">0–10</div>
      </div>`;
    const right = document.createElement("div");
    right.className = "right";
    const range = document.createElement("input");
    range.type = "range";
    range.min = "0";
    range.max = "10";
    range.step = "1";
    range.value = String(d.disItems[idx] || 0);
    const val = document.createElement("div");
    val.className = "value";
    val.textContent = String(d.disItems[idx] || 0);

    range.addEventListener("input", e => {
      const v = Number(e.target.value);
      const arr = d.disItems.slice();
      arr[idx] = v;
      updateActiveData({ disItems: arr });
      val.textContent = String(v);
      // update summary quickly
      const s = calcDIS();
      sumBody.innerHTML = `Total: <strong>${s.total}/${s.max}</strong> · ${s.pct}% · <strong>${s.cat}</strong>`;
    });

    right.appendChild(range);
    right.appendChild(val);
    row.appendChild(right);
    list.appendChild(row);
  });
  wrapper.appendChild(list);

  const dis = calcDIS();
  const sum = document.createElement("div");
  sum.className = "notice mt";
  sum.innerHTML = `<div class="notice-title">Resultado DIS</div>`;
  const sumBody = document.createElement("div");
  sumBody.className = "notice-body";
  sumBody.innerHTML = `Total: <strong>${dis.total}/${dis.max}</strong> · ${dis.pct}% · <strong>${dis.cat}</strong>`;
  sum.appendChild(sumBody);
  wrapper.appendChild(sum);

  // simple bar chart by items
  const chart = document.createElement("div");
  chart.className = "card soft mt";
  chart.innerHTML = `<div class="card-header soft"><div class="h3">Gráfico simple (ítems)</div></div>`;
  const cc = document.createElement("div");
  cc.className = "card-content soft";
  config.disItems.forEach((t, i) => {
    const v = safeNum(d.disItems[i], 0);
    const line = document.createElement("div");
    line.style.marginTop = "8px";
    line.innerHTML = `<div class="row" style="justify-content:space-between; gap:10px;">
        <div style="font-size:12px; color:rgba(246,246,251,.9);">${t}</div>
        <div class="badge">${v}/10</div>
      </div>
      <div style="height:8px; border:1px solid rgba(255,255,255,.12); border-radius:999px; overflow:hidden; background: rgba(255,255,255,.03); margin-top:6px;">
        <div style="height:100%; width:${(v/10)*100}%; background: linear-gradient(90deg, rgba(91,45,144,.9), rgba(201,162,39,.85), rgba(30,142,90,.75));"></div>
      </div>`;
    cc.appendChild(line);
  });
  chart.appendChild(cc);
  wrapper.appendChild(chart);

  return wrapper;
}

function section4() {
  const d = activeData();
  const dq5 = calcDQ5();
  const th = calcThomas();
  const dis = calcDIS();
  const integ = analyzeIntegration();

  const wrapper = document.createElement("div");

  const table = document.createElement("div");
  table.className = "card soft";
  table.innerHTML = `<div class="card-header soft"><div class="h3">Tabla de integración</div></div>`;
  const tc = document.createElement("div");
  tc.className = "card-content soft";
  tc.innerHTML = `
    <div class="notice">
      <div class="notice-title">Veredicto</div>
      <div class="notice-body">
        <strong>${integ.type}</strong>
        ${integ.requiresComment ? "<br>Se requiere comentario clínico de integración." : ""}
      </div>
    </div>
    <hr class="sep">
    <div class="grid-2" style="grid-template-columns: 1fr 1fr; gap: 10px;">
      <div class="notice">
        <div class="notice-title">DQ5 (Frecuencia)</div>
        <div class="notice-body">${dq5.pct}% · ${dq5.category}</div>
      </div>
      <div class="notice">
        <div class="notice-title">Thomas‑Stonell</div>
        <div class="notice-body">Severidad ${th.sevCat} · Frecuencia ${th.frecCat}</div>
      </div>
    </div>
    <div class="notice mt">
      <div class="notice-title">DIS (Impacto)</div>
      <div class="notice-body">${dis.pct}% · ${dis.cat}</div>
    </div>
  `;
  table.appendChild(tc);
  wrapper.appendChild(table);

  if (integ.requiresComment) {
    const req = document.createElement("div");
    req.className = "card soft mt";
    req.innerHTML = `<div class="card-header soft"><div class="h3">Comentario clínico de integración (obligatorio)</div></div>`;
    const rc = document.createElement("div");
    rc.className = "card-content soft";
    rc.appendChild(field("Comentario", textarea(d.comentarioIntegracion, 4, "Ej: condiciones contextuales, sesgos, adaptación familiar, etc.", v => updateActiveData({ comentarioIntegracion: v })), true));
    req.appendChild(rc);
    wrapper.appendChild(req);
  } else {
    const ok = document.createElement("div");
    ok.className = "notice mt";
    ok.innerHTML = `<div class="notice-title">Comentario</div><div class="notice-body">No requerido para este patrón. Si deseas, puedes registrar observaciones en Sección 0.</div>`;
    wrapper.appendChild(ok);
  }

  return wrapper;
}

function section5() {
  const prof = deriveProfile();
  const wrapper = document.createElement("div");

  const card = document.createElement("div");
  card.className = "notice";
  card.innerHTML = `<div class="notice-title">Perfil clínico resultante</div>
    <div class="notice-body"><strong>${prof.profile}</strong><br>${prof.reason}</div>`;
  wrapper.appendChild(card);

  const info = document.createElement("div");
  info.className = "notice mt";
  info.innerHTML = `<div class="notice-title">Transparencia</div>
    <div class="notice-body">La asignación del perfil se basa en reglas internas con ≥2 de 3 indicadores en rango alto para “alto impacto”, y predominio bajo para “baja frecuencia/bajo impacto”. Ajustable por juicio clínico.</div>`;
  wrapper.appendChild(info);

  return wrapper;
}

function section6() {
  const d = activeData();
  const wrapper = document.createElement("div");

  // Etiology selector
  const et = document.createElement("div");
  et.className = "card soft";
  et.innerHTML = `<div class="card-header soft"><div class="h3">Etiología orientativa (no médica)</div></div>`;
  const etc = document.createElement("div");
  etc.className = "card-content soft";
  etc.appendChild(field("Seleccione etiología", select([
    { value: "neuromotor", label: "Neuromotor" },
    { value: "sensorial", label: "Sensorial" },
    { value: "mixto", label: "Mixto" },
    { value: "evaluacion", label: "En evaluación" }
  ], d.etiologiaOrientativa, v => {
    updateActiveData({ etiologiaOrientativa: v });
    // regen default if no manual edits
    if (!d.diagnosisText || d.diagnosisText.trim() === "" || d._diagnosisAuto === true) {
      const text = generateDiagnosisText();
      updateActiveData({ diagnosisText: text, _diagnosisAuto: true });
    }
    render();
  })));
  et.appendChild(etc);
  wrapper.appendChild(et);

  // Diagnosis editor
  const diag = document.createElement("div");
  diag.className = "card soft mt";
  diag.innerHTML = `<div class="card-header soft">
      <div class="h3">Diagnóstico fonoaudiológico orientador</div>
      <div class="row gap">
        <button class="btn btn-ghost" id="btnAutoDiag">Regenerar</button>
        <button class="btn btn-secondary" id="btnCopyDiag">Copiar</button>
      </div>
    </div>`;
  const dc = document.createElement("div");
  dc.className = "card-content soft";

  // Initialize auto text if empty
  if (!d.diagnosisText || d.diagnosisText.trim() === "") {
    updateActiveData({ diagnosisText: generateDiagnosisText(), _diagnosisAuto: true });
  }

  const ta = textarea(d.diagnosisText, 10, "", v => updateActiveData({ diagnosisText: v, _diagnosisAuto: false }));
  dc.appendChild(ta);

  const foot = document.createElement("div");
  foot.className = "hint mt";
  foot.innerHTML = `Incluye la frase estándar sobre DQ5 (indicador continuo sin puntos de corte universales).`;
  dc.appendChild(foot);

  diag.appendChild(dc);
  wrapper.appendChild(diag);

  // hook buttons after render
  setTimeout(() => {
    const btnAuto = document.getElementById("btnAutoDiag");
    const btnCopy = document.getElementById("btnCopyDiag");
    if (btnAuto) btnAuto.onclick = () => {
      const text = generateDiagnosisText();
      updateActiveData({ diagnosisText: text, _diagnosisAuto: true });
      render();
    };
    if (btnCopy) btnCopy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(activeData().diagnosisText || "");
        toast("Diagnóstico copiado.");
      } catch {
        toast("No se pudo copiar (permiso).");
      }
    };
  }, 0);

  return wrapper;
}

function section7() {
  const d = activeData();
  const wrapper = document.createElement("div");

  const obj = document.createElement("div");
  obj.className = "notice";
  obj.innerHTML = `<div class="notice-title">Objetivo general</div><div class="notice-body">${config.templates.objective}</div>`;
  wrapper.appendChild(obj);

  const goals = document.createElement("div");
  goals.className = "card soft mt";
  goals.innerHTML = `<div class="card-header soft"><div class="h3">Objetivos específicos (seleccionables)</div></div>`;
  const gc = document.createElement("div");
  gc.className = "card-content soft";
  const keys = [
    ["selladoLabial", "Sellado labial"],
    ["aumentoDeglusion", "Aumento de deglución espontánea"],
    ["concienciaSensorial", "Conciencia sensorial oral"],
    ["manejoPostural", "Manejo postural / estabilidad proximal"],
    ["entrenamientoCuidadores", "Entrenamiento a cuidadores"]
  ];
  keys.forEach(([k, lab]) => {
    gc.appendChild(checkbox(lab, d.objetivosSeleccionados[k], v => {
      d.objetivosSeleccionados[k] = v;
      updateActiveData({ objetivosSeleccionados: d.objetivosSeleccionados });
    }));
  });
  goals.appendChild(gc);
  wrapper.appendChild(goals);

  const follow = document.createElement("div");
  follow.className = "card soft mt";
  follow.innerHTML = `<div class="card-header soft"><div class="h3">Seguimiento y derivación (orientación)</div></div>`;
  const fc = document.createElement("div");
  fc.className = "card-content soft";

  fc.appendChild(field("Reevaluación recomendada (semanas)", inputNumber(d.semanasReevaluacion, 1, 52, v => updateActiveData({ semanasReevaluacion: v }))));
  const hint = document.createElement("div");
  hint.className = "hint";
  hint.textContent = "Rango sugerido: 8–12 semanas (ajustable).";
  fc.appendChild(hint);

  const dis = calcDIS();
  const warn = document.createElement("div");
  warn.className = "notice mt";
  warn.innerHTML = `<div class="notice-title">Alerta orientativa</div>
    <div class="notice-body">${dis.cat === "Impacto severo" ? "DIS severo: considera interconsulta según foco (médica/dermatología/odontología) y juicio clínico." : "Sin alertas automáticas por DIS en este momento."}</div>`;
  fc.appendChild(warn);

  fc.appendChild(checkbox("Sugerir interconsulta médica", d.derivaciones.medico, v => { d.derivaciones.medico = v; updateActiveData({ derivaciones: d.derivaciones }); }));
  fc.appendChild(checkbox("Sugerir dermatología", d.derivaciones.dermatologia, v => { d.derivaciones.dermatologia = v; updateActiveData({ derivaciones: d.derivaciones }); }));
  fc.appendChild(checkbox("Sugerir odontología", d.derivaciones.odontologia, v => { d.derivaciones.odontologia = v; updateActiveData({ derivaciones: d.derivaciones }); }));

  follow.appendChild(fc);
  wrapper.appendChild(follow);

  const plan = document.createElement("div");
  plan.className = "card soft mt";
  plan.innerHTML = `<div class="card-header soft"><div class="h3">Plan / indicaciones adicionales (editable)</div></div>`;
  const pc = document.createElement("div");
  pc.className = "card-content soft";
  pc.appendChild(field("Texto libre", textarea(d.planLibre, 6, "Ej: estrategias, frecuencia de sesiones, educación a cuidadores, etc.", v => updateActiveData({ planLibre: v }))));
  plan.appendChild(pc);
  wrapper.appendChild(plan);

  return wrapper;
}

function section8() {
  const wrapper = document.createElement("div");
  const completion = computeCompletion();
  const done = completion.slice(0, 8).filter(Boolean).length;

  const review = document.createElement("div");
  review.className = "notice";
  review.innerHTML = `<div class="notice-title">Revisión final</div>
    <div class="notice-body">Completitud de secciones obligatorias: <strong>${done}/8</strong>. ${done < 8 ? "Puedes volver a secciones incompletas antes de exportar." : "Listo para exportar."}</div>`;
  wrapper.appendChild(review);

  // report preview
  const reportText = generateReportText();
  const rep = document.createElement("div");
  rep.className = "report mt";
  const pre = document.createElement("pre");
  pre.textContent = reportText;
  rep.appendChild(pre);

  const actions = document.createElement("div");
  actions.className = "report-actions";
  actions.innerHTML = `
    <button class="btn btn-secondary" id="btnCopyReport">Copiar informe</button>
    <button class="btn btn-primary" id="btnPrint">Exportar PDF (imprimir)</button>
    <button class="btn btn-ghost" id="btnExportJSON">Exportar JSON</button>
    <button class="btn btn-ghost" id="btnExportCSV">Exportar CSV (DIS)</button>
  `;
  rep.appendChild(actions);
  wrapper.appendChild(rep);

  // autosave snapshot with timestamp
  const snap = document.createElement("div");
  snap.className = "hint mt";
  snap.innerHTML = `Al exportar/guardar se mantiene un timestamp interno. Versión: <span class="kbd">${APP_VERSION}</span>`;
  wrapper.appendChild(snap);

  setTimeout(() => {
    const btnCopy = document.getElementById("btnCopyReport");
    const btnPrint = document.getElementById("btnPrint");
    const btnJSON = document.getElementById("btnExportJSON");
    const btnCSV = document.getElementById("btnExportCSV");

    if (btnCopy) btnCopy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(reportText);
        toast("Informe copiado.");
      } catch {
        toast("No se pudo copiar (permiso).");
      }
    };
    if (btnPrint) btnPrint.onclick = () => {
      window.print(); // user selects "Save as PDF"
    };
    if (btnJSON) btnJSON.onclick = () => {
      const data = activeCase().data;
      const name = (data.nombrePaciente || "paciente").replace(/\s+/g,"_");
      downloadText(`evaluacion_${name}_${(data.fechaEvaluacion||"fecha")}.json`, JSON.stringify(activeCase(), null, 2), "application/json");
    };
    if (btnCSV) btnCSV.onclick = () => {
      const d = activeData();
      const header = ["item","valor_0_10"];
      const lines = [header.join(",")];
      config.disItems.forEach((t,i) => {
        const v = safeNum(d.disItems?.[i], 0);
        lines.push(`"${t.replace(/"/g,'""')}",${v}`);
      });
      const name = (d.nombrePaciente || "paciente").replace(/\s+/g,"_");
      downloadText(`DIS_${name}_${(d.fechaEvaluacion||"fecha")}.csv`, lines.join("\n"), "text/csv");
    };
  }, 0);

  return wrapper;
}

// Navigation
function next() {
  if (!validateStep(currentStep)) {
    toast("Hay campos requeridos en esta sección.");
    return;
  }
  if (currentStep < 8) currentStep += 1;
  else currentStep = 8;
  render();
}
function prev() {
  if (currentStep > 0) currentStep -= 1;
  render();
}

// Case manager UI
function renderCaseSelect() {
  const ids = Object.keys(cases);
  // Sort by updatedAt desc
  ids.sort((a,b) => (cases[b].updatedAt || "") > (cases[a].updatedAt || "") ? 1 : -1);
  el.caseSelect.innerHTML = "";
  ids.forEach(id => {
    const c = cases[id];
    const opt = document.createElement("option");
    const name = (c.data.nombrePaciente || "NN").trim();
    const date = (c.data.fechaEvaluacion || "").trim();
    opt.value = id;
    opt.textContent = `${c.label} · ${name} · ${date}`;
    if (id === activeCaseId) opt.selected = true;
    el.caseSelect.appendChild(opt);
  });
}

// Events
el.btnPrev.addEventListener("click", prev);
el.btnNext.addEventListener("click", () => {
  if (currentStep === 8) {
    toast("Reporte listo. Puedes copiar/exportar desde esta sección.");
    return;
  }
  next();
});

el.caseSelect.addEventListener("change", e => setActiveCase(e.target.value));

el.btnNew.addEventListener("click", () => {
  const id = createNewCase("Nueva evaluación");
  setActiveCase(id);
  currentStep = 0;
  render();
  toast("Nueva evaluación creada.");
});
el.btnSave.addEventListener("click", () => {
  // already saved on change, but force timestamp update
  const c = activeCase();
  c.updatedAt = nowISO();
  c.data._updatedAt = nowISO();
  saveCases();
  renderCaseSelect();
  toast("Evaluación guardada localmente.");
});
el.btnDuplicate.addEventListener("click", () => {
  const id = duplicateCase(activeCaseId);
  setActiveCase(id);
  toast("Evaluación duplicada.");
});
el.btnDelete.addEventListener("click", () => {
  if (Object.keys(cases).length <= 1) {
    toast("Debe existir al menos una evaluación.");
    return;
  }
  if (confirm("¿Borrar la evaluación activa?")) {
    deleteCase(activeCaseId);
    toast("Evaluación borrada.");
  }
});
el.btnClearAll.addEventListener("click", () => {
  if (confirm("Esto borrará TODAS las evaluaciones y configuraciones locales. ¿Continuar?")) {
    localStorage.removeItem(KEY_CASES);
    localStorage.removeItem(KEY_ACTIVE);
    localStorage.removeItem(KEY_CONFIG);
    stopTimer();
    config = loadConfig();
    cases = loadCases();
    const id = createNewCase("Evaluación 1");
    setActiveCase(id);
    currentStep = 0;
    toast("Datos locales borrados.");
  }
});
el.btnDemo.addEventListener("click", () => {
  const id = createNewCase("Demo");
  setActiveCase(id);
  const d = activeData();
  // Fill demo values
  d.nombrePaciente = "J.P.";
  d.idFicha = "NN";
  d.edadAnios = "8";
  d.edadMeses = "0";
  d.diagnosticoBase = "Parálisis cerebral (referido)";
  d.contextoEvaluacion = "clinico";
  d.evaluador = "Equipo Fonoaudiología";
  d.observacionesGenerales = "Evaluación interna. Usuario sedente, sin ingesta.";
  d.intervalos = [1,0,0,1,0,0,0,1,0,0, 0,1,0,0,0,1,0,0,0,0];
  d.condicionesDQ5.vigilia = true;
  d.condicionesDQ5.sedente = true;
  d.condicionesDQ5.sinIngesta = true;
  d.patronObservado.escapeAnterior = true;
  d.patronObservado.bajaDeglusion = true;
  d.severidad = 4;
  d.frecuencia = 3;
  d.disItems = [7,8,5,4,3,6,7,6,5,7];
  d.etiologiaOrientativa = "neuromotor";
  d.semanasReevaluacion = 10;
  d.derivaciones.dermatologia = true;
  d.planLibre = "Entrenamiento de sellado labial + facilitación sensorial oral. Educación a cuidadores. Reevaluar en 10 semanas.";
  // Save and render
  updateActiveData(d);
  currentStep = 0;
  render();
  toast("Demo cargada.");
});

// Mode
el.modeCompleto.addEventListener("click", () => setMode("completo"));
el.modeRapido.addEventListener("click", () => setMode("rapido"));
function setMode(m) {
  mode = m;
  el.modeCompleto.setAttribute("aria-pressed", m === "completo");
  el.modeRapido.setAttribute("aria-pressed", m === "rapido");
  render();
}

// Config modal + tabs
el.btnConfig.addEventListener("click", () => openConfig());
el.configModal.addEventListener("click", e => {
  const close = e.target.getAttribute("data-close");
  if (close) closeConfig();
});
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.remove("active"));
  document.querySelectorAll(".tabpanel").forEach(x => x.classList.remove("active"));
  t.classList.add("active");
  const id = t.dataset.tab;
  document.getElementById("tab-" + id).classList.add("active");
}));

function openConfig() {
  // load into inputs
  renderDisConfig();
  el.dq5Low.value = config.ranges.dq5Low;
  el.dq5Mild.value = config.ranges.dq5Mild;
  el.dq5Mod.value = config.ranges.dq5Mod;
  el.disLow.value = config.ranges.disLow;
  el.disMod.value = config.ranges.disMod;
  el.tplObjective.value = config.templates.objective;
  el.tplMethod.value = config.templates.method;

  el.configModal.setAttribute("aria-hidden", "false");
}
function closeConfig() {
  el.configModal.setAttribute("aria-hidden", "true");
}
function renderDisConfig() {
  el.disConfigList.innerHTML = "";
  config.disItems.forEach((txt, idx) => {
    const row = document.createElement("div");
    row.className = "row gap mt";
    row.style.alignItems = "stretch";
    const i = document.createElement("input");
    i.className = "input";
    i.value = txt;
    i.addEventListener("input", e => {
      config.disItems[idx] = e.target.value;
      saveConfig();
    });
    const del = document.createElement("button");
    del.className = "btn btn-ghost";
    del.textContent = "Eliminar";
    del.addEventListener("click", () => {
      if (config.disItems.length <= 1) return;
      config.disItems.splice(idx, 1);
      saveConfig();
      // adjust active data arrays
      const d = activeData();
      const arr = (d.disItems || []).slice();
      arr.splice(idx, 1);
      updateActiveData({ disItems: arr });
      renderDisConfig();
      render();
    });
    row.appendChild(i);
    row.appendChild(del);
    el.disConfigList.appendChild(row);
  });
}

el.btnAddDisItem.addEventListener("click", () => {
  config.disItems.push("Nuevo ítem DIS");
  saveConfig();
  const d = activeData();
  const arr = (d.disItems || []).slice();
  arr.push(0);
  updateActiveData({ disItems: arr });
  renderDisConfig();
  render();
});
el.btnResetDis.addEventListener("click", () => {
  if (!confirm("¿Restaurar ítems DIS por defecto?")) return;
  config.disItems = DEFAULT_DIS_ITEMS.slice();
  saveConfig();
  const d = activeData();
  updateActiveData({ disItems: Array(config.disItems.length).fill(0) });
  renderDisConfig();
  render();
});

el.btnSaveRanges.addEventListener("click", () => {
  config.ranges.dq5Low = clamp(safeNum(el.dq5Low.value, DEFAULT_RANGES.dq5Low), 0, 100);
  config.ranges.dq5Mild = clamp(safeNum(el.dq5Mild.value, DEFAULT_RANGES.dq5Mild), 0, 100);
  config.ranges.dq5Mod = clamp(safeNum(el.dq5Mod.value, DEFAULT_RANGES.dq5Mod), 0, 100);
  config.ranges.disLow = clamp(safeNum(el.disLow.value, DEFAULT_RANGES.disLow), 0, 100);
  config.ranges.disMod = clamp(safeNum(el.disMod.value, DEFAULT_RANGES.disMod), 0, 100);
  saveConfig();
  toast("Rangos guardados.");
  render();
});

el.btnSaveTemplates.addEventListener("click", () => {
  config.templates.objective = (el.tplObjective.value || DEFAULT_TEMPLATES.objective).trim();
  config.templates.method = (el.tplMethod.value || DEFAULT_TEMPLATES.method).trim();
  saveConfig();
  toast("Plantillas guardadas.");
  render();
});
el.btnResetTemplates.addEventListener("click", () => {
  if (!confirm("¿Restaurar plantillas por defecto?")) return;
  config.templates = { ...DEFAULT_TEMPLATES };
  saveConfig();
  toast("Plantillas restauradas.");
  openConfig();
  render();
});

// Initial render
render();
setMode("completo");

// Prevent timer leak on navigation
window.addEventListener("beforeunload", () => stopTimer());
