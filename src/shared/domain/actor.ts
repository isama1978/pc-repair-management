import { UserRole } from './user-role';

/** Usuario que ejecuta una operación. */
export interface Actor {
  userId: string;
  role: UserRole;
}
