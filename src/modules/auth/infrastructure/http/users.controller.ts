import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrors } from '../../../../shared/infrastructure/http/docs/api-errors.decorator';
import { ApiPage } from '../../../../shared/infrastructure/http/docs/api-page.decorator';
import { Roles } from '../../../../shared/infrastructure/http/decorators/roles.decorator';
import { ParseIdPipe } from '../../../../shared/infrastructure/http/validation/pipes';
import { CreateUserUseCase } from '../../application/create-user.use-case';
import { QueryUsersUseCase } from '../../application/query-users.use-case';
import { UpdateUserUseCase } from '../../application/update-user.use-case';
import { UserRole } from '../../../../shared/domain/user-role';
import { CreateUserDto } from './dto/create-user.dto';
import { SearchUsersDto } from './dto/search-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { toUserResponse, UserResponse } from './responses/user.response';

@Roles(UserRole.ADMIN)
@ApiTags('Usuarios')
@ApiErrors({ 401: ['UNAUTHORIZED'] })
@Controller('users')
export class UsersController {
  constructor(
    private readonly queryUsers: QueryUsersUseCase,
    private readonly createUser: CreateUserUseCase,
    private readonly updateUser: UpdateUserUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Buscar usuarios' })
  @ApiPage(UserResponse)
  @ApiErrors({ 400: ['VALIDATION_ERROR'] })
  async search(@Query() query: SearchUsersDto) {
    const { page, limit, search, role, includeInactive } = query;
    const { items, total } = await this.queryUsers.search(
      { search, role, includeInactive },
      { page, limit },
    );
    return { items: items.map(toUserResponse), total, page, limit };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ver un usuario' })
  @ApiOkResponse({ type: UserResponse })
  @ApiErrors({ 400: ['INVALID_ID'], 404: ['USER_NOT_FOUND'] })
  async findOne(@Param('id', ParseIdPipe) id: string) {
    return toUserResponse(await this.queryUsers.findById(id));
  }

  @Post()
  @ApiOperation({ summary: 'Crear un usuario' })
  @ApiCreatedResponse({ type: UserResponse })
  @ApiErrors({
    400: ['VALIDATION_ERROR', 'PASSWORD_TOO_LONG'],
    409: ['EMAIL_ALREADY_EXISTS'],
  })
  async create(@Body() dto: CreateUserDto) {
    return toUserResponse(await this.createUser.execute(dto));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar un usuario' })
  @ApiOkResponse({ type: UserResponse })
  @ApiErrors({
    400: ['VALIDATION_ERROR', 'INVALID_ID', 'LAST_ADMIN_REQUIRED'],
    404: ['USER_NOT_FOUND'],
    409: ['EMAIL_ALREADY_EXISTS'],
  })
  async update(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return toUserResponse(await this.updateUser.execute(id, dto));
  }

  @Patch(':id/deactivate')
  @ApiOperation({ summary: 'Quitar el acceso' })
  @ApiOkResponse({ type: UserResponse })
  @ApiErrors({
    400: ['INVALID_ID', 'LAST_ADMIN_REQUIRED'],
    404: ['USER_NOT_FOUND'],
  })
  async deactivate(@Param('id', ParseIdPipe) id: string) {
    return toUserResponse(await this.updateUser.setActive(id, false));
  }

  @Patch(':id/activate')
  @ApiOperation({ summary: 'Devolver el acceso' })
  @ApiOkResponse({ type: UserResponse })
  @ApiErrors({ 400: ['INVALID_ID'], 404: ['USER_NOT_FOUND'] })
  async activate(@Param('id', ParseIdPipe) id: string) {
    return toUserResponse(await this.updateUser.setActive(id, true));
  }
}
