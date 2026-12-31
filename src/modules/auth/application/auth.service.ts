import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserOrmEntity } from '../infrastructure/persistence/user.orm-entity';
import * as bcrypt from 'bcrypt';
import { InvalidCredentialsException } from '../domain/exceptions/invalid-credentials.exception';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly userRepository: Repository<UserOrmEntity>,
    private readonly jwtService: JwtService,
  ) {}

  async login(email: string, pass: string) {
    const user = await this.userRepository.findOneBy({ email });

    if (!user) {
      throw new InvalidCredentialsException();
    }

    // Compare plain password with hashed password in DB
    const isMatch = await bcrypt.compare(pass, user.passwordHash);
    if (!isMatch) {
      throw new InvalidCredentialsException();
    }

    // Mismo error que una credencial inválida, para no revelar que la cuenta existe
    if (!user.isActive) {
      throw new InvalidCredentialsException();
    }

    // Generate JWT Token
    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      access_token: await this.jwtService.signAsync(payload),
      user: {
        fullName: user.fullName,
        role: user.role,
      },
    };
  }

  /** Usuario vigente de una sesión, o null si fue desactivado o eliminado. */
  async findActiveUser(id: string) {
    return this.userRepository.findOneBy({ id, isActive: true });
  }
}
