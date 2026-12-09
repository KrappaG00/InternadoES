/**
 * Centralized internal route helpers for the UES Medicine Portal.
 * Preserves and integrates the existing Internado Admission Exam Simulator
 * without duplicating its logic or treating it as an external site.
 */

export function getInternadoSimulatorPath(): string {
  const configured = process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH?.trim();
  return configured && configured.length > 0 ? configured : "/simulador";
}
