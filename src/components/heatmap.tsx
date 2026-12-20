"use client";

import { animate, stagger } from "animejs";
import { useEffect, useRef, useState } from "react";
import { RANGE_INFO, RANGE_ORDER, dowName, rangeOf, shortDate, type DayStat } from "@/lib/glucose";
import { useInView } from "@/lib/use-in-view";
import { reducedMotion } from "@/lib/motion";

type Props = {
  days: DayStat[];
  hourly: number[][];
  highlight: number[];
  onOpenDay: (day: number, minute: number) => void;
};

/** 30 días por 24 horas: cada celda toma el color del rango de su promedio. */
export function Heatmap({ days, hourly, highlight, onOpenDay }: Props) {
  const [box, seen] = useInView<HTMLDivElement>();
  const grid = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ d: number; h: number } | null>(null);

  useEffect(() => {
    const el = grid.current;
    if (!el || reducedMotion()) return;
    const cells = el.querySelectorAll<HTMLElement>("[data-cell]");
    if (!seen) {
      cells.forEach((c) => (c.style.opacity = "0"));
      return;
    }
    const a = animate(cells, {
      opacity: [0, 1],
      scale: [0.2, 1],
      duration: 500,
      ease: "out(3)",
      delay: stagger(9, { grid: [24, days.length], from: "center" }),
    });
    return () => {
      a.pause();
    };
  }, [seen, days.length]);

  // Al resaltar días desde un patrón, esas filas laten una vez.
  useEffect(() => {
    const el = grid.current;
    if (!el || !highlight.length || reducedMotion()) return;
    const rows = highlight.map((i) => el.querySelector<HTMLElement>(`[data-row="${i}"]`)).filter(Boolean) as HTMLElement[];
    const a = animate(rows, { scale: [1, 1.04, 1], duration: 600, ease: "out(3)", delay: stagger(40) });
    return () => {
      a.pause();
    };
  }, [highlight]);

  const hl = new Set(highlight);
  return (
    <div ref={box}>
      <div className="flex gap-2">
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="min-w-[520px]">
            <div className="mb-1 grid grid-cols-[64px_repeat(24,minmax(0,1fr))] gap-[3px] text-[10px] text-muted">
              <span />
              {Array.from({ length: 24 }, (_, h) => (
                <span key={h} className="text-center tabular">
                  {h % 3 === 0 ? h : ""}
                </span>
              ))}
            </div>
            <div ref={grid} className="flex flex-col gap-[3px]" onPointerLeave={() => setTip(null)}>
              {hourly.map((row, d) => (
                <div
                  key={days[d].date}
                  data-row={d}
                  className={`grid grid-cols-[64px_repeat(24,minmax(0,1fr))] items-center gap-[3px] rounded-md transition-shadow ${
                    hl.has(d) ? "ring-2 ring-fg ring-offset-2 ring-offset-surface" : highlight.length ? "opacity-45" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenDay(d, 6 * 60)}
                    className="truncate rounded px-1 text-left text-[11px] text-muted hover:bg-surface-2 hover:text-fg"
                    aria-label={`Revivir el ${dowName(days[d].dow)} ${shortDate(days[d].date)}`}
                  >
                    <span className={days[d].dow === 0 || days[d].dow === 6 ? "font-semibold text-fg" : ""}>{dowName(days[d].dow)}</span>{" "}
                    {shortDate(days[d].date)}
                  </button>
                  {row.map((v, h) => (
                    <div
                      key={h}
                      data-cell
                      onPointerEnter={() => setTip({ d, h })}
                      onClick={() => onOpenDay(d, h * 60)}
                      className="aspect-square cursor-pointer rounded-[3px] hover:outline-2 hover:outline-fg"
                      style={{ background: RANGE_INFO[rangeOf(v)].color, opacity: 1 }}
                      title={`${dowName(days[d].dow)} ${shortDate(days[d].date)}, ${h}:00: ${v} mg/dL`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {RANGE_ORDER.map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm" style={{ background: RANGE_INFO[k].color }} />
              {RANGE_INFO[k].label}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted tabular" aria-live="polite">
          {tip
            ? `${dowName(days[tip.d].dow)} ${shortDate(days[tip.d].date)} a las ${tip.h}:00 · ${hourly[tip.d][tip.h]} mg/dL · tocá para revivirlo`
            : "Promedio de cada hora. Tocá una celda para revivir ese día."}
        </p>
      </div>
    </div>
  );
}
