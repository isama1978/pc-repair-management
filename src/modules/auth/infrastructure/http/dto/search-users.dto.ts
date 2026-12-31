import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import {
  IsBooleanText,
  IsOneOf,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';
import { PageQueryDto } from '../../../../../shared/infrastructure/http/validation/page-query.dto';
import { UserRole } from '../../../../../shared/domain/user-role';

export class SearchUsersDto extends PageQueryDto {
  /** Parte del nombre o del email. */
  @Trim()
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  search?: string;

  @IsOneOf(UserRole)
  @IsOptional()
  role?: UserRole;

  @IsBooleanText()
  @IsOptional()
  includeInactive?: boolean;
}
