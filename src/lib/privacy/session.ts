/**
 * Zero-PII Privacy Layer for InternadoES
 * Compliant with El Salvador's Ley para la Protección de Datos Personales
 * (Decreto Legislativo N.° 144) & Art. 2 of the Constitution.
 *
 * - Default: 100% ephemeral in-memory state (lost on reload/tab close).
 * - Optional: Opt-in sessionStorage persistence (OFF by default, cleared on tab close).
 * - ZERO localStorage and ZERO client-side cookies; the only cookie is the
 *   strictly necessary HttpOnly signed login-session cookie set by the server.
 */

const STORAGE_PREFIX = "internadoes_session_";
const OPT_IN_FLAG_KEY = `${STORAGE_PREFIX}opt_in`;

const memoryStore = new Map<string, unknown>();
let persistenceEnabled = false;

function getSafeSessionStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    const storage = window.sessionStorage;
    // Probe access in case browser blocks storage in strict/incognito modes
    const probeKey = `${STORAGE_PREFIX}probe`;
    storage.setItem(probeKey, "1");
    storage.removeItem(probeKey);
    return storage;
  } catch {
    return null;
  }
}

export function isSessionPersistenceEnabled(): boolean {
  const storage = getSafeSessionStorage();
  if (storage) {
    try {
      const flag = storage.getItem(OPT_IN_FLAG_KEY);
      if (flag === "true") {
        persistenceEnabled = true;
      }
    } catch {
      // Ignore storage errors
    }
  }
  return persistenceEnabled;
}

export function setSessionPersistenceEnabled(enabled: boolean): void {
  persistenceEnabled = enabled;
  const storage = getSafeSessionStorage();
  if (!storage) return;

  try {
    if (enabled) {
      storage.setItem(OPT_IN_FLAG_KEY, "true");
      // Flush current in-memory keys into sessionStorage
      for (const [k, v] of memoryStore.entries()) {
        storage.setItem(`${STORAGE_PREFIX}${k}`, JSON.stringify(v));
      }
    } else {
      // Clear any persisted sessionStorage entries when user opts out
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && key.startsWith(STORAGE_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        storage.removeItem(key);
      }
    }
  } catch {
    // Graceful no-op when storage is blocked or quota exceeded
  }
}

export function saveEphemeralData<T>(key: string, value: T): void {
  memoryStore.set(key, value);
  if (!isSessionPersistenceEnabled()) return;

  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    storage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore quota / blocked storage errors
  }
}

export function loadEphemeralData<T>(key: string): T | null {
  if (memoryStore.has(key)) {
    return memoryStore.get(key) as T;
  }
  if (!isSessionPersistenceEnabled()) return null;

  const storage = getSafeSessionStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    memoryStore.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  memoryStore.clear();
  persistenceEnabled = false;
  const storage = getSafeSessionStorage();
  if (!storage) return;

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      storage.removeItem(key);
    }
  } catch {
    // Graceful no-op
  }
}

export const PRIVACY_NOTICE_SUMMARY = {
  title: "Aviso de Privacidad — Cero Almacenamiento de Datos",
  legalBasis:
    "Cumplimiento estricto del Art. 2 de la Constitución de la República de El Salvador y la Ley para la Protección de Datos Personales (Decreto Legislativo N.° 144).",
  principles: [
    "El acceso requiere usuario y contraseña de una cuenta asignada; no solicitamos nombre, DUI ni correo electrónico, y no almacenamos datos personales de las personas usuarias.",
    "Usamos una única cookie de sesión estrictamente necesaria (HttpOnly, SameSite=Strict, firmada, 8 horas como máximo, sin datos personales: solo un rol y un identificador opaco) para mantener el inicio de sesión; se elimina al cerrar sesión. No usamos cookies de analítica ni de terceros, píxeles ni bases de datos de usuarios.",
    "Tu progreso vive únicamente en memoria temporal del navegador (o en sessionStorage si activas explícitamente la opción local) y se elimina al cerrar la pestaña o pulsar «Borrar sesión».",
    "La exportación a PDF se genera 100% en tu dispositivo sin enviar información por la red.",
  ],
} as const;
