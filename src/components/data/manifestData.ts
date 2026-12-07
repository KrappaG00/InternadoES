import rawManifest from "../../../public/data/manifest.json";
import type { AreaId, Manifest, ManifestArea, ManifestTopic, TopicId } from "@/types/medical";

export const MANIFEST = rawManifest as Manifest;

export const AREA_MAP: Record<AreaId, ManifestArea> = MANIFEST.areas.reduce(
  (acc, area) => {
    acc[area.id] = area;
    return acc;
  },
  {} as Record<AreaId, ManifestArea>
);

export const TOPIC_MAP: Record<TopicId, ManifestTopic> = MANIFEST.topics.reduce(
  (acc, topic) => {
    acc[topic.id] = topic;
    return acc;
  },
  {} as Record<TopicId, ManifestTopic>
);

export const AREA_STYLES: Record<
  AreaId,
  { badgeBg: string; badgeText: string; border: string; accent: string; shortLabel: string }
> = {
  "medicina-interna": {
    badgeBg: "bg-teal-50",
    badgeText: "text-teal-800",
    border: "border-teal-200",
    accent: "bg-teal-700",
    shortLabel: "Medicina Interna",
  },
  cirugia: {
    badgeBg: "bg-sky-50",
    badgeText: "text-sky-800",
    border: "border-sky-200",
    accent: "bg-sky-700",
    shortLabel: "Cirugía",
  },
  pediatria: {
    badgeBg: "bg-amber-50",
    badgeText: "text-amber-800",
    border: "border-amber-200",
    accent: "bg-amber-700",
    shortLabel: "Pediatría",
  },
  "ginecologia-obstetricia": {
    badgeBg: "bg-rose-50",
    badgeText: "text-rose-800",
    border: "border-rose-200",
    accent: "bg-rose-700",
    shortLabel: "Gineco-Obstetricia",
  },
  "temas-generales": {
    badgeBg: "bg-indigo-50",
    badgeText: "text-indigo-800",
    border: "border-indigo-200",
    accent: "bg-indigo-700",
    shortLabel: "Temas Generales",
  },
};

export function stripAccents(input: string): string {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function normalizeSearch(input: string): string {
  return stripAccents(input).toLowerCase().trim();
}
