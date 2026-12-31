import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { EmailAlreadyExistsException } from '../domain/exceptions/email-already-exists.exception';
import { LastAdminException } from '../domain/exceptions/last-admin.exception';
import { UserNotFoundException } from '../domain/exceptions/user-not-found.exception';
import { ensureValidPassword } from '../domain/password';
import { User, UserData } from '../domain/user.entity';
import { UserRepository } from '../domain/user.repository';
import { PasswordHasher } from './ports/password-hasher';

@Injectable()
export class UpdateUserUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute(
    id: string,
    { password, ...data }: Partial<UserData> & { password?: string },
  ): Promise<User> {
    let passwordHash: string | undefined;
    if (password !== undefined) {
      ensureValidPassword(password);
      // Es lento a propósito: se hace antes de abrir la transacción.
      passwordHash = await this.hasher.hash(password);
    }

    return this.change(id, async (user) => {
      user.update(data);
      if (passwordHash) user.changePassword(passwordHash);
      if (data.email !== undefined) await this.ensureEmailIsFree(user);
    });
  }

  async setActive(id: string, isActive: boolean): Promise<User> {
    return this.change(id, (user) =>
      isActive ? user.activate() : user.deactivate(),
    );
  }

  private change(
    id: string,
    apply: (user: User) => void | Promise<void>,
  ): Promise<User> {
    return this.unitOfWork.run(async () => {
      // Siempre primero los administradores, para evitar bloqueos cruzados.
      const admins = await this.users.findActiveAdminsForUpdate();
      const user = await this.users.findByIdForUpdate(id);
      if (!user) throw new UserNotFoundException();

      const wasActiveAdmin = user.isActiveAdmin;
      await apply(user);
      const isLastAdmin = admins.every((admin) => admin.id === id);
      if (wasActiveAdmin && !user.isActiveAdmin && isLastAdmin) {
        throw new LastAdminException();
      }

      await this.users.update(user);
      return user;
    });
  }

  private async ensureEmailIsFree(user: User): Promise<void> {
    const owner = await this.users.findByEmail(user.email);
    if (owner && owner.id !== user.id) {
      throw new EmailAlreadyExistsException(user.email);
    }
  }
}
