import { applyDecorators, SetMetadata } from '@nestjs/common';
import { UserRole } from '../../../domain/user-role';
import { ApiErrors } from '../docs/api-errors.decorator';

export const ROLES_KEY = 'roles';

// Limita la ruta a los roles indicados. Sin él, alcanza con tener sesión.
export const Roles = (...roles: UserRole[]) =>
  applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    ApiErrors({ 403: ['FORBIDDEN'] }),
  );
