import type { ReactNode } from "react";

export type BadgeVariant =
  | "neutral"
  | "teal"
  | "estable"
  | "alerta"
  | "critico"
  | "recuperacion";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-slate-100 text-slate-800 border-slate-200",
  teal: "bg-teal-50 text-teal-800 border-teal-200",
  estable: "bg-emerald-50 text-emerald-800 border-emerald-200",
  alerta: "bg-amber-50 text-amber-900 border-amber-300",
  critico: "bg-red-50 text-red-800 border-red-300",
  recuperacion: "bg-sky-50 text-sky-800 border-sky-200",
};

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function Badge({
  children,
  variant = "neutral",
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
