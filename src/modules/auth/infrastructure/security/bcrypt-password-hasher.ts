import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PasswordHasher } from '../../application/ports/password-hasher';

const COST = 10;

@Injectable()
export class BcryptPasswordHasher extends PasswordHasher {
  private readonly decoy = bcrypt.hash('cuenta inexistente', COST);

  hash(password: string): Promise<string> {
    return bcrypt.hash(password, COST);
  }

  async matches(password: string, hash?: string): Promise<boolean> {
    const matches = await bcrypt.compare(password, hash ?? (await this.decoy));
    return hash !== undefined && matches;
  }
}
