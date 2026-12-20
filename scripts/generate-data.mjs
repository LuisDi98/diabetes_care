/**
 * Genera 30 días de lecturas de un sensor ficticio (una cada 5 minutos).
 * La semilla es fija: la demo se ve igual en cada visita. Ningún dato sale de un reporte real.
 * Uso: node scripts/generate-data.mjs
 */
import { writeFileSync, mkdirSync } from "node:fs";

let seed = 20261101;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const gauss = () => {
  let u = 0;
  let v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const DAYS = 30;
const PER_DAY = 288; // cada 5 minutos
const START = new Date(Date.UTC(2026, 9, 26)); // 26 de octubre de 2026, lunes

/** Curva de una comida: sube en ~45 min y baja en ~2,5 h. */
const meal = (t, at, peak) => {
  const d = t - at;
  if (d < 0 || d > 240) return 0;
  return peak * (d / 50) * Math.exp(1 - d / 50);
};

const days = [];
const events = [];
let drift = 0;
for (let d = 0; d < DAYS; d++) {
  const date = new Date(START.getTime() + d * 86400000);
  const dow = date.getUTCDay();
  const weekend = dow === 0 || dow === 6;
  const sick = d >= 17 && d <= 19; // tres días difíciles seguidos (un resfrío)
  const base = 116 + gauss() * 12 + (sick ? 80 : 0);
  const lowNight = !sick && rand() < 0.36; // algunas madrugadas bajan
  const lowAfternoon = !sick && rand() < 0.24; // alguna baja después del ejercicio
  const bf = 7 * 60 + (weekend ? 90 : 0) + gauss() * 20;
  const lu = 12 * 60 + 30 + gauss() * 25;
  const di = 19 * 60 + 30 + (weekend ? 45 : 0) + gauss() * 30;
  const k = weekend ? 1.7 : 1;
  const peaks = [(105 + gauss() * 20) * k, (85 + gauss() * 20) * k, (115 + gauss() * 25) * k];
  const snack = weekend && rand() < 0.7 ? 16 * 60 + gauss() * 40 : null;
  events.push({ day: d, meals: [Math.round(bf), Math.round(lu), Math.round(di)], snack: snack ? Math.round(snack) : null });

  const values = [];
  for (let i = 0; i < PER_DAY; i++) {
    const t = i * 5;
    let g = base;
    // Fenómeno del alba: sube entre las 4:00 y las 8:00.
    g += 22 * Math.max(0, Math.sin(((t - 240) / 240) * Math.PI)) * (t >= 240 && t <= 480 ? 1 : 0);
    if (lowNight) g -= 84 * Math.exp(-(((t - 180) / 80) ** 2));
    if (lowAfternoon) g -= 80 * Math.exp(-(((t - 17 * 60) / 50) ** 2));
    g += meal(t, bf, peaks[0]) + meal(t, lu, peaks[1]) + meal(t, di, peaks[2]);
    if (snack) g += meal(t, snack, 45);
    drift = drift * 0.97 + gauss() * 3.2;
    g += drift + gauss() * 3;
    const soft = g < 65 ? 65 - (65 - g) * 0.55 : g; // las bajas se frenan como en un sensor real
    values.push(Math.round(Math.min(380, Math.max(40, soft))));
  }
  days.push({ date: date.toISOString().slice(0, 10), dow, values });
}

const out = {
  patient: "Paciente demo",
  sensor: "Sensor de ejemplo, lectura cada 5 minutos",
  start: days[0].date,
  end: days[days.length - 1].date,
  // Dosis diarias del caso de ejemplo para la calculadora (no son una recomendación).
  doses: { basal: 22, breakfast: 14, lunch: 10, dinner: 10 },
  days,
  events,
};

mkdirSync("src/data", { recursive: true });
writeFileSync("src/data/demo.json", JSON.stringify(out));

// Resumen para revisar que los números caigan donde se busca.
const all = days.flatMap((x) => x.values);
const mean = all.reduce((a, b) => a + b, 0) / all.length;
const sd = Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / all.length);
const pct = (f) => (100 * all.filter(f).length) / all.length;
const tirOf = (vals) => (100 * vals.filter((v) => v >= 70 && v <= 180).length) / vals.length;
const wk = days.filter((x) => x.dow !== 0 && x.dow !== 6).flatMap((x) => x.values);
const we = days.filter((x) => x.dow === 0 || x.dow === 6).flatMap((x) => x.values);
console.log({
  mean: mean.toFixed(1),
  cv: ((100 * sd) / mean).toFixed(1),
  gmi: (3.31 + 0.02392 * mean).toFixed(2),
  veryLow: pct((v) => v < 54).toFixed(1),
  low: pct((v) => v >= 54 && v < 70).toFixed(1),
  tir: pct((v) => v >= 70 && v <= 180).toFixed(1),
  high: pct((v) => v > 180 && v <= 250).toFixed(1),
  veryHigh: pct((v) => v > 250).toFixed(1),
  weekdayTir: tirOf(wk).toFixed(1),
  weekendTir: tirOf(we).toFixed(1),
  daysUnder50: days.filter((x) => tirOf(x.values) < 50).length,
});
