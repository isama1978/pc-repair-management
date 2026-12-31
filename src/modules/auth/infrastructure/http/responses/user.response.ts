import { User } from '../../../domain/user.entity';

/** Los campos se enumeran a propósito: el hash nunca debe salir. */
export const toUserResponse = (user: User) => ({
  id: user.id,
  email: user.email,
  fullName: user.fullName,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
});
