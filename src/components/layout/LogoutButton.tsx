"use client";

import { useState } from "react";

export function LogoutButton() {
  const [busy, setBusy] = useState(false);

  const logout = async () => {
    setBusy(true);
    try {
      await fetch("/api/logout", { method: "POST", credentials: "same-origin" });
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore: we still leave the page below.
    }
    window.location.assign("/login");
  };

  return (
    <button
      type="button"
      onClick={logout}
      disabled={busy}
      className="flex min-h-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-800 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-900/70"
    >
      Cerrar sesión
    </button>
  );
}
