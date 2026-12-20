"use client";

import { animate, stagger } from "animejs";
import { useEffect, useRef } from "react";
import { fmt, shortDate, type DayStat, type Patterns } from "@/lib/glucose";
import { reducedMotion } from "@/lib/motion";

type Card = { id: string; tone: "warn" | "ok" | "info"; title: string; body: string; days: number[] };

export function buildPatternCards(p: Patterns, days: DayStat[]): Card[] {
  const cards: Card[] = [];
  if (p.nightLows && p.nightLows.days.length) {
    cards.push({
      id: "night",
      tone: "warn",
      title: `Bajas de madrugada en ${p.nightLows.days.length} noches`,
      body: "Hubo lecturas bajo 70 entre la medianoche y las 6:00. Es un patrón para revisar con el equipo médico, por ejemplo la dosis basal o la cena.",
      days: p.nightLows.days,
    });
  }
  if (p.weekend) {
    const we = days.flatMap((d, i) => (d.dow === 0 || d.dow === 6 ? [i] : []));
    cards.push({
      id: "weekend",
      tone: p.weekend.significant ? "warn" : "ok",
      title: p.weekend.significant ? `Los fines de semana bajan ${fmt(p.weekend.difference)} puntos` : "Semana y fin de semana parejos",
      body: `Tiempo en rango promedio: ${fmt(p.weekend.weekday)} % entre semana y ${fmt(p.weekend.weekend)} % los fines de semana.`,
      days: we,
    });
  }
  for (const s of p.streaks) {
    const ids = Array.from({ length: s.end - s.start + 1 }, (_, k) => s.start + k);
    cards.push({
      id: `streak-${s.start}`,
      tone: "warn",
      title: `${ids.length} días seguidos bajo 50 % en rango`,
      body: `Del ${shortDate(days[s.start].date)} al ${shortDate(days[s.end].date)}, con ${fmt(s.avgTir)} % en rango en promedio. Puede coincidir con una enfermedad o un cambio de rutina.`,
      days: ids,
    });
  }
  if (p.trend) {
    const last = days.length;
    cards.push({
      id: "trend",
      tone: p.trend.label === "empeora" ? "warn" : p.trend.label === "mejora" ? "ok" : "info",
      title: p.trend.label === "mejora" ? "La última semana mejoró" : p.trend.label === "empeora" ? "La última semana empeoró" : "Tendencia estable",
      body: `Primera semana: ${fmt(p.trend.first)} % en rango. Última semana: ${fmt(p.trend.last)} %.`,
      days: [...Array.from({ length: 7 }, (_, k) => k), ...Array.from({ length: 7 }, (_, k) => last - 7 + k)],
    });
  }
  return cards;
}

const TONE = {
  warn: "border-l-[#c4540a]",
  ok: "border-l-[#0f7a5c]",
  info: "border-l-accent",
};
const TONE_LABEL = { warn: "Para revisar", ok: "Bien", info: "Dato" };

export function PatternCards({ cards, active, onSelect }: { cards: Card[]; active: string | null; onSelect: (c: Card | null) => void }) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!list.current || reducedMotion()) return;
    const a = animate(list.current.children, { opacity: [0, 1], x: [-14, 0], duration: 550, ease: "out(3)", delay: stagger(90) });
    return () => {
      a.pause();
    };
  }, [cards]);
  if (!cards.length) return <p className="text-sm text-muted">No hay suficientes días para buscar patrones.</p>;
  return (
    <ul ref={list} className="grid gap-3 md:grid-cols-2">
      {cards.map((c) => {
        const on = active === c.id;
        return (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onSelect(on ? null : c)}
              aria-pressed={on}
              className={`h-full w-full rounded-xl border border-line border-l-4 bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${TONE[c.tone]} ${on ? "ring-2 ring-accent" : ""}`}
            >
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">{TONE_LABEL[c.tone]}</span>
              <span className="mt-1 block font-semibold">{c.title}</span>
              <span className="mt-1 block text-sm text-muted">{c.body}</span>
              <span className="mt-2 block text-xs font-medium text-accent">{on ? "Quitar resaltado" : "Ver estos días en el mapa"}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
