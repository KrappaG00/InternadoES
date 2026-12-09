import type { Figure } from "@/types/portal";

export interface FigureValidationResult {
  valid: boolean;
  errors: string[];
  fieldErrors: Partial<
    Record<
      "title" | "alt_text" | "caption" | "source" | "author" | "license" | "license_url",
      string
    >
  >;
}

export interface NumberedFigure extends Figure {
  figureNumber: number;
  figureLabel: string;
  formattedCaption: string;
}

const REQUIRED_FIELDS: ReadonlyArray<{
  key: "title" | "alt_text" | "caption" | "source" | "author" | "license" | "license_url";
  label: string;
}> = [
  { key: "title", label: "Título" },
  { key: "alt_text", label: "Texto alternativo (alt_text)" },
  { key: "caption", label: "Pie de figura (caption)" },
  { key: "source", label: "Fuente" },
  { key: "author", label: "Autor" },
  { key: "license", label: "Licencia" },
  { key: "license_url", label: "URL de licencia" },
];

export function validateFigureMetadata(
  fig: Partial<
    Pick<
      Figure,
      "title" | "alt_text" | "caption" | "source" | "author" | "license" | "license_url"
    >
  >
): FigureValidationResult {
  const errors: string[] = [];
  const fieldErrors: FigureValidationResult["fieldErrors"] = {};

  for (const field of REQUIRED_FIELDS) {
    const val = fig[field.key];
    if (typeof val !== "string" || val.trim().length === 0) {
      const msg = `${field.label} es obligatorio.`;
      errors.push(msg);
      fieldErrors[field.key] = msg;
    }
  }

  if (fig.license_url && fig.license_url.trim().length > 0) {
    const urlStr = fig.license_url.trim();
    if (!/^https?:\/\/\S+$/i.test(urlStr)) {
      const msg = "URL de licencia debe iniciar con http:// o https://.";
      errors.push(msg);
      fieldErrors.license_url = msg;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    fieldErrors,
  };
}

export function numberFiguresInChapter(figures: Figure[]): NumberedFigure[] {
  return figures.map((fig, index) => {
    const figureNumber = index + 1;
    const figureLabel = `Figura ${figureNumber}`;
    const cleanCaption = fig.caption.replace(/^Figura\s+\d+\s*[.:-]?\s*/i, "").trim();
    const formattedCaption = cleanCaption
      ? `${figureLabel}. ${cleanCaption}`
      : `${figureLabel}. ${fig.title}`;

    return {
      ...fig,
      figureNumber,
      figureLabel,
      formattedCaption,
    };
  });
}
