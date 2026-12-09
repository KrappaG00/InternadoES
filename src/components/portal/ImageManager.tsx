"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import {
  numberFiguresInChapter,
  validateFigureMetadata,
  type NumberedFigure,
} from "@/lib/portal/images";
import { isSafeHttpUrl, type Figure } from "@/types/portal";

function sanitizeHttpUrl(url: string): string | null {
  return isSafeHttpUrl(url) ? url.trim() : null;
}

export interface ImageManagerProps {
  subjectId: number;
  chapterId?: string;
  figures: Figure[];
  onAddFigure: (figure: Figure) => void;
}

export function ImageManager({
  subjectId,
  chapterId,
  figures,
  onAddFigure,
}: ImageManagerProps) {
  const numberedFigures = useMemo(() => numberFiguresInChapter(figures), [figures]);
  const [selectedFigure, setSelectedFigure] = useState<NumberedFigure | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [altText, setAltText] = useState("");
  const [caption, setCaption] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [source, setSource] = useState("");
  const [author, setAuthor] = useState("");
  const [license, setLicense] = useState("CC BY-NC-SA 4.0");
  const [licenseUrl, setLicenseUrl] = useState("https://creativecommons.org/licenses/by-nc-sa/4.0/");
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (selectedFigure) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [selectedFigure]);

  // Light dismiss fallback for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        setSelectedFigure(null);
      }
    };
    const onClose = () => setSelectedFigure(null);

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    dialog.addEventListener("close", onClose);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
      dialog.removeEventListener("close", onClose);
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateFigureMetadata({
      title,
      alt_text: altText,
      caption,
      source,
      author,
      license,
      license_url: licenseUrl,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    if (!fileUrl.trim()) {
      setErrors(["URL o Data URL de la imagen es obligatorio."]);
      return;
    }

    setErrors([]);
    onAddFigure({
      id: `fig-${subjectId}-${Date.now()}`,
      subjectId,
      chapterId,
      title: title.trim(),
      description: description.trim() || title.trim(),
      alt_text: altText.trim(),
      caption: caption.trim(),
      file_url: fileUrl.trim(),
      source: source.trim(),
      author: author.trim(),
      license: license.trim(),
      license_url: licenseUrl.trim(),
      review_status: "en_revision",
      created_at: new Date().toISOString(),
    });

    setTitle("");
    setDescription("");
    setAltText("");
    setCaption("");
    setFileUrl("");
    setSource("");
    setAuthor("");
    setShowAddForm(false);
  };

  return (
    <section
      aria-labelledby="image-manager-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div>
          <h3 id="image-manager-heading" className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Figuras e Imágenes Académicas ({numberedFigures.length})
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Numeración automática, texto alternativo accesible y atribución de licencia obligatoria.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="rounded-lg border border-teal-700 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 dark:border-teal-500 dark:text-teal-300 dark:hover:bg-teal-950/40"
        >
          {showAddForm ? "Cerrar formulario" : "Agregar figura"}
        </button>
      </div>

      {/* Mandatory clinical educational warning */}
      <div
        role="note"
        className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
      >
        Imágenes con fines estrictamente educativos. Verifique siempre el contexto clínico y las fuentes originales.
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50"
        >
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
            Registrar nueva figura con metadatos legales y accesibilidad
          </h4>
          {errors.length > 0 && (
            <ul className="list-disc rounded bg-red-50 p-2 pl-6 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}
          <div className="grid gap-2 md:grid-cols-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título de la figura *"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Autor / Creador *"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Fuente original *"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="text"
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              placeholder="URL o Data URL de la imagen *"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="text"
              value={license}
              onChange={(e) => setLicense(e.target.value)}
              placeholder="Licencia (ej. CC BY-NC-SA 4.0) *"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="url"
              value={licenseUrl}
              onChange={(e) => setLicenseUrl(e.target.value)}
              placeholder="URL de licencia (https://...) *"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <input
            type="text"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="Texto alternativo descriptivo (alt_text) para accesibilidad *"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Pie de figura (caption) *"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descripción pedagógica breve (opcional)"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="submit"
            className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Guardar figura validada
          </button>
        </form>
      )}

      {/* Figures Grid */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {numberedFigures.map((fig) => (
          <figure
            key={fig.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40"
          >
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <Badge variant="teal">{fig.figureLabel}</Badge>
                <button
                  type="button"
                  onClick={() => setSelectedFigure(fig)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Ampliar / Zoom
                </button>
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <img
                  src={fig.file_url}
                  alt={fig.alt_text}
                  className="h-44 w-full object-contain p-2"
                />
              </div>

              <figcaption className="mt-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                {fig.formattedCaption}
              </figcaption>
            </div>

            <div className="mt-2 border-t border-slate-200 pt-2 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <p>
                <strong>Autor:</strong> {fig.author} | <strong>Fuente:</strong> {fig.source}
              </p>
              <p>
                <strong>Licencia:</strong>{" "}
                {(() => {
                  const safeLicenseUrl = sanitizeHttpUrl(fig.license_url);
                  return safeLicenseUrl ? (
                    <a
                      href={safeLicenseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-700 underline dark:text-teal-400"
                    >
                      {fig.license}
                    </a>
                  ) : (
                    <span>{fig.license}</span>
                  );
                })()}
              </p>
            </div>
          </figure>
        ))}
      </div>

      {/* Native <dialog> Lightbox Modal */}
      <dialog
        ref={dialogRef}
        aria-labelledby="figure-lightbox-title"
        {...({ closedby: "any" } as Record<string, string>)}
        className="max-h-[90vh] w-[min(92vw,840px)] rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        {selectedFigure && (
          <div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <h1 id="figure-lightbox-title" className="text-base font-bold">
                  {selectedFigure.figureLabel}: {selectedFigure.title}
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {selectedFigure.description}
                </p>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setSelectedFigure(null)}
                className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Cerrar
              </button>
            </div>

            <div className="mt-4 flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <img
                src={selectedFigure.file_url}
                alt={selectedFigure.alt_text}
                className="max-h-[58vh] w-auto object-contain"
              />
            </div>

            <div className="mt-3 space-y-1 text-xs text-slate-700 dark:text-slate-300">
              <p className="font-medium">{selectedFigure.formattedCaption}</p>
              <p>
                Autor: {selectedFigure.author} | Fuente: {selectedFigure.source} | Licencia:{" "}
                {(() => {
                  const safeSelectedLicenseUrl = sanitizeHttpUrl(selectedFigure.license_url);
                  return safeSelectedLicenseUrl ? (
                    <a
                      href={safeSelectedLicenseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-700 underline dark:text-teal-400"
                    >
                      {selectedFigure.license}
                    </a>
                  ) : (
                    <span>{selectedFigure.license}</span>
                  );
                })()}
              </p>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
