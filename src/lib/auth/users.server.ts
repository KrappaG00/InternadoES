import "server-only";
import { verifyPassword } from "./password";
import type { Role } from "./policy";

/**
 * Accounts. ONLY salted scrypt hashes live here — never plaintext passwords.
 * Hash format: scrypt$N$r$p$salt$hash (see ./password.ts).
 */
const USERS: Readonly<Record<string, { role: Role; hash: string }>> = {
  "admin": { role: "admin", hash: "scrypt$16384$8$1$fZBn3oofSMFgshBNCH2Tqw$E4TLGRC0WL9joMAFtTcUhI2C-mgvi65V9TD3_NHbJzk" },
  "EstudianteTester_UES": { role: "tester", hash: "scrypt$16384$8$1$t1IaeMU78Yd0QR5BmQYPCA$80KLvCK3Tky5DHq2P0CJbWBfwOeBz48XTSzeuOBaJLc" },
  "EstudianteTester_UNIVO": { role: "tester", hash: "scrypt$16384$8$1$TB1HtXG_KswiZ7Fq17YpZA$q_Pebucosz7FIspGZ_PtVg0M5dl6-UNsZQ5MvZHMu6g" },
  "EstudianteTester_UGB": { role: "tester", hash: "scrypt$16384$8$1$nWb10AY4zG6bQBu82mPExw$zFZfF0jQmFzJqFsG6FbfAbzVi3ZLlFLooLXfsNu9EvY" },
  "EstudianteTester4": { role: "tester", hash: "scrypt$16384$8$1$vo4KGCosDD4D8Nkxmv4exg$vysO_DngzGT_ijazrWpeP7IXhN3sSg3HbAoFGcrOrZ0" },
  "EstudianteTester5": { role: "tester", hash: "scrypt$16384$8$1$Ta8vaaSJteq0zHt9tY9xqQ$bCgO6ALGieajH3_AqZ8uQ0g0vjiQdGtO8gvdDWy0aaI" },
};

/** Hash of a random throwaway password, used to equalise timing for unknown users. */
const DUMMY_HASH =
  "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export interface AuthResult {
  role: Role;
  /** Opaque session id (not the username). */
  id: string;
}

/** Returns the role for valid credentials, else null. Same work for known/unknown users. */
export async function authenticate(username: unknown, password: unknown): Promise<AuthResult | null> {
  if (typeof username !== "string" || typeof password !== "string") return null;
  if (username.length === 0 || username.length > 100 || password.length === 0 || password.length > 200) return null;
  const user = Object.hasOwn(USERS, username) ? USERS[username] : undefined;
  const ok = await verifyPassword(password, user ? user.hash : DUMMY_HASH);
  if (!user || !ok) return null;
  return { role: user.role, id: user.role };
}
