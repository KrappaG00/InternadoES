"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { AreaId, GlossaryTerm } from "@/types/medical";
import { loadGlossary } from "@/lib/data/loader";
import { normalizeSearch, stripAccents } from "@/components/data/manifestData";
import { Badge } from "@/components/ui/Badge";
import { LoadingState } from "@/components/ui/LoadingState";
import { EmptyState } from "@/components/ui/EmptyState";
import { GlossarySearch } from "./GlossarySearch";
import { TermCard } from "./TermCard";

export function GlossaryClient() {
  const [terms, setTerms] = useState<GlossaryTerm[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [selectedLetter, setSelectedLetter] = useState("all");
  const [selectedArea, setSelectedArea] = useState<AreaId | "all">("all");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const fetchGlossary = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await loadGlossary();
      setTerms(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "No se pudo cargar el glosario médico."
      );
      setTerms([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchGlossary();
  }, [fetchGlossary]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const t of terms) {
      set.add(t.category);
    }
    return Array.from(set).sort();
  }, [terms]);

  const filteredTerms = useMemo(() => {
    const q = normalizeSearch(query);
    return terms
      .filter((t) => {
        if (selectedArea !== "all" && !t.areaIds.includes(selectedArea))
          return false;
        if (selectedCategory !== "all" && t.category !== selectedCategory)
          return false;
        if (selectedLetter !== "all") {
          const firstChar = stripAccents(t.term).trim().charAt(0).toUpperCase();
          if (firstChar !== selectedLetter) return false;
        }
        if (!q) return true;
        const haystack = `${t.term} ${t.meaning} ${t.pathophysiology} ${t.appearance} ${t.category}`;
        return normalizeSearch(haystack).includes(q);
      })
      .sort((a, b) => a.term.localeCompare(b.term, "es"));
  }, [terms, query, selectedLetter, selectedArea, selectedCategory]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <Badge variant="teal">Glosario Médico de Tres Pilares</Badge>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Glosario Clínico ENAI 2027
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Cada término explica <strong>¿Qué significa?</strong>,{" "}
          <strong>¿El porqué?</strong> (fisiopatología) y{" "}
          <strong>¿Cómo se ve?</strong> (semiología, laboratorio e imagen).
        </p>
      </div>

      {loading && <LoadingState message="Cargando glosario médico..." />}

      {!loading && !errorMsg && (
        <GlossarySearch
          query={query}
          onQueryChange={setQuery}
          selectedLetter={selectedLetter}
          onLetterChange={setSelectedLetter}
          selectedArea={selectedArea}
          onAreaChange={setSelectedArea}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          categories={categories}
        />
      )}

      {!loading && errorMsg && (
        <EmptyState
          title="Glosario aún no disponible"
          description={`El archivo consolidado del glosario médico todavía no está disponible (${errorMsg}).`}
          onRetry={fetchGlossary}
          actionHref="/"
          actionLabel="Volver al Temario"
        />
      )}

      {!loading && !errorMsg && filteredTerms.length === 0 && (
        <EmptyState
          title="Sin términos encontrados"
          description="No se encontraron entradas que coincidan con tu búsqueda o filtros actuales."
          onRetry={() => {
            setQuery("");
            setSelectedLetter("all");
            setSelectedArea("all");
            setSelectedCategory("all");
          }}
        />
      )}

      {!loading && !errorMsg && filteredTerms.length > 0 && (
        <div className="space-y-4">
          <p className="text-xs font-bold text-slate-600">
            Mostrando {filteredTerms.length} de {terms.length} términos
          </p>
          {filteredTerms.map((entry) => (
            <TermCard key={entry.id} entry={entry} />
          ))}
        </div>
      )}
    </div>
  );
}
