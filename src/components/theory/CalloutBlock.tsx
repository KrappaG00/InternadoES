import type { ReactNode } from "react";

export interface CalloutBlockProps {
  variant: "pearl" | "redflag" | "info";
  title: string;
  children: ReactNode;
}

const STYLES = {
  pearl: {
    container: "border-teal-300 bg-teal-50/80 text-teal-950",
    badge: "bg-teal-700 text-white",
    icon: "◆",
  },
  redflag: {
    container: "border-red-300 bg-red-50/85 text-red-950",
    badge: "bg-red-700 text-white",
    icon: "▲",
  },
  info: {
    container: "border-sky-300 bg-sky-50/80 text-sky-950",
    badge: "bg-sky-700 text-white",
    icon: "●",
  },
} as const;

export function CalloutBlock({ variant, title, children }: CalloutBlockProps) {
  const s = STYLES[variant];
  return (
    <aside
      className={`rounded-xl border p-4 ${s.container}`}
      aria-label={title}
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-bold ${s.badge}`}
        >
          {s.icon}
        </span>
        <h4 className="text-sm font-extrabold tracking-tight">{title}</h4>
      </div>
      <div className="mt-2 text-sm leading-relaxed">{children}</div>
    </aside>
  );
}
