"use client";

import { animate, type JSAnimation } from "animejs";
import { useEffect, useMemo, useRef, useState } from "react";
import { RANGES, clock, type AgpPoint } from "@/lib/glucose";
import { useInView } from "@/lib/use-in-view";
import { reducedMotion } from "@/lib/motion";

const W = 720;
const H = 300;
const PAD = { l: 40, r: 12, t: 12, b: 28 };
const YMIN = 40;
const YMAX = 350;

const x = (minute: number) => PAD.l + ((W - PAD.l - PAD.r) * minute) / 1440;
const y = (v: number) => PAD.t + ((H - PAD.t - PAD.b) * (YMAX - Math.min(YMAX, Math.max(YMIN, v)))) / (YMAX - YMIN);

/** Curva suave que pasa por los puntos (Catmull-Rom a Bézier). */
function smooth(pts: [number, number][]) {
  if (!pts.length) return "";
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Banda entre dos percentiles; t = 0 la cierra sobre la mediana, t = 1 la abre del todo. */
function band(agp: AgpPoint[], lo: keyof AgpPoint, hi: keyof AgpPoint, t: number) {
  const top = agp.map((p) => [x(p.minute), y(p.p50 + (p[hi] - p.p50) * t)] as [number, number]);
  const bottom = agp.map((p) => [x(p.minute), y(p.p50 + (p[lo] - p.p50) * t)] as [number, number]).reverse();
  return `${smooth(top)} L${bottom[0][0].toFixed(1)},${bottom[0][1].toFixed(1)} ${smooth(bottom).slice(1)} Z`;
}

export function AgpChart({ agp }: { agp: AgpPoint[] }) {
  const [box, seen] = useInView<HTMLDivElement>();
  const median = useRef<SVGPathElement>(null);
  const outer = useRef<SVGPathElement>(null);
  const inner = useRef<SVGPathElement>(null);
  const target = useRef<SVGRectElement>(null);
  const [hover, setHover] = useState<AgpPoint | null>(null);
  const medianD = useMemo(() => smooth(agp.map((p) => [x(p.minute), y(p.p50)])), [agp]);

  // Antes de entrar en pantalla, las bandas se cierran sobre la mediana y la línea se oculta.
  useEffect(() => {
    if (reducedMotion()) return;
    outer.current?.setAttribute("d", band(agp, "p5", "p95", 0));
    inner.current?.setAttribute("d", band(agp, "p25", "p75", 0));
    const m = median.current;
    if (m) {
      const len = m.getTotalLength();
      m.style.strokeDasharray = `${len}`;
      m.style.strokeDashoffset = `${len}`;
    }
    if (target.current) target.current.style.opacity = "0";
  }, [agp]);

  useEffect(() => {
    if (!seen) return;
    const still = reducedMotion();
    const o = outer.current;
    const i = inner.current;
    const m = median.current;
    if (!o || !i || !m) return;
    if (still) {
      o.setAttribute("d", band(agp, "p5", "p95", 1));
      i.setAttribute("d", band(agp, "p25", "p75", 1));
      return;
    }
    const anims: JSAnimation[] = [];
    if (target.current) anims.push(animate(target.current, { opacity: [0, 1], scaleY: [0.6, 1], duration: 600, ease: "out(3)" }));
    const len = m.getTotalLength();
    m.style.strokeDasharray = `${len}`;
    anims.push(animate(m, { strokeDashoffset: [len, 0], duration: 1300, delay: 300, ease: "inOut(3)" }));
    const t = { a: 0, b: 0 };
    anims.push(
      animate(t, {
        a: [0, 1],
        duration: 900,
        delay: 1300,
        ease: "out(3)",
        onUpdate: () => i.setAttribute("d", band(agp, "p25", "p75", t.a)),
      }),
    );
    anims.push(
      animate(t, {
        b: [0, 1],
        duration: 1000,
        delay: 1550,
        ease: "out(3)",
        onUpdate: () => o.setAttribute("d", band(agp, "p5", "p95", t.b)),
      }),
    );
    return () => anims.forEach((a) => a.pause());
  }, [seen, agp]);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const minute = (((e.clientX - r.left) / r.width) * W - PAD.l) / ((W - PAD.l - PAD.r) / 1440);
    const best = agp.reduce((a, b) => (Math.abs(b.minute - minute) < Math.abs(a.minute - minute) ? b : a));
    setHover(best);
  };

  const ticks = [54, 70, 180, 250];
  return (
    <div ref={box} className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-none select-none"
        role="img"
        aria-label="Perfil ambulatorio de glucosa: mediana y percentiles 5, 25, 75 y 95 por hora del día"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <rect
          ref={target}
          x={PAD.l}
          y={y(RANGES.high)}
          width={W - PAD.l - PAD.r}
          height={y(RANGES.low) - y(RANGES.high)}
          fill="var(--color-in-range)"
          fillOpacity={0.1}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
        />
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke={v === 70 || v === 180 ? "var(--color-in-range)" : "var(--color-line)"} strokeDasharray={v === 70 || v === 180 ? "0" : "4 4"} strokeWidth="1" />
            <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">
              {v}
            </text>
          </g>
        ))}
        {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
          <text key={h} x={x(h * 60)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
            {h === 24 ? "" : `${String(h).padStart(2, "0")}:00`}
          </text>
        ))}
        <path ref={outer} d={band(agp, "p5", "p95", 1)} fill="#1f5fbf" opacity="0.14" />
        <path ref={inner} d={band(agp, "p25", "p75", 1)} fill="#1f5fbf" opacity="0.28" />
        <path ref={median} d={medianD} fill="none" stroke="#123e7d" strokeWidth="2.5" strokeLinecap="round" />
        {hover && (
          <g pointerEvents="none">
            <line x1={x(hover.minute)} x2={x(hover.minute)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-fg)" strokeOpacity="0.4" />
            <circle cx={x(hover.minute)} cy={y(hover.p50)} r="4.5" fill="#123e7d" stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hover && (
        <div
          className="pointer-events-none absolute top-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"
          style={{ left: `${Math.min(70, Math.max(2, (x(hover.minute) / W) * 100 - 10))}%` }}
        >
          <p className="font-semibold">Cerca de las {clock(hover.minute)}</p>
          <p className="tabular">Mediana: {hover.p50} mg/dL</p>
          <p className="tabular text-muted">
            Mitad de los días: {hover.p25}–{hover.p75}
          </p>
          <p className="tabular text-muted">
            90 % de los días: {hover.p5}–{hover.p95}
          </p>
        </div>
      )}
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-5 rounded bg-[#123e7d]" /> Mediana
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-5 rounded-sm bg-[#1f5fbf]/30" /> Mitad de los días (25–75)
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-5 rounded-sm bg-[#1f5fbf]/15" /> 90 % de los días (5–95)
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-5 rounded-sm bg-in-range/15" /> Rango meta 70–180 mg/dL
        </li>
      </ul>
    </div>
  );
}
