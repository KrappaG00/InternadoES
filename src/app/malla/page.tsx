import type { Metadata } from "next";
import { MallaView } from "@/components/portal/MallaView";

export const metadata: Metadata = {
  title: "Malla Curricular D00101 — Portal Medicina UES",
  description:
    "Malla curricular interactiva de 14 ciclos y 55 asignaturas (306 UV) del Doctorado en Medicina UES Plan 2025.",
};

export default function MallaPage() {
  return <MallaView />;
}
