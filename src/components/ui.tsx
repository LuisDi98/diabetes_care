"use client";

import { animate } from "animejs";
import { useEffect, useRef } from "react";
import { fmt } from "@/lib/glucose";
import { reducedMotion } from "@/lib/motion";

type P = { className?: string };
const base = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const DropIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>
    <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" />
    <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" />
  </svg>
);
export const UploadIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
  </svg>
);
export const InfoIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);
export const ShieldIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>
    <path d="M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);
export const PlayIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
    <path d="M8 5v14l11-7z" />
  </svg>
);
export const PauseIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);
export const ChevronIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);
export const CalendarIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
);
export const WaveIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>
    <path d="M3 14c2 0 2-6 4-6s2 10 4 10 2-12 4-12 2 8 4 8h2" />
  </svg>
);
export const GridIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </svg>
);
export const CalcIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" />
  </svg>
);
export const SparkIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...base}>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />
  </svg>
);

/** Número que cuenta hasta su valor, desde el anterior. */
export function Ticker({ value, digits = 0, suffix = "", delay = 0 }: { value: number; digits?: number; suffix?: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    const start = from.current ?? 0;
    from.current = value;
    if (!el) return;
    if (reducedMotion() || start === value) {
      el.textContent = `${fmt(value, digits)}${suffix}`;
      return;
    }
    const c = { v: start };
    const a = animate(c, {
      v: [start, value],
      duration: 1100,
      delay,
      ease: "out(4)",
      onUpdate: () => {
        el.textContent = `${fmt(c.v, digits)}${suffix}`;
      },
    });
    return () => {
      a.pause();
      el.textContent = `${fmt(value, digits)}${suffix}`;
    };
  }, [value, digits, suffix, delay]);
  return (
    <span ref={ref} className="tabular">
      {fmt(value, digits)}
      {suffix}
    </span>
  );
}

export function SectionTitle({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold sm:text-xl">
        <span className="grid size-8 place-items-center rounded-lg bg-surface-2 text-accent">{icon}</span>
        {title}
      </h2>
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}
