import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly authService: AuthService,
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
    const user = await this.authService.findActiveUser(payload.sub);
    if (!user) throw new UnauthorizedException();

    // Lo que retornes aquí se inyectará en req.user
    return { userId: user.id, email: user.email, role: user.role };
  }
}
