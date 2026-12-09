"use client";

import { useEffect } from "react";

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    let cancelled = false;

    const register = async () => {
      try {
        if (cancelled) return;
        await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      } catch {
        // Ignore registration failures in restricted or non-HTTPS test environments
      }
    };

    register();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
