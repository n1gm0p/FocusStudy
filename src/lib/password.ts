import { hash, verify, type Algorithm, type Options } from "@node-rs/argon2";

// Algorithm is an ambient const enum, so it cannot be imported as a value here.
const ARGON2ID = 2 as Algorithm;

/** OWASP-recommended Argon2id baseline: 19 MiB, 2 iterations, 1 lane. */
const ARGON2_OPTIONS: Options = {
  algorithm: ARGON2ID,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

/**
 * Argon2id hash of a value nobody can sign in with. Verifying against it makes a
 * failed lookup cost the same as a wrong password, so response time does not
 * reveal whether an account exists.
 */
const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$s+NRshJ2v0A2tNpHDL5OjQ$gFptc9bDWqI5gh/z/yUrrD4XJSq90u8ENt4Z8wtT0n0";

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  try {
    return await verify(passwordHash, password, ARGON2_OPTIONS);
  } catch {
    // Malformed or legacy hash: treat as a failed attempt, never as a match.
    return false;
  }
}

export async function burnPasswordTiming(password: string): Promise<void> {
  await verifyPassword(password, DUMMY_HASH);
}
