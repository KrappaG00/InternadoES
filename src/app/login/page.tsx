import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Iniciar sesión — Med8ES",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md items-center px-4 py-10">
      <section
        aria-labelledby="login-title"
        className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8"
      >
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-700 text-sm font-extrabold text-white"
          >
            M8
          </span>
          <div>
            <h1 id="login-title" className="text-xl font-extrabold text-slate-900 dark:text-white">
              Iniciar sesión
            </h1>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-800 dark:text-teal-300">
              Med8ES — Doctorado en Medicina
            </p>
          </div>
        </div>
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
          Ingresa con la cuenta que te fue asignada para acceder al portal.
        </p>
        <LoginForm />
        <p className="mt-5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Solo se usa una cookie de sesión estrictamente necesaria, sin datos
          personales. No se almacenan datos de las personas usuarias.
        </p>
      </section>
    </div>
  );
}
