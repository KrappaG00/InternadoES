import { Suspense } from "react";
import { LoadingState } from "@/components/ui/LoadingState";
import { CasesClient } from "@/components/cases/CasesClient";

export default function CasesPage() {
  return (
    <Suspense fallback={<LoadingState message="Preparando casos clínicos..." />}>
      <CasesClient />
    </Suspense>
  );
}
