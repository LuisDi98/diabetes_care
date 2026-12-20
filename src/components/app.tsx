"use client";

import { animate, stagger } from "animejs";
import { useEffect, useMemo, useRef, useState } from "react";
import { demoDataset, detectPatterns, readLinxPdf, shortDate, type Dataset } from "@/lib/glucose";
import { reducedMotion } from "@/lib/motion";
import { AgpChart } from "@/components/agp-chart";
import { Calculator } from "@/components/calculator";
import { DailyTable } from "@/components/daily-table";
import { DayReplay } from "@/components/day-replay";
import { Heatmap } from "@/components/heatmap";
import { PatternCards, buildPatternCards } from "@/components/patterns";
import { Summary } from "@/components/summary";
import { TirTrend } from "@/components/tir-trend";
import { CalcIcon, CalendarIcon, DropIcon, GridIcon, InfoIcon, PlayIcon, SectionTitle, SparkIcon, UploadIcon, WaveIcon } from "@/components/ui";

const REPO = "https://github.com/LuisDi98/diabetes_care";
const FORKODE = "https://forkode.vercel.app";

export function App() {
  const [ds, setDs] = useState<Dataset>(demoDataset);
  const [loading, setLoading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [replay, setReplay] = useState({ day: 0, minute: 0, autoplay: 0 });
  const [active, setActive] = useState<{ id: string; days: number[] } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const replayBox = useRef<HTMLElement>(null);
  const hero = useRef<HTMLDivElement>(null);

  const demo = ds.source === "demo";
  const cards = useMemo(() => buildPatternCards(detectPatterns(ds), ds.days), [ds]);

  useEffect(() => {
    if (!hero.current || reducedMotion()) return;
    const a = animate(hero.current.querySelectorAll("[data-rise]"), { opacity: [0, 1], y: [18, 0], duration: 700, ease: "out(4)", delay: stagger(90) });
    return () => {
      a.pause();
    };
  }, []);

  const openDay = (day: number, minute = 6 * 60) => {
    setReplay((r) => ({ day, minute, autoplay: r.autoplay + 1 }));
    replayBox.current?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.type && file.type !== "application/pdf") {
      setError("El archivo tiene que ser un PDF.");
      return;
    }
    setLoading(0);
    try {
      const next = await readLinxPdf(file, setLoading);
      if (!next.days.length && next.summary.ranges.inRange == null) {
        setError("No encontré datos de un reporte AGP de Linx en ese PDF. Probá con el reporte que exporta la app del sensor.");
      } else {
        setActive(null);
        setDs(next);
        window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
      }
    } catch {
      setError("No pude leer el PDF. Revisá tu conexión e intentá de nuevo.");
    } finally {
      setLoading(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const backToDemo = () => {
    setActive(null);
    setDs(demoDataset);
    setError(null);
  };

  const range = ds.start && ds.end ? `${shortDate(ds.start)} al ${shortDate(ds.end)}` : null;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <a href="#" className="flex items-center gap-2 font-display text-lg font-bold">
          <span className="grid size-9 place-items-center rounded-xl bg-accent text-white">
            <DropIcon className="size-5" />
          </span>
          Diabetes Care
        </a>
        <nav className="flex items-center gap-1 text-sm">
          <a href={REPO} target="_blank" rel="noreferrer" className="rounded-lg px-3 py-2 font-medium text-muted hover:bg-surface-2 hover:text-fg">
            Código
          </a>
          <a href={FORKODE} target="_blank" rel="noreferrer" className="rounded-lg px-3 py-2 font-medium text-muted hover:bg-surface-2 hover:text-fg">
            ForKode
          </a>
        </nav>
      </header>

      <div ref={hero} className="pb-6 pt-4 sm:pt-8">
        <p data-rise className="text-sm font-semibold uppercase tracking-wider text-accent">
          Monitoreo de diabetes tipo 1
        </p>
        <h1 data-rise className="mt-2 max-w-3xl font-display text-3xl font-bold leading-tight sm:text-5xl">
          30 días de glucosa, claros de un vistazo
        </h1>
        <p data-rise className="mt-3 max-w-2xl text-base text-muted sm:text-lg">
          Tiempo en rango, el perfil de cada hora, patrones que se repiten y un recorrido por cualquier día, listos para llevar a la cita médica.
        </p>

        <div data-rise className="mt-6 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-accent">
              <InfoIcon className="size-4" />
            </span>
            <div>
              {demo ? (
                <>
                  <p className="font-semibold">Estás viendo 30 días de un paciente ficticio</p>
                  <p className="text-sm text-muted">Los datos son inventados, con lecturas cada 5 minutos{range ? ` del ${range}` : ""}.</p>
                </>
              ) : (
                <>
                  <p className="font-semibold">Estás viendo tu reporte{range ? `, del ${range}` : ""}</p>
                  <p className="text-sm text-muted">Tu PDF no salió de tu navegador. Al recargar la página, se borra.</p>
                </>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-stretch gap-1 sm:items-end">
            {demo ? (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={loading != null}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line px-4 text-sm font-semibold hover:bg-surface-2 disabled:opacity-60"
              >
                <UploadIcon className="size-4" />
                {loading != null ? `Leyendo el PDF… ${loading} %` : "Analizar mi reporte PDF"}
              </button>
            ) : (
              <button type="button" onClick={backToDemo} className="inline-flex h-10 items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:brightness-110">
                Volver a los datos de ejemplo
              </button>
            )}
            {demo && <span className="text-xs text-muted">Reporte AGP de Linx. Tu PDF no sale de tu navegador.</span>}
            <input ref={fileInput} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-[#9b1c31]/40 bg-[#fbeaec] px-4 py-3 text-sm text-[#6e1322]">
            {error}
          </p>
        )}
      </div>

      <main className="flex flex-col gap-6">
        <Summary ds={ds} />

        {ds.agp ? (
          <section className="card p-5 sm:p-6">
            <SectionTitle icon={<WaveIcon className="size-4" />} title="Perfil de cada hora" hint="Los 30 días superpuestos en un solo día" />
            <AgpChart agp={ds.agp} />
          </section>
        ) : (
          <section className="card flex gap-3 p-5 text-sm sm:p-6">
            <InfoIcon className="mt-0.5 size-5 shrink-0 text-accent" />
            <p className="text-muted">
              Tu PDF trae el resumen y los datos de cada día, pero no las lecturas cada 5 minutos. Por eso el perfil por hora, el mapa de 30 días y
              &quot;Revivir un día&quot; solo se ven con los datos de ejemplo.
            </p>
          </section>
        )}

        {ds.hourly && (
          <section className="card p-5 sm:p-6">
            <SectionTitle icon={<GridIcon className="size-4" />} title="Mapa de 30 días" hint={active ? "Resaltando los días del patrón elegido" : "Cada fila es un día, cada columna una hora"} />
            <Heatmap days={ds.days} hourly={ds.hourly} highlight={active?.days ?? []} onOpenDay={openDay} />
          </section>
        )}

        {demo && ds.days[0]?.values && (
          <section ref={replayBox} className="card scroll-mt-4 p-5 sm:p-6">
            <SectionTitle icon={<PlayIcon className="size-4" />} title="Revivir un día" hint="Un día entero en 20 segundos, lectura por lectura" />
            <DayReplay ds={ds} day={replay.day} startMinute={replay.minute} autoplay={replay.autoplay} onDay={(d) => setReplay((r) => ({ ...r, day: d, minute: 0 }))} />
          </section>
        )}

        {ds.days.length > 0 && (
          <section className="card p-5 sm:p-6">
            <SectionTitle icon={<CalendarIcon className="size-4" />} title="Tiempo en rango por día" />
            <TirTrend days={ds.days} highlight={active?.days ?? []} onOpenDay={demo ? (d) => openDay(d, 0) : undefined} />
          </section>
        )}

        {ds.days.length > 0 && (
          <section className="card p-5 sm:p-6">
            <SectionTitle icon={<SparkIcon className="size-4" />} title="Patrones" hint="Tocá uno para ver sus días" />
            <PatternCards cards={cards} active={active?.id ?? null} onSelect={(c) => setActive(c ? { id: c.id, days: c.days } : null)} />
          </section>
        )}

        <section className="card p-5 sm:p-6">
          <SectionTitle icon={<CalcIcon className="size-4" />} title="Factor de corrección" hint="Reglas generales, para hablar con tu médico" />
          <Calculator key={ds.source + ds.start} ds={ds} />
        </section>

        {ds.days.length > 0 && (
          <section className="card p-5 sm:p-6">
            <SectionTitle icon={<CalendarIcon className="size-4" />} title="Detalle por día" />
            <DailyTable days={ds.days} onOpenDay={demo ? (d) => openDay(d, 0) : undefined} />
          </section>
        )}
      </main>

      <footer className="mt-12 flex flex-col gap-2 border-t border-line pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>Diabetes Care es una herramienta informativa y no reemplaza la atención médica.</p>
        <p>
          Diseñado y hecho por{" "}
          <a href={FORKODE} target="_blank" rel="noreferrer" className="font-semibold text-fg underline-offset-4 hover:underline">
            ForKode
          </a>
        </p>
      </footer>
    </div>
  );
}
