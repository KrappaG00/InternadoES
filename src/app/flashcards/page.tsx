import type { Metadata } from "next";
import { FlashcardsView } from "@/components/portal/FlashcardsView";

export const metadata: Metadata = {
  title: "Flashcards SM-2 y FSRS — Med8ES",
  description:
    "Sistema de tarjetas con repetición espaciada SM-2 y FSRS para las asignaturas del Doctorado en Medicina.",
};

export default function FlashcardsPage() {
  return <FlashcardsView />;
}
