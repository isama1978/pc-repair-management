import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiErrors } from '../../../../shared/infrastructure/http/docs/api-errors.decorator';
import { Public } from '../../../../shared/infrastructure/http/decorators/public.decorator';
import { LoginUseCase } from '../../application/login.use-case';
import { LoginDto } from './dto/login.dto';
import { LoginResponse, toUserResponse } from './responses/user.response';

@ApiTags('Sesión')
@Controller('auth')
export class AuthController {
  constructor(private readonly login: LoginUseCase) {}

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Iniciar sesión', security: [] })
  @ApiOkResponse({ type: LoginResponse })
  @ApiErrors({
    400: ['VALIDATION_ERROR'],
    401: ['INVALID_CREDENTIALS'],
    429: ['TOO_MANY_LOGIN_ATTEMPTS'],
  })
  @HttpCode(HttpStatus.OK)
  async logIn(@Body() { email, password }: LoginDto, @Ip() ip: string) {
    const { token, user } = await this.login.execute({ email, password, ip });
    return { access_token: token, user: toUserResponse(user) };
  }
}
