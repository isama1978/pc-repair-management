import { UserRole } from '../../auth/domain/user.entity';

/** Usuario que ejecuta una operación. */
export interface Actor {
  userId: string;
  role: UserRole;
}
