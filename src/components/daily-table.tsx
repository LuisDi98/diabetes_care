import { RANGE_INFO, dowName, rangeOf, shortDate, type DayStat } from "@/lib/glucose";

export function DailyTable({ days, onOpenDay }: { days: DayStat[]; onOpenDay?: (day: number) => void }) {
  return (
    <div className="max-h-[420px] overflow-auto rounded-xl border border-line">
      <table className="w-full text-sm tabular">
        <thead className="sticky top-0 bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
          <tr>
            <th className="px-3 py-2 font-semibold">Día</th>
            <th className="px-3 py-2 font-semibold">En rango</th>
            <th className="px-3 py-2 font-semibold">Media</th>
            <th className="px-3 py-2 font-semibold">Mín.</th>
            <th className="px-3 py-2 font-semibold">Máx.</th>
            {onOpenDay && <th className="px-3 py-2"><span className="sr-only">Revivir</span></th>}
          </tr>
        </thead>
        <tbody>
          {days.map((d, i) => (
            <tr key={d.date + i} className="border-t border-line bg-surface">
              <td className="px-3 py-2 whitespace-nowrap">
                {d.dow >= 0 ? `${dowName(d.dow)} ` : ""}
                {shortDate(d.date)}
              </td>
              <td className="px-3 py-2">
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-2">
                    <span className="block h-full rounded-full" style={{ width: `${d.tir}%`, background: RANGE_INFO.inRange.color }} />
                  </span>
                  {d.tir} %
                </span>
              </td>
              <td className="px-3 py-2">{d.average}</td>
              <td className="px-3 py-2"><span style={{ color: d.min < 70 ? RANGE_INFO.veryLow.color : undefined }} className={d.min < 70 ? "font-semibold" : ""}>{d.min}</span>{d.min < 70 && <span className="sr-only"> ({RANGE_INFO[rangeOf(d.min)].label})</span>}</td>
              <td className="px-3 py-2">{d.max}</td>
              {onOpenDay && (
                <td className="px-3 py-2 text-right">
                  <button type="button" onClick={() => onOpenDay(i)} className="rounded-md px-2 py-1 text-xs font-medium text-accent hover:bg-surface-2">
                    Revivir
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
