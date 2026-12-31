import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { QueryUsersUseCase } from '../../application/query-users.use-case';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly queryUsers: QueryUsersUseCase,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: { sub: string }) {
    // El token dura 8 horas: se consulta la base en cada pedido para que una
    // baja o un cambio de rol tengan efecto inmediato.
    const user = await this.queryUsers.findActive(payload.sub);
    if (!user) throw new UnauthorizedException();

    // Queda disponible como req.user
    return { userId: user.id, email: user.email, role: user.role };
  }
}
