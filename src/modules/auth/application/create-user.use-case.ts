import { Injectable } from '@nestjs/common';
import { EmailAlreadyExistsException } from '../domain/exceptions/email-already-exists.exception';
import { ensureValidPassword } from '../domain/password';
import { User, UserData } from '../domain/user.entity';
import { UserRepository } from '../domain/user.repository';
import { PasswordHasher } from './ports/password-hasher';

@Injectable()
export class CreateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute({
    password,
    ...data
  }: UserData & { password: string }): Promise<User> {
    ensureValidPassword(password);
    const user = User.create({
      ...data,
      passwordHash: await this.hasher.hash(password),
    });
    // La base también lo impide, pero solo si coinciden las mayúsculas.
    if (await this.users.findByEmail(user.email)) {
      throw new EmailAlreadyExistsException(user.email);
    }
    return this.users.save(user);
  }
}
