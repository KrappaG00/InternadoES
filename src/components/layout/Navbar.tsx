"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { getInternadoSimulatorPath } from "@/lib/routes";
import { usePortal } from "@/lib/portal/store";
import type { UserRole } from "@/types/portal";
import { GlobalSearch } from "./GlobalSearch";
import { ThemeToggle } from "./ThemeToggle";
import { LogoutButton } from "./LogoutButton";
import { isLinkVisibleForRole, roleHome, type Role } from "@/lib/auth/policy";

const ROLE_LABELS: Record<UserRole, string> = {
  estudiante: "Estudiante",
  docente: "Docente",
  administrador: "Admin",
  invitado: "Invitado",
};

export function Navbar({ authRole = null }: { authRole?: Role | null }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { role, setRole } = usePortal();

  const internadoSimPath = getInternadoSimulatorPath();

  const allNavLinks: ReadonlyArray<{
    href: string;
    label: string;
    prefetch?: boolean;
  }> = [
    { href: "/", label: "Inicio" },
    { href: "/malla", label: "Malla" },
    { href: internadoSimPath, label: "Simulador de Internado" },
    { href: "/flashcards", label: "Flashcards", prefetch: false },
    { href: "/simuladores", label: "Simuladores", prefetch: false },
    { href: "/planificador", label: "Planificador", prefetch: false },
    { href: "/progreso", label: "Progreso", prefetch: false },
    { href: "/admin", label: "Admin", prefetch: false },
    { href: "/internado", label: "Internado" },
    { href: "/casos", label: "Casos" },
    { href: "/glosario", label: "Glosario" },
  ];
  const primaryNavLinks = allNavLinks.filter((item) =>
    isLinkVisibleForRole(item.href, authRole),
  );
  const isAdmin = authRole === "admin";

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  if (pathname === "/login") return null;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6">
        {/* Top bar: Brand + Global Search + Role Badge + Theme Toggle + Mobile Menu */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={authRole ? roleHome(authRole) : "/"}
            className="flex items-center gap-2.5 rounded-lg py-1 pr-2 text-slate-900 dark:text-slate-100"
          >
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-xs font-extrabold text-white shadow-xs dark:bg-teal-600"
            >
              M8
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-base">
                Med8ES
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                Doctorado en Medicina
              </span>
            </span>
          </Link>

          <div className="hidden flex-1 justify-end md:flex md:items-center md:gap-2.5">
            {isAdmin && <GlobalSearch />}

            {isAdmin && <button
              type="button"
              id="navbar-role-select"
              aria-label="Cambiar rol activo"
              onClick={() => {
                const keys = Object.keys(ROLE_LABELS) as UserRole[];
                const next = keys[(keys.indexOf(role) + 1) % keys.length] ?? "estudiante";
                setRole(next);
              }}
              className="flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-teal-900 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300 dark:hover:bg-slate-700"
            >
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                Rol:
              </span>
              <span>{ROLE_LABELS[role]}</span>
            </button>}

            <ThemeToggle />
            {authRole && <LogoutButton />}
          </div>

          {/* Mobile controls */}
          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-primary-nav"
              aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {mobileOpen ? "✕ Cerrar" : "☰ Menú"}
            </button>
          </div>
        </div>

        {/* Desktop navigation */}
        <nav
          aria-label="Navegación principal"
          className="mt-2 hidden border-t border-slate-100 pt-2 dark:border-slate-800 md:block"
        >
          <ul className="flex flex-wrap items-center gap-1">
            {primaryNavLinks.map((item) => {
              const active = isActive(item.href);
              const isInternadoSim = item.href === internadoSimPath;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={item.prefetch}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-9 items-center rounded-lg px-2.5 py-1.5 text-xs font-semibold transition lg:px-3 lg:text-sm ${
                      active
                        ? "bg-teal-50 text-teal-900 ring-1 ring-teal-200 dark:bg-teal-950/70 dark:text-teal-200 dark:ring-teal-700"
                        : isInternadoSim
                          ? "bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          id="mobile-primary-nav"
          aria-label="Navegación móvil"
          className="space-y-3 border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 md:hidden"
        >
          {isAdmin && <GlobalSearch />}

          {isAdmin && <button
            type="button"
            id="mobile-role-select"
            aria-label="Cambiar rol activo"
            onClick={() => {
              const keys = Object.keys(ROLE_LABELS) as UserRole[];
              const next = keys[(keys.indexOf(role) + 1) % keys.length] ?? "estudiante";
              setRole(next);
            }}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-teal-900 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300 dark:hover:bg-slate-700"
          >
            <span className="uppercase tracking-wide text-slate-700 dark:text-slate-200">
              Rol activo
            </span>
            <span>{ROLE_LABELS[role]}</span>
          </button>}

          <ul className="grid grid-cols-2 gap-1.5">
            {primaryNavLinks.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={item.prefetch}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-10 items-center rounded-lg px-3 py-2 text-xs font-semibold ${
                      active
                        ? "bg-teal-50 text-teal-900 ring-1 ring-teal-200 dark:bg-teal-950/70 dark:text-teal-200 dark:ring-teal-700"
                        : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          {authRole && (
            <div className="border-t border-slate-200 pt-2 dark:border-slate-800">
              <LogoutButton />
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
