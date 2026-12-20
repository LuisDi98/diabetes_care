"use client";

import { useState } from "react";
import { correctionRules, fmt, talkingPoints, type Dataset } from "@/lib/glucose";
import { ShieldIcon, Ticker } from "@/components/ui";

const FIELDS = [
  { key: "basal", label: "Basal (larga acción)" },
  { key: "breakfast", label: "Rápida, desayuno" },
  { key: "lunch", label: "Rápida, almuerzo" },
  { key: "dinner", label: "Rápida, cena" },
] as const;

type Key = (typeof FIELDS)[number]["key"];

export function Calculator({ ds }: { ds: Dataset }) {
  const [doses, setDoses] = useState<Record<Key, string>>(() => {
    const d = ds.doses;
    return { basal: d ? String(d.basal) : "", breakfast: d ? String(d.breakfast) : "", lunch: d ? String(d.lunch) : "", dinner: d ? String(d.dinner) : "" };
  });
  const tdd = FIELDS.reduce((a, f) => a + (Number(doses[f.key].replace(",", ".")) || 0), 0);
  const rules = correctionRules(tdd);
  const points = talkingPoints(ds.summary);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <div>
        <p className="text-sm text-muted">Unidades de insulina por día{ds.doses ? " (valores del paciente de ejemplo)" : ""}.</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className="text-xs font-medium text-muted">{f.label}</span>
              <input
                inputMode="decimal"
                value={doses[f.key]}
                onChange={(e) => setDoses((p) => ({ ...p, [f.key]: e.target.value.replace(/[^0-9.,]/g, "") }))}
                placeholder="0"
                className="mt-1 h-11 w-full rounded-lg border border-field bg-surface px-3 text-base tabular focus:outline-2 focus:outline-accent"
              />
            </label>
          ))}
        </div>
        <div className="mt-4 rounded-xl bg-surface-2 p-4">
          <p className="text-sm text-muted">Dosis diaria total</p>
          <p className="font-display text-2xl font-bold">
            <Ticker value={tdd} digits={tdd % 1 ? 1 : 0} suffix=" U" />
          </p>
          {rules ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  ["Regla 1500", rules.r1500],
                  ["Regla 1700", rules.r1700],
                  ["Regla 1800", rules.r1800],
                ] as const
              ).map(([label, val]) => (
                <div key={label} className="rounded-lg bg-surface p-3 text-center">
                  <p className="text-xs text-muted">{label}</p>
                  <p className="font-display text-xl font-bold">
                    <Ticker value={val} />
                  </p>
                  <p className="text-[11px] text-muted">mg/dL por unidad</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted">Escribí las dosis para ver las tres reglas generales.</p>
          )}
          <p className="mt-3 text-xs text-muted">
            Cada regla estima cuántos mg/dL baja la glucosa con una unidad de insulina rápida. Son fórmulas de referencia, no una dosis indicada.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-[#e9a813] bg-[#fdf6e3] p-4 text-sm text-[#5a4300]" role="note">
          <p className="flex items-center gap-2 font-semibold">
            <ShieldIcon className="size-4" />
            Solo informativo
          </p>
          <p className="mt-1">
            Esta herramienta no da recomendaciones médicas. No cambiés tu dosis de insulina sin hablarlo con tu médico o tu equipo de diabetes. Si tenés una
            baja que no mejora o síntomas graves, buscá atención médica de inmediato.
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="font-semibold">Para conversar en tu próxima cita</p>
          <ul className="mt-2 space-y-2 text-sm">
            {points.map((p) => (
              <li key={p} className="flex gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" />
                <span>{p}</span>
              </li>
            ))}
            {ds.summary.gmi != null && (
              <li className="flex gap-2 text-muted">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-field" />
                <span>El GMI de {fmt(ds.summary.gmi, 1)} % es un estimado; tu A1c de laboratorio puede ser distinta.</span>
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
