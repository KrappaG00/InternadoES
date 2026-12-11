"use client";

import { useState, type FormEvent } from "react";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: String(form.get("username") ?? ""),
          password: String(form.get("password") ?? ""),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { redirect?: string };
        window.location.assign(data.redirect ?? "/");
        return;
      }
      setError(
        res.status === 429
          ? "Demasiados intentos. Inténtalo de nuevo más tarde."
          : res.status === 503
            ? "Falta configurar SESSION_SECRET en las variables de entorno del servidor (Vercel)."
            : "Usuario o contraseña incorrectos.",
      );
    } catch {
      setError("No se pudo iniciar sesión. Revisa tu conexión e inténtalo de nuevo.");
    }
    setBusy(false);
  };

  const inputClass =
    "mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-2 focus:outline-teal-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100";

  return (
    <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
      <div>
        <label htmlFor="username" className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          Usuario
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-describedby={error ? "login-error" : undefined}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-describedby={error ? "login-error" : undefined}
          className={inputClass}
        />
      </div>
      {error && (
        <p
          id="login-error"
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="min-h-11 w-full rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
      >
        {busy ? "Verificando…" : "Entrar"}
      </button>
    </form>
  );
}
