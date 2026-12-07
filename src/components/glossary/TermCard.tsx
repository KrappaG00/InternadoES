import Link from "next/link";
import type { GlossaryTerm } from "@/types/medical";
import { AREA_MAP, TOPIC_MAP } from "@/components/data/manifestData";
import { Badge } from "@/components/ui/Badge";

export interface TermCardProps {
  entry: GlossaryTerm;
}

export function TermCard({ entry }: TermCardProps) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            {entry.term}
          </h2>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {entry.areaIds.map((areaId) => (
              <Badge key={areaId} variant="neutral">
                {AREA_MAP[areaId]?.name ?? areaId}
              </Badge>
            ))}
          </div>
        </div>
        <Badge variant="teal">{entry.category}</Badge>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <dt className="text-xs font-extrabold uppercase tracking-wide text-teal-800">
            ¿Qué significa?
          </dt>
          <dd className="mt-1.5 text-sm leading-relaxed text-slate-700">
            {entry.meaning}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <dt className="text-xs font-extrabold uppercase tracking-wide text-sky-800">
            ¿Por qué ocurre? (Fisiopatología)
          </dt>
          <dd className="mt-1.5 text-sm leading-relaxed text-slate-700">
            {entry.pathophysiology}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <dt className="text-xs font-extrabold uppercase tracking-wide text-amber-800">
            ¿Cómo se ve? (Clínica / Imagen)
          </dt>
          <dd className="mt-1.5 text-sm leading-relaxed text-slate-700">
            {entry.appearance}
          </dd>
        </div>
      </dl>

      {entry.topicIds.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
          <span className="font-bold text-slate-600">Temas relacionados:</span>
          {entry.topicIds.map((topicId) => (
            <Link
              key={topicId}
              href={`/teoria/${topicId}`}
              className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 hover:bg-teal-100"
            >
              {TOPIC_MAP[topicId]?.title ?? topicId}
            </Link>
          ))}
        </div>
      )}
    </article>
  );
}
