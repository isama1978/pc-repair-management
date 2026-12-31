import { Injectable } from '@nestjs/common';
import { InvalidCredentialsException } from '../domain/exceptions/invalid-credentials.exception';
import { normalizeEmail, User } from '../domain/user.entity';
import { UserRepository } from '../domain/user.repository';
import { LoginAttempts } from './ports/login-attempts';
import { PasswordHasher } from './ports/password-hasher';
import { TokenService } from './ports/token-service';

export interface LoginCommand {
  email: string;
  password: string;
  ip: string;
}

@Injectable()
export class LoginUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly attempts: LoginAttempts,
  ) {}

  async execute(command: LoginCommand): Promise<{ token: string; user: User }> {
    const source = { email: normalizeEmail(command.email), ip: command.ip };
    this.attempts.register(source);

    const user = await this.users.findByEmail(source.email);
    const matches = await this.hasher.matches(
      command.password,
      user?.passwordHash,
    );
    // El mismo error en todos los casos, para no revelar que la cuenta existe.
    if (!user || !matches || !user.isActive) {
      throw new InvalidCredentialsException();
    }
    this.attempts.succeed(source);

    const { id, email, role } = user;
    return { token: await this.tokens.sign({ sub: id!, email, role }), user };
  }
}
