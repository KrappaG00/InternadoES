import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PRIVACY_NOTICE_SUMMARY,
  clearSession,
  isSessionPersistenceEnabled,
  loadEphemeralData,
  saveEphemeralData,
  setSessionPersistenceEnabled,
} from "@/lib/privacy/session";

describe("Privacy Session Helper (El Salvador Decreto 144/2024)", () => {
  beforeEach(() => {
    clearSession();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearSession();
  });

  it("defaults to persistence OFF and stores data purely in memory", () => {
    expect(isSessionPersistenceEnabled()).toBe(false);
    saveEphemeralData("exam_answers", { q1: "opt-1" });
    expect(loadEphemeralData<{ q1: string }>("exam_answers")).toEqual({
      q1: "opt-1",
    });

    clearSession();
    expect(loadEphemeralData("exam_answers")).toBeNull();
  });

  it("uses sessionStorage only when explicitly opted in, never localStorage or cookies", () => {
    const store = new Map<string, string>();
    const mockSessionStorage = {
      get length() {
        return store.size;
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    };

    const localStorageSetSpy = vi.fn();
    vi.stubGlobal("window", {
      sessionStorage: mockSessionStorage,
      localStorage: { setItem: localStorageSetSpy },
    });

    // When OFF, nothing written to sessionStorage
    saveEphemeralData("progress", { step: 2 });
    expect(store.size).toBe(0);

    // Enable opt-in persistence
    setSessionPersistenceEnabled(true);
    expect(isSessionPersistenceEnabled()).toBe(true);
    expect(store.get("internadoes_session_opt_in")).toBe("true");
    expect(store.get("internadoes_session_progress")).toBe(
      JSON.stringify({ step: 2 })
    );
    expect(localStorageSetSpy).not.toHaveBeenCalled();

    // Clear session wipes everything
    clearSession();
    expect(store.size).toBe(0);
    expect(isSessionPersistenceEnabled()).toBe(false);
  });

  it("degrades gracefully when sessionStorage throws (incognito / blocked storage)", () => {
    vi.stubGlobal("window", {
      sessionStorage: {
        setItem: () => {
          throw new Error("SecurityError: Storage disabled");
        },
        getItem: () => {
          throw new Error("SecurityError: Storage disabled");
        },
        removeItem: () => {},
        length: 0,
        key: () => null,
      },
    });

    expect(() => setSessionPersistenceEnabled(true)).not.toThrow();
    expect(() => saveEphemeralData("k", 123)).not.toThrow();
    expect(loadEphemeralData<number>("k")).toBe(123);
    expect(() => clearSession()).not.toThrow();
  });

  it("includes Decreto N.° 144 legal basis in PRIVACY_NOTICE_SUMMARY", () => {
    expect(PRIVACY_NOTICE_SUMMARY.legalBasis).toContain("Decreto Legislativo N.° 144");
    expect(PRIVACY_NOTICE_SUMMARY.principles.length).toBeGreaterThanOrEqual(3);
  });
});
