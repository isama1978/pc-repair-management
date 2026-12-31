import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import {
  IsBooleanText,
  IsOneOf,
  Trim,
} from '../../../../../common/validation/decorators';
import { PageQueryDto } from '../../../../../common/validation/page-query.dto';
import { UserRole } from '../../../domain/user.entity';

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
