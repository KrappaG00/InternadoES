import Link from "next/link";

export interface EmptyStateProps {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
  onRetry?: () => void;
}

export function EmptyState({
  title,
  description,
  actionHref,
  actionLabel,
  onRetry,
}: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
      <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
        {description}
      </p>
      {(onRetry || (actionHref && actionLabel)) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Reintentar
            </button>
          )}
          {actionHref && actionLabel && (
            <Link
              href={actionHref}
              className="inline-flex min-h-10 items-center rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {actionLabel}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
