export interface LoadingStateProps {
  message?: string;
}

export function LoadingState({
  message = "Cargando contenido clínico...",
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs"
    >
      <div
        aria-hidden="true"
        className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-teal-700"
      />
      <p className="mt-4 text-sm font-medium text-slate-700">{message}</p>
    </div>
  );
}
