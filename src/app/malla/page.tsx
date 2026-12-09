import type { Metadata } from "next";
import { MallaView } from "@/components/portal/MallaView";

export const metadata: Metadata = {
  title: "Asignaturas — Med8ES",
  description:
    "Explora las asignaturas del Doctorado en Medicina organizadas por etapas: Preclínica, Externado, Internado y Servicio social.",
};

export default function MallaPage() {
  return <MallaView />;
}
