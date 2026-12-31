import { Page, PageRequest } from '../../../shared/domain/page';
import { User } from './user.entity';
import { UserRole } from '../../../shared/domain/user-role';

export interface UserFilters {
  /** Parte del nombre o del email. */
  search?: string;
  role?: UserRole;
  includeInactive?: boolean;
}

export abstract class UserRepository {
  abstract findById(id: string): Promise<User | null>;
  /** Bloquea al usuario hasta que termine la transacción. Usar dentro de UnitOfWork. */
  abstract findByIdForUpdate(id: string): Promise<User | null>;
  /** No distingue mayúsculas. */
  abstract findByEmail(email: string): Promise<User | null>;
  /**
   * Bloquea a todos los administradores activos. Así, dos cambios simultáneos
   * no pueden dejar al sistema sin ninguno. Usar dentro de UnitOfWork.
   */
  abstract findActiveAdminsForUpdate(): Promise<User[]>;
  abstract search(filters: UserFilters, page: PageRequest): Promise<Page<User>>;
  abstract save(user: User): Promise<User>;
  abstract update(user: User): Promise<void>;
}
