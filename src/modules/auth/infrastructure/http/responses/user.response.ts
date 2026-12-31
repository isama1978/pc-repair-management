import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../../../../shared/domain/user-role';
import { User } from '../../../domain/user.entity';

export class UserResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'ana@example.com' })
  email: string;

  @ApiProperty({ example: 'Ana Técnica' })
  fullName: string;

  @ApiProperty({ enum: UserRole })
  role: UserRole;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: Date;
}

export class LoginResponse {
  @ApiProperty({ description: 'Token para el encabezado Authorization.' })
  access_token: string;

  @ApiProperty()
  user: UserResponse;
}

/** Los campos se enumeran a propósito: el hash nunca debe salir. */
export const toUserResponse = (user: User): UserResponse => ({
  id: user.id!,
  email: user.email,
  fullName: user.fullName,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt!,
});
