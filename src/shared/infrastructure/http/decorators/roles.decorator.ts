import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../../domain/user-role';

export const ROLES_KEY = 'roles';

// Limita la ruta a los roles indicados. Sin él, alcanza con tener sesión.
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
