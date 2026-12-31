import { Injectable } from '@nestjs/common';
import {
  LoginAttempts,
  LoginSource,
} from '../../application/ports/login-attempts';
import { TooManyLoginAttemptsException } from '../../domain/exceptions/too-many-login-attempts.exception';

const MINUTE = 60_000;
export const WINDOW_MINUTES = 15;
/** Por cuenta y origen: un tercero no puede bloquear la cuenta de otra persona. */
export const MAX_PER_ACCOUNT = 5;
/** Por origen: frena a quien prueba muchas cuentas. */
export const MAX_PER_IP = 20;
const CLEANUP_SIZE = 1_000;

interface Counter {
  count: number;
  expiresAt: number;
}

/**
 * Límite en memoria: alcanza para una sola instancia y se reinicia con ella.
 * Con varias instancias habría que implementar este puerto sobre Redis.
 */
@Injectable()
export class MemoryLoginAttempts extends LoginAttempts {
  private readonly counters = new Map<string, Counter>();

  register({ email, ip }: LoginSource): void {
    this.cleanUp();
    // Primero se revisan los dos límites y después se cuenta el intento.
    const limits: [string, number][] = [
      [this.ipKey(ip), MAX_PER_IP],
      [this.accountKey(email, ip), MAX_PER_ACCOUNT],
    ];
    for (const [key, max] of limits) {
      const counter = this.current(key);
      if (counter && counter.count >= max) {
        const minutes = Math.ceil((counter.expiresAt - Date.now()) / MINUTE);
        throw new TooManyLoginAttemptsException(minutes);
      }
    }
    for (const [key] of limits) this.increment(key);
  }

  succeed({ email, ip }: LoginSource): void {
    this.counters.delete(this.accountKey(email, ip));
    const byIp = this.current(this.ipKey(ip));
    if (byIp?.count) byIp.count--;
  }

  private increment(key: string): void {
    const counter = this.current(key);
    if (counter) {
      counter.count++;
    } else {
      const expiresAt = Date.now() + WINDOW_MINUTES * MINUTE;
      this.counters.set(key, { count: 1, expiresAt });
    }
  }

  private current(key: string): Counter | undefined {
    const counter = this.counters.get(key);
    return counter && counter.expiresAt > Date.now() ? counter : undefined;
  }

  private cleanUp(): void {
    if (this.counters.size < CLEANUP_SIZE) return;
    for (const key of this.counters.keys()) {
      if (!this.current(key)) this.counters.delete(key);
    }
  }

  private ipKey(ip: string): string {
    return `ip|${ip}`;
  }

  private accountKey(email: string, ip: string): string {
    return `account|${ip}|${email}`;
  }
}
