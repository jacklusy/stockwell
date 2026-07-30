import { hash, verify } from '@node-rs/argon2';

import type { PasswordHasher } from '@/modules/identity/application/ports/password-hasher.port';

/**
 * argon2id via @node-rs/argon2 (prebuilt native bindings).
 * Same OWASP-recommended algorithm as the `argon2` package; chosen because
 * node-gyp builds of `argon2` fail on Windows without the C++ workload.
 * Algorithm 2 = Argon2id in @node-rs/argon2.
 */
const ARGON2ID = 2;

export class Argon2PasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return hash(plain, { algorithm: ARGON2ID });
  }

  async verify(passwordHash: string, plain: string): Promise<boolean> {
    try {
      return await verify(passwordHash, plain);
    } catch {
      return false;
    }
  }
}
