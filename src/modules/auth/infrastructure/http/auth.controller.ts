import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
} from '@nestjs/common';
import { Public } from '../../../../shared/infrastructure/http/decorators/public.decorator';
import { LoginUseCase } from '../../application/login.use-case';
import { LoginDto } from './dto/login.dto';
import { toUserResponse } from './responses/user.response';

@Controller('auth')
export class AuthController {
  constructor(private readonly login: LoginUseCase) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async logIn(@Body() { email, password }: LoginDto, @Ip() ip: string) {
    const { token, user } = await this.login.execute({ email, password, ip });
    return { access_token: token, user: toUserResponse(user) };
  }
}
