import type { Metadata } from "next";
import { SimulatorsView } from "@/components/portal/SimulatorsView";

export const metadata: Metadata = {
  title: "Simuladores Especializados — Portal de Estudio Doctorado en Medicina UES",
  description:
    "Simuladores por asignatura, ciclo, casos clínicos ramificados, estaciones OSCE y áreas médicas especializadas.",
};

export default function SimuladoresPage() {
  return <SimulatorsView />;
}
