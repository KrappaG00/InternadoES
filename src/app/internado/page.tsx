import type { Metadata } from "next";
import Link from "next/link";
import { MANIFEST } from "@/components/data/manifestData";
import { DashboardClient } from "@/components/home/DashboardClient";
import { Badge } from "@/components/ui/Badge";
import { getInternadoSimulatorPath } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Internado Rotatorio (Ciclos XIII–XIV) y Temario MINSAL 2027 — Med8ES",
  description:
    "Hub del Internado Rotatorio (Ciclos XIII-XIV) y Temario Oficial MINSAL 2027 con 5 áreas clínicas, 25 temas, 50,000+ preguntas y 1,200 casos clínicos.",
};

export default function InternadoHubPage() {
  const simulatorPath = getInternadoSimulatorPath();

  return (
    <div>
      {/* Cycles XIII-XIV Internado Rotatorio Banner */}
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <section
          aria-labelledby="internado-cycles-banner"
          className="rounded-2xl border border-teal-300 bg-gradient-to-r from-teal-700 to-teal-900 p-6 text-white shadow-sm dark:border-teal-700"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border-teal-400/40 bg-teal-950/50 text-teal-100">
                  Ciclos XIII y XIV · Año 7
                </Badge>
                <Badge className="border-teal-400/40 bg-teal-950/50 text-teal-100">
                  Plan D00101 Med8ES · MINSAL 2027
                </Badge>
              </div>
              <h1
                id="internado-cycles-banner"
                className="text-xl font-extrabold tracking-tight sm:text-2xl"
              >
                Internado Rotatorio (Ciclos XIII–XIV) y Temario Oficial MINSAL
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-teal-100 sm:text-sm">
                Integración oficial de las rotaciones clínicas del Año 7 (asignaturas
                #50–#55) con el Simulador de Examen de Admisión al Internado MINSAL.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2.5">
              <Link
                href={simulatorPath}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-teal-900 shadow-xs transition hover:bg-teal-50"
              >
                Ir al simulador
              </Link>
              <Link
                href="/malla"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-teal-300/60 bg-teal-800/60 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
              >
                Ver Ciclos XIII–XIV en Malla
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Preserved InternadoES DashboardClient (5 clinical areas, 25 topics) */}
      <DashboardClient manifest={MANIFEST} />
    </div>
  );
}
