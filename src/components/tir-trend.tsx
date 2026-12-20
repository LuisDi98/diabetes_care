"use client";

import { animate, stagger } from "animejs";
import { useEffect, useRef } from "react";
import { RANGE_INFO, dowName, shortDate, type DayStat } from "@/lib/glucose";
import { useInView } from "@/lib/use-in-view";
import { reducedMotion } from "@/lib/motion";

/** Tiempo en rango de cada día, con la meta de 70 %. */
export function TirTrend({ days, highlight, onOpenDay }: { days: DayStat[]; highlight: number[]; onOpenDay?: (day: number) => void }) {
  const [box, seen] = useInView<HTMLDivElement>();
  const bars = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bars.current;
    if (!el || reducedMotion()) return;
    const items = el.querySelectorAll<HTMLElement>("[data-bar]");
    if (!seen) {
      items.forEach((b) => (b.style.transform = "scaleY(0)"));
      return;
    }
    const a = animate(items, { scaleY: [0, 1], duration: 700, ease: "out(4)", delay: stagger(25) });
    return () => {
      a.pause();
    };
  }, [seen, days]);

  const hl = new Set(highlight);
  const color = (t: number) => (t >= 70 ? RANGE_INFO.inRange.color : t >= 50 ? RANGE_INFO.high.color : RANGE_INFO.veryLow.color);
  return (
    <div ref={box}>
      <div className="relative h-44 sm:h-52">
        <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-fg/70" style={{ bottom: "70%" }} />
        <div ref={bars} className="absolute inset-0 flex items-end gap-[3px]">
          {days.map((d, i) => {
            const weekend = d.dow === 0 || d.dow === 6;
            return (
              <button
                key={d.date + i}
                type="button"
                onClick={() => onOpenDay?.(i)}
                disabled={!onOpenDay}
                title={`${d.dow >= 0 ? dowName(d.dow) + " " : ""}${shortDate(d.date)}: ${d.tir} % en rango`}
                className={`group relative h-full min-w-0 flex-1 ${weekend ? "bg-surface-2" : ""} rounded-sm ${hl.size && !hl.has(i) ? "opacity-40" : ""}`}
              >
                <span
                  data-bar
                  className="absolute inset-x-0 bottom-0 origin-bottom rounded-t-sm group-hover:brightness-110"
                  style={{ height: `${Math.max(2, d.tir)}%`, background: color(d.tir) }}
                />
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted tabular">
        <span>{shortDate(days[0].date)}</span>
        <span>{shortDate(days[days.length - 1].date)}</span>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <li className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-fg/70" />Meta: 70 % en rango</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: RANGE_INFO.inRange.color }} />70 % o más</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: RANGE_INFO.high.color }} />50 a 69 %</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: RANGE_INFO.veryLow.color }} />Menos de 50 %</li>
        {days.some((d) => d.dow === 0 || d.dow === 6) && <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-surface-2 ring-1 ring-line" />Fin de semana</li>}
      </ul>
    </div>
  );
}
