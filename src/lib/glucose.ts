import demoJson from "@/data/demo.json";

/** Rangos del consenso internacional de tiempo en rango (mg/dL). */
export const RANGES = {
  veryLow: 54,
  low: 70,
  high: 180,
  veryHigh: 250,
} as const;

export type RangeKey = "veryLow" | "low" | "inRange" | "high" | "veryHigh";

export const RANGE_INFO: Record<RangeKey, { label: string; span: string; color: string }> = {
  veryLow: { label: "Muy bajo", span: "< 54", color: "#9b1c31" },
  low: { label: "Bajo", span: "54–69", color: "#f28b8e" },
  inRange: { label: "En rango", span: "70–180", color: "#0f7a5c" },
  high: { label: "Alto", span: "181–250", color: "#e9a813" },
  veryHigh: { label: "Muy alto", span: "> 250", color: "#c4540a" },
};

export const RANGE_ORDER: RangeKey[] = ["veryLow", "low", "inRange", "high", "veryHigh"];

export function rangeOf(v: number): RangeKey {
  if (v < RANGES.veryLow) return "veryLow";
  if (v < RANGES.low) return "low";
  if (v <= RANGES.high) return "inRange";
  if (v <= RANGES.veryHigh) return "high";
  return "veryHigh";
}

export type DayStat = {
  date: string; // AAAA-MM-DD
  dow: number; // 0 domingo
  tir: number;
  average: number;
  max: number;
  min: number;
  /** Lecturas cada 5 minutos, solo en los datos de ejemplo. */
  values?: number[];
};

export type AgpPoint = { minute: number; p5: number; p25: number; p50: number; p75: number; p95: number };

export type Summary = {
  gmi: number | null;
  mbg: number | null;
  cv: number | null;
  /** Porcentajes por rango; los del PDF pueden venir incompletos. */
  ranges: Partial<Record<RangeKey, number>>;
};

export type Dataset = {
  source: "demo" | "pdf";
  label: string;
  start: string | null;
  end: string | null;
  summary: Summary;
  days: DayStat[];
  agp: AgpPoint[] | null;
  /** Promedio por hora de cada día, para el mapa de calor. */
  hourly: number[][] | null;
  events: { day: number; meals: number[]; snack: number | null }[] | null;
  doses: { basal: number; breakfast: number; lunch: number; dinner: number } | null;
};

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function percentile(sorted: number[], p: number) {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

type DemoJson = {
  patient: string;
  start: string;
  end: string;
  doses: { basal: number; breakfast: number; lunch: number; dinner: number };
  days: { date: string; dow: number; values: number[] }[];
  events: { day: number; meals: number[]; snack: number | null }[];
};

/** Calcula todas las métricas desde las lecturas del sensor. */
export function fromReadings(src: DemoJson): Dataset {
  const all = src.days.flatMap((d) => d.values);
  const m = mean(all);
  const sd = Math.sqrt(mean(all.map((v) => (v - m) ** 2)));
  const ranges: Partial<Record<RangeKey, number>> = {};
  for (const k of RANGE_ORDER) ranges[k] = (100 * all.filter((v) => rangeOf(v) === k).length) / all.length;

  const days: DayStat[] = src.days.map((d) => ({
    date: d.date,
    dow: d.dow,
    tir: Math.round((100 * d.values.filter((v) => v >= RANGES.low && v <= RANGES.high).length) / d.values.length),
    average: Math.round(mean(d.values)),
    max: Math.max(...d.values),
    min: Math.min(...d.values),
    values: d.values,
  }));

  // Perfil AGP: percentiles por franja de 30 minutos, con un suavizado corto.
  const perSlot = 6; // 6 lecturas de 5 minutos = 30 minutos
  const slots = 288 / perSlot;
  const raw: AgpPoint[] = [];
  for (let s = 0; s < slots; s++) {
    const vals: number[] = [];
    for (const d of src.days) for (let j = 0; j < perSlot; j++) vals.push(d.values[s * perSlot + j]);
    vals.sort((a, b) => a - b);
    raw.push({ minute: s * 30 + 15, p5: percentile(vals, 0.05), p25: percentile(vals, 0.25), p50: percentile(vals, 0.5), p75: percentile(vals, 0.75), p95: percentile(vals, 0.95) });
  }
  const keys = ["p5", "p25", "p50", "p75", "p95"] as const;
  const agp = raw.map((pt, i) => {
    const prev = raw[(i - 1 + slots) % slots];
    const next = raw[(i + 1) % slots];
    const out = { ...pt };
    for (const k of keys) out[k] = Math.round((prev[k] + 2 * pt[k] + next[k]) / 4);
    return out;
  });

  const hourly = src.days.map((d) => Array.from({ length: 24 }, (_, h) => Math.round(mean(d.values.slice(h * 12, h * 12 + 12)))));

  return {
    source: "demo",
    label: src.patient,
    start: src.start,
    end: src.end,
    summary: { gmi: Math.round((3.31 + 0.02392 * m) * 10) / 10, mbg: Math.round(m), cv: Math.round((100 * sd) / m), ranges },
    days,
    agp,
    hourly,
    events: src.events,
    doses: src.doses,
  };
}

export const demoDataset: Dataset = fromReadings(demoJson as DemoJson);

/* ------------------------------------------------------------------ */
/* Patrones                                                            */
/* ------------------------------------------------------------------ */

export type Patterns = {
  weekend: { weekday: number; weekend: number; difference: number; significant: boolean } | null;
  streaks: { start: number; end: number; avgTir: number }[];
  trend: { first: number; last: number; change: number; label: "mejora" | "empeora" | "estable" } | null;
  nightLows: { days: number[] } | null;
};

export function detectPatterns(ds: Dataset): Patterns {
  const avg = (xs: DayStat[]) => (xs.length ? mean(xs.map((d) => d.tir)) : 0);
  const known = ds.days.filter((d) => d.dow >= 0);
  const wk = known.filter((d) => d.dow !== 0 && d.dow !== 6);
  const we = known.filter((d) => d.dow === 0 || d.dow === 6);
  const weekend =
    wk.length && we.length
      ? { weekday: avg(wk), weekend: avg(we), difference: Math.abs(avg(wk) - avg(we)), significant: Math.abs(avg(wk) - avg(we)) > 10 }
      : null;

  // Rachas de 3 días o más con tiempo en rango bajo 50 %.
  const streaks: Patterns["streaks"] = [];
  let s = -1;
  ds.days.forEach((d, i) => {
    if (d.tir < 50) {
      if (s < 0) s = i;
    } else {
      if (s >= 0 && i - s >= 3) streaks.push({ start: s, end: i - 1, avgTir: avg(ds.days.slice(s, i)) });
      s = -1;
    }
  });
  if (s >= 0 && ds.days.length - s >= 3) streaks.push({ start: s, end: ds.days.length - 1, avgTir: avg(ds.days.slice(s)) });

  let trend: Patterns["trend"] = null;
  if (ds.days.length >= 14) {
    const first = avg(ds.days.slice(0, 7));
    const last = avg(ds.days.slice(-7));
    const change = last - first;
    trend = { first, last, change, label: change > 5 ? "mejora" : change < -5 ? "empeora" : "estable" };
  }

  // Madrugadas con bajas (00:00 a 06:00), solo con lecturas.
  let nightLows: Patterns["nightLows"] = null;
  if (ds.days.some((d) => d.values)) {
    const days = ds.days.flatMap((d, i) => (d.values && d.values.slice(0, 72).some((v) => v < RANGES.low) ? [i] : []));
    nightLows = { days };
  }

  return { weekend, streaks, trend, nightLows };
}

/* ------------------------------------------------------------------ */
/* Calculadora de factor de corrección                                 */
/* ------------------------------------------------------------------ */

/**
 * Reglas generales publicadas (1500, 1700 y 1800 divididas por la dosis diaria total).
 * Son estimaciones educativas: el valor real lo define el equipo médico.
 */
export function correctionRules(tdd: number) {
  if (!(tdd > 0)) return null;
  return { r1500: Math.round(1500 / tdd), r1700: Math.round(1700 / tdd), r1800: Math.round(1800 / tdd) };
}

/** Observaciones para conversar con el médico, a partir de las métricas. */
export function talkingPoints(s: Summary): string[] {
  const out: string[] = [];
  const tir = s.ranges.inRange;
  if (tir != null) out.push(tir >= 70 ? `El tiempo en rango es de ${fmt(tir)} %, dentro de la meta de 70 % o más.` : `El tiempo en rango es de ${fmt(tir)} %, por debajo de la meta de 70 %.`);
  const tbr = (s.ranges.veryLow ?? 0) + (s.ranges.low ?? 0);
  const tar = (s.ranges.high ?? 0) + (s.ranges.veryHigh ?? 0);
  if (s.cv != null && s.cv > 36) out.push(`La variabilidad es alta (CV de ${s.cv} %, la meta es 36 % o menos).`);
  else if (s.cv != null) out.push(`La variabilidad está dentro de la meta (CV de ${s.cv} %, meta de 36 % o menos).`);
  if (tbr > 4) out.push(`El tiempo bajo 70 mg/dL es de ${fmt(tbr, 1)} %, por encima de la meta de menos de 4 %.`);
  else if (tbr > 0) out.push(`El tiempo bajo 70 mg/dL es de ${fmt(tbr, 1)} %, dentro de la meta de menos de 4 %.`);
  if (tar > 25) out.push(`El tiempo sobre 180 mg/dL es de ${fmt(tar, 1)} %, por encima de la meta de menos de 25 %.`);
  return out;
}

/* ------------------------------------------------------------------ */
/* Lectura del reporte AGP de Linx en PDF                              */
/* ------------------------------------------------------------------ */

const MONTHS: Record<string, number> = { Ene: 0, Feb: 1, Mar: 2, Abr: 3, May: 4, Jun: 5, Jul: 6, Ago: 7, Sep: 8, Oct: 9, Nov: 10, Dic: 11 };
const DAYS_ES: Record<string, number> = { Lun: 1, Mar: 2, Mié: 3, Mie: 3, Jue: 4, Vie: 5, Sáb: 6, Sab: 6, Dom: 0 };

/** Convierte el texto de un reporte AGP de Linx en un conjunto de datos. */
export function fromLinxText(text: string, year = new Date().getFullYear()): Dataset {
  const num = (re: RegExp[]) => {
    for (const r of re) {
      const m = text.match(r);
      if (m) return parseFloat(m[1]);
    }
    return null;
  };
  const gmi = num([/GMI\s+\d+\s+mmol\/mol\s+(\d+\.?\d*)\s*%/i, /GMI.*?(\d+\.?\d*)\s*%/i]);
  const mbg = num([/MBG\s+(\d+)\s*mg\/dL/i, /Promedio.*?(\d+)\s*mg\/dL/i]);
  const cv = num([/GV\s*\(?\s*CV\s*%?\)?\s+(\d+)\s*%/i, /CV\s*%?\s*[:\s]+(\d+)\s*%/i, /variabilidad.*?(\d+)\s*%/i]);
  const tir = num([/Normal\s+TIR\s+(\d+)\s*%/i, /70\s*-\s*180.*?TIR\s+(\d+)\s*%/i, /TIR\s+(\d+)\s*%/i]);
  const tar = num([/Alto\s+\d+\s*%\s+TAR\s+(\d+)\s*%/i, /TAR\s+(\d+)\s*%/i]);
  const tbr = num([/Bajo\s+\d+\s*%\s+TBR\s+(\d+)\s*%/i, /TBR\s+(\d+)\s*%/i]);

  const days: DayStat[] = [];
  const re =
    /((?:Ene|Feb|Mar|Abr|May|Jun|Jul|Ago|Sep|Oct|Nov|Dic)\s+\d{1,2})\s+(\S{3,4}?)\.?\s+TIR:\s*(\d+)\s*%\s+Prom\.?:\s*(\d+)\s+Máx\.?:\s*(\d+)\s+Mín\.?:\s*(\d+)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const [mon, dd] = m[1].split(/\s+/);
    const month = MONTHS[mon.slice(0, 1).toUpperCase() + mon.slice(1, 3).toLowerCase()];
    const date = month !== undefined ? `${year}-${String(month + 1).padStart(2, "0")}-${String(+dd).padStart(2, "0")}` : m[1];
    const dowKey = m[2].replace(".", "");
    const dow = DAYS_ES[dowKey.slice(0, 1).toUpperCase() + dowKey.slice(1).toLowerCase()] ?? -1;
    days.push({ date, dow, tir: +m[3], average: +m[4], max: +m[5], min: +m[6] });
  }
  // Formato con espacios irregulares: se busca sin el día de la semana.
  if (!days.length) {
    const loose = /((?:Ene|Feb|Mar|Abr|May|Jun|Jul|Ago|Sep|Oct|Nov|Dic)\s+\d{1,2}).*?TIR:\s*(\d+)\s*%.*?Prom\.?:?\s*(\d+).*?Máx\.?:?\s*(\d+).*?Mín\.?:?\s*(\d+)/gi;
    while ((m = loose.exec(text)) !== null) {
      const [mon, dd] = m[1].split(/\s+/);
      const month = MONTHS[mon.slice(0, 1).toUpperCase() + mon.slice(1, 3).toLowerCase()];
      const date = month !== undefined ? `${year}-${String(month + 1).padStart(2, "0")}-${String(+dd).padStart(2, "0")}` : m[1];
      const dow = month !== undefined ? new Date(`${date}T12:00:00`).getDay() : -1;
      days.push({ date, dow, tir: +m[2], average: +m[3], max: +m[4], min: +m[5] });
    }
  }

  const ranges: Partial<Record<RangeKey, number>> = {};
  if (tir != null) ranges.inRange = tir;
  if (tbr != null) ranges.low = tbr;
  if (tar != null) ranges.high = tar;

  return {
    source: "pdf",
    label: "Tu reporte",
    start: days[0]?.date ?? null,
    end: days[days.length - 1]?.date ?? null,
    summary: { gmi, mbg, cv, ranges },
    days,
    agp: null,
    hourly: null,
    events: null,
    doses: null,
  };
}

type PdfJs = {
  getDocument: (data: ArrayBuffer) => { promise: Promise<PdfDoc> };
  GlobalWorkerOptions: { workerSrc: string };
};
type PdfDoc = { numPages: number; getPage: (n: number) => Promise<PdfPage> };
type PdfPage = { getTextContent: () => Promise<{ items: { str: string; transform: number[] }[] }> };

const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js";
const PDFJS_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";

/** PDF.js se carga solo cuando alguien sube un reporte. */
function loadPdfJs(): Promise<PdfJs> {
  const w = window as unknown as { pdfjsLib?: PdfJs };
  if (w.pdfjsLib) return Promise.resolve(w.pdfjsLib);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = PDFJS;
    s.async = true;
    s.onload = () => {
      if (!w.pdfjsLib) return reject(new Error("PDF.js no cargó"));
      w.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
      resolve(w.pdfjsLib);
    };
    s.onerror = () => reject(new Error("PDF.js no cargó"));
    document.head.appendChild(s);
  });
}

/** Lee el PDF en el navegador; el archivo nunca sale del equipo. */
export async function readLinxPdf(file: File, onProgress?: (p: number) => void): Promise<Dataset> {
  const pdfjs = await loadPdfJs();
  const pdf = await pdfjs.getDocument(await file.arrayBuffer()).promise;
  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const items = [...content.items].sort((a, b) => {
      const dy = Math.abs(a.transform[5] - b.transform[5]);
      return dy > 5 ? b.transform[5] - a.transform[5] : a.transform[4] - b.transform[4];
    });
    text += items.map((it) => it.str).join(" ") + "\n\n";
    onProgress?.(Math.round((i / pdf.numPages) * 100));
  }
  const yearMatch = text.match(/20\d{2}/);
  return fromLinxText(text, yearMatch ? +yearMatch[0] : undefined);
}

/* ------------------------------------------------------------------ */
/* Formatos                                                            */
/* ------------------------------------------------------------------ */

const DOW = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MON = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function shortDate(iso: string) {
  const [, mm, dd] = iso.split("-");
  return `${+dd} ${MON[+mm - 1] ?? mm}`;
}

export function dowName(dow: number) {
  return DOW[dow] ?? "";
}

export function clock(minute: number) {
  const m = Math.round(minute) % 1440;
  const h = Math.floor(m / 60);
  const suffix = h < 12 ? "a. m." : "p. m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m % 60).padStart(2, "0")} ${suffix}`;
}

export const fmt = (n: number, digits = 0) => n.toLocaleString("es-CR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
