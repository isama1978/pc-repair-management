import { UserRole } from '../../../../shared/domain/user-role';

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export abstract class TokenService {
  abstract sign(payload: TokenPayload): Promise<string>;
}
