import { Injectable } from '@nestjs/common';
import { PageRequest } from '../../../shared/domain/page';
import { UserNotFoundException } from '../domain/exceptions/user-not-found.exception';
import { User } from '../domain/user.entity';
import { UserFilters, UserRepository } from '../domain/user.repository';

@Injectable()
export class QueryUsersUseCase {
  constructor(private readonly users: UserRepository) {}

  async findById(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) throw new UserNotFoundException();
    return user;
  }

  /** Usuario vigente de una sesión, o null si fue desactivado o eliminado. */
  async findActive(id: string): Promise<User | null> {
    const user = await this.users.findById(id);
    return user?.isActive ? user : null;
  }

  async search(filters: UserFilters, page: PageRequest) {
    return this.users.search(filters, page);
  }
}
