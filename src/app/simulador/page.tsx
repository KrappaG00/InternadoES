import { Suspense } from "react";
import { LoadingState } from "@/components/ui/LoadingState";
import { SimulatorClient } from "@/components/simulator/SimulatorClient";

export default function SimulatorPage() {
  return (
    <Suspense fallback={<LoadingState message="Preparando simulador..." />}>
      <SimulatorClient />
    </Suspense>
  );
}
