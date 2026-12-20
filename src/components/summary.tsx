"use client";

import { animate, stagger } from "animejs";
import { useEffect, useRef } from "react";
import { RANGE_INFO, RANGE_ORDER, fmt, type Dataset, type RangeKey } from "@/lib/glucose";
import { reducedMotion } from "@/lib/motion";
import { Ticker } from "./ui";

const R = 70;
const C = 2 * Math.PI * R;

/** Anillo de tiempo en rango: el arco se dibuja hasta el porcentaje. */
function TirRing({ tir }: { tir: number | null }) {
  const arc = useRef<SVGCircleElement>(null);
  const target = tir == null ? C : C * (1 - tir / 100);
  useEffect(() => {
    const el = arc.current;
    if (!el) return;
    if (reducedMotion()) {
      el.style.strokeDashoffset = `${target}`;
      return;
    }
    const a = animate(el, { strokeDashoffset: [C, target], duration: 1400, delay: 200, ease: "out(4)" });
    return () => {
      a.pause();
    };
  }, [target]);
  return (
    <div className="relative mx-auto size-44 shrink-0 sm:size-48">
      <svg viewBox="0 0 180 180" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="90" cy="90" r={R} fill="none" stroke="var(--color-surface-2)" strokeWidth="16" />
        {/* Meta del 70 %: una marca fina sobre el anillo. */}
        <circle
          cx="90"
          cy="90"
          r={R}
          fill="none"
          stroke="var(--color-fg)"
          strokeWidth="18"
          strokeDasharray={`2 ${C - 2}`}
          strokeDashoffset={-C * 0.7}
          opacity="0.55"
        />
        <circle
          ref={arc}
          cx="90"
          cy="90"
          r={R}
          fill="none"
          stroke="var(--color-in-range)"
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={target}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <p className="font-display text-4xl leading-none font-bold sm:text-5xl">{tir == null ? "—" : <Ticker value={tir} suffix=" %" delay={200} />}</p>
        <p className="mt-1 text-xs font-semibold text-muted">en rango</p>
        <p className="text-[11px] text-muted">meta: 70 % o más</p>
      </div>
    </div>
  );
}

/** Barra apilada de los cinco rangos; los segmentos crecen en orden. */
function RangeBar({ ranges }: { ranges: Partial<Record<RangeKey, number>> }) {
  const box = useRef<HTMLDivElement>(null);
  const keys = RANGE_ORDER.filter((k) => ranges[k] != null);
  useEffect(() => {
    const el = box.current;
    if (!el || reducedMotion()) return;
    const segs = el.querySelectorAll<HTMLElement>("[data-seg]");
    const a = animate(segs, { scaleX: [0, 1], duration: 650, ease: "out(3)", delay: stagger(140, { start: 500 }) });
    return () => {
      a.pause();
    };
  }, [ranges]);
  return (
    <div ref={box} className="w-full">
      <div className="flex h-5 w-full overflow-hidden rounded-full bg-surface-2" role="img" aria-label="Tiempo en cada rango">
        {keys.map((k) => (
          <div
            key={k}
            data-seg
            className="h-full origin-left border-r-2 border-surface last:border-r-0"
            style={{ width: `${ranges[k]}%`, background: RANGE_INFO[k].color }}
          />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-5">
        {[...keys].reverse().map((k) => (
          <li key={k} className="flex items-center gap-2">
            <span className="size-3 shrink-0 rounded-sm" style={{ background: RANGE_INFO[k].color }} />
            <span className="min-w-0">
              <span className="font-semibold">{RANGE_INFO[k].label}</span>{" "}
              <span className="font-semibold tabular">{fmt(ranges[k] ?? 0, ranges[k]! < 10 ? 1 : 0)} %</span>
              <span className="block text-xs text-muted">{RANGE_INFO[k].span} mg/dL</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Metric({ label, value, digits = 0, suffix = "", goal, delay }: { label: string; value: number | null; digits?: number; suffix?: string; goal: string; delay: number }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4" data-metric>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold sm:text-3xl">{value == null ? "—" : <Ticker value={value} digits={digits} suffix={suffix} delay={delay} />}</p>
      <p className="mt-1 text-xs text-muted">{goal}</p>
    </div>
  );
}

export function Summary({ ds }: { ds: Dataset }) {
  const s = ds.summary;
  const tbr = s.ranges.veryLow != null || s.ranges.low != null ? (s.ranges.veryLow ?? 0) + (s.ranges.low ?? 0) : null;
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!grid.current || reducedMotion()) return;
    const a = animate(grid.current.querySelectorAll("[data-metric]"), { opacity: [0, 1], y: [12, 0], duration: 600, ease: "out(3)", delay: stagger(80, { start: 300 }) });
    return () => {
      a.pause();
    };
  }, [ds]);
  return (
    <section className="card p-5 sm:p-6" aria-labelledby="resumen">
      <h2 id="resumen" className="sr-only">
        Resumen
      </h2>
      <div className="flex flex-col items-center gap-6 md:flex-row md:items-center">
        <TirRing tir={s.ranges.inRange != null ? Math.round(s.ranges.inRange) : null} />
        <div className="w-full min-w-0 flex-1">
          <RangeBar ranges={s.ranges} />
          <div ref={grid} className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Metric label="Glucosa media" value={s.mbg} suffix=" mg/dL" goal="Promedio del período" delay={300} />
            <Metric label="GMI" value={s.gmi} digits={1} suffix=" %" goal="Estimado de A1c, meta < 7 %" delay={380} />
            <Metric label="Variabilidad (CV)" value={s.cv} suffix=" %" goal="Meta: 36 % o menos" delay={460} />
            <Metric label="Tiempo bajo 70" value={tbr} digits={1} suffix=" %" goal="Meta: menos de 4 %" delay={540} />
          </div>
        </div>
      </div>
    </section>
  );
}
