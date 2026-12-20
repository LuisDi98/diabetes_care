"use client";

import { animate } from "animejs";
import { useEffect, useMemo, useRef, useState } from "react";
import { RANGE_INFO, clock, dowName, rangeOf, shortDate, type Dataset } from "@/lib/glucose";
import { reducedMotion } from "@/lib/motion";
import { ChevronIcon, PauseIcon, PlayIcon } from "@/components/ui";

const W = 720;
const H = 260;
const PAD = { l: 36, r: 12, t: 14, b: 26 };
const Y0 = 40;
const Y1 = 350;
const DAY = 1440;
const SECONDS_PER_DAY = 20; // a velocidad 1x

const x = (min: number) => PAD.l + (min / DAY) * (W - PAD.l - PAD.r);
const y = (v: number) => PAD.t + (1 - (Math.min(Y1, Math.max(Y0, v)) - Y0) / (Y1 - Y0)) * (H - PAD.t - PAD.b);

const MEALS = ["Desayuno", "Almuerzo", "Cena"];

function trendArrow(values: number[], i: number) {
  const prev = values[Math.max(0, i - 3)];
  const d = values[i] - prev; // cambio en 15 minutos
  if (d > 30) return { icon: "⇈", text: "Sube rápido" };
  if (d > 15) return { icon: "↑", text: "Sube" };
  if (d < -30) return { icon: "⇊", text: "Baja rápido" };
  if (d < -15) return { icon: "↓", text: "Baja" };
  return { icon: "→", text: "Estable" };
}

type Props = { ds: Dataset; day: number; startMinute: number; autoplay: number; onDay: (d: number) => void };

/** Revive un día completo, lectura por lectura, como si fuera en vivo. */
export function DayReplay({ ds, day, startMinute, autoplay, onDay }: Props) {
  const d = ds.days[day];
  const values = d.values ?? [];
  const meals = ds.events?.find((e) => e.day === day);
  const [minute, setMinute] = useState(startMinute);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const ghost = useRef<SVGPathElement>(null);

  const path = useMemo(
    () => values.map((v, i) => `${i ? "L" : "M"}${x(i * 5).toFixed(1)},${y(v).toFixed(1)}`).join(""),
    [values],
  );

  // Al cambiar de día, la curva se dibuja de izquierda a derecha.
  useEffect(() => {
    setMinute(startMinute);
    const el = ghost.current;
    if (!el || reducedMotion()) return;
    const len = el.getTotalLength();
    el.style.strokeDasharray = `${len}`;
    const a = animate(el, { strokeDashoffset: [len, 0], duration: 900, ease: "inOut(3)" });
    return () => {
      a.pause();
      el.style.strokeDasharray = "";
      el.style.strokeDashoffset = "";
    };
  }, [day, startMinute, path]);

  // Abrir desde el mapa de calor arranca la reproducción.
  useEffect(() => {
    if (autoplay) setPlaying(true);
  }, [autoplay]);

  // Reloj de la reproducción.
  useEffect(() => {
    if (!playing) return;
    if (reducedMotion()) {
      const id = window.setInterval(() => setMinute((m) => Math.min(DAY - 5, Math.floor(m / 60) * 60 + 60)), 800);
      return () => window.clearInterval(id);
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setMinute((m) => Math.min(DAY - 5, m + (dt * DAY * speed) / SECONDS_PER_DAY));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed]);

  // Al llegar al final del día, se detiene.
  useEffect(() => {
    if (playing && minute >= DAY - 5) setPlaying(false);
  }, [playing, minute]);

  const i = Math.min(values.length - 1, Math.max(0, Math.round(minute / 5)));
  const v = values[i];
  const r = rangeOf(v);
  const arrow = trendArrow(values, i);
  const soFar = values.slice(0, i + 1);
  const tirSoFar = Math.round((100 * soFar.filter((n) => n >= 70 && n <= 180).length) / soFar.length);
  const lowMinutes = soFar.filter((n) => n < 70).length * 5;

  const toggle = () => {
    if (!playing && minute >= DAY - 10) setMinute(0);
    setPlaying((p) => !p);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onDay(Math.max(0, day - 1))} disabled={day === 0} className="grid size-9 place-items-center rounded-lg border border-line hover:bg-surface-2 disabled:opacity-40" aria-label="Día anterior">
            <ChevronIcon className="size-4 rotate-180" />
          </button>
          <select
            value={day}
            onChange={(e) => onDay(Number(e.target.value))}
            className="h-9 rounded-lg border border-line bg-surface px-2 text-sm font-medium"
            aria-label="Elegir día"
          >
            {ds.days.map((dd, k) => (
              <option key={dd.date} value={k}>
                {dowName(dd.dow)} {shortDate(dd.date)} · {dd.tir} % en rango
              </option>
            ))}
          </select>
          <button type="button" onClick={() => onDay(Math.min(ds.days.length - 1, day + 1))} disabled={day === ds.days.length - 1} className="grid size-9 place-items-center rounded-lg border border-line hover:bg-surface-2 disabled:opacity-40" aria-label="Día siguiente">
            <ChevronIcon className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-line p-0.5" role="group" aria-label="Velocidad">
          {[1, 2, 4].map((s) => (
            <button key={s} type="button" onClick={() => setSpeed(s)} aria-pressed={speed === s} className={`h-8 rounded-md px-3 text-sm font-medium tabular ${speed === s ? "bg-fg text-surface" : "hover:bg-surface-2"}`}>
              {s}x
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_220px]">
        <div className="min-w-0 rounded-xl border border-line bg-surface p-2">
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Glucosa del ${dowName(d.dow)} ${shortDate(d.date)}`}>
            <defs>
              <clipPath id="played">
                <rect x={0} y={0} width={x(minute)} height={H} />
              </clipPath>
            </defs>
            <rect x={PAD.l} y={y(180)} width={W - PAD.l - PAD.r} height={y(70) - y(180)} fill={RANGE_INFO.inRange.color} opacity={0.09} />
            {[54, 70, 180, 250].map((t) => (
              <g key={t}>
                <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={t === 70 || t === 180 ? RANGE_INFO.inRange.color : "#d5dbe2"} strokeDasharray={t === 70 || t === 180 ? "" : "3 4"} strokeWidth={1} />
                <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#4b5868">{t}</text>
              </g>
            ))}
            {[0, 6, 12, 18, 24].map((h) => (
              <text key={h} x={x(h * 60)} y={H - 6} textAnchor={h === 0 ? "start" : h === 24 ? "end" : "middle"} fontSize={11} fill="#4b5868">
                {h === 24 ? "24:00" : `${h}:00`}
              </text>
            ))}
            {meals?.meals.map((m, k) => (
              <g key={k} opacity={minute >= m ? 1 : 0.45}>
                <line x1={x(m)} x2={x(m)} y1={PAD.t} y2={H - PAD.b} stroke="#8792a0" strokeDasharray="2 3" />
                <text x={x(m) + 4} y={PAD.t + 10} fontSize={11} fill="#4b5868" fontWeight={600}>{MEALS[k]}</text>
              </g>
            ))}
            <path ref={ghost} d={path} fill="none" stroke="#b9c2cc" strokeWidth={1.6} />
            <path d={path} fill="none" stroke="#123e7d" strokeWidth={2.4} strokeLinejoin="round" clipPath="url(#played)" />
            <line x1={x(minute)} x2={x(minute)} y1={PAD.t} y2={H - PAD.b} stroke="#0f1b26" strokeOpacity={0.25} />
            <circle cx={x(minute)} cy={y(v)} r={10} fill={RANGE_INFO[r].color} opacity={0.22} />
            <circle cx={x(minute)} cy={y(v)} r={5.5} fill={RANGE_INFO[r].color} stroke="#fff" strokeWidth={2} />
          </svg>
          <div className="flex items-center gap-3 px-2 pb-1 pt-2">
            <button type="button" onClick={toggle} className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-white hover:brightness-110" aria-label={playing ? "Pausar" : "Reproducir"}>
              {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={DAY - 5}
              step={5}
              value={Math.round(minute / 5) * 5}
              onChange={(e) => setMinute(Number(e.target.value))}
              className="w-full accent-[#1f5fbf]"
              aria-label="Hora del día"
            />
            <span className="w-20 shrink-0 text-right text-sm font-medium tabular">{clock(i * 5)}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1" aria-live="polite">
          <div className="col-span-2 rounded-xl border border-line bg-surface p-4 lg:col-span-1" style={{ boxShadow: `inset 4px 0 0 ${RANGE_INFO[r].color}` }}>
            <p className="text-sm text-muted">{clock(i * 5)}</p>
            <p className="mt-1 flex items-baseline gap-2 font-display">
              <span className="text-4xl font-bold tabular">{v}</span>
              <span className="text-sm text-muted">mg/dL</span>
              <span className="ml-auto text-2xl" aria-hidden>{arrow.icon}</span>
            </p>
            <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
              <span className="size-2.5 rounded-full" style={{ background: RANGE_INFO[r].color }} />
              {RANGE_INFO[r].label} · {arrow.text}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-sm text-muted">En rango hasta ahora</p>
            <p className="mt-1 font-display text-2xl font-bold tabular">{tirSoFar} %</p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-sm text-muted">Tiempo bajo 70</p>
            <p className="mt-1 font-display text-2xl font-bold tabular">{lowMinutes} min</p>
          </div>
        </div>
      </div>
    </div>
  );
}
