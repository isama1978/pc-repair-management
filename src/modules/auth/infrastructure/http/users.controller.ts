import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../../../../shared/infrastructure/http/decorators/roles.decorator';
import { ParseIdPipe } from '../../../../shared/infrastructure/http/validation/pipes';
import { CreateUserUseCase } from '../../application/create-user.use-case';
import { QueryUsersUseCase } from '../../application/query-users.use-case';
import { UpdateUserUseCase } from '../../application/update-user.use-case';
import { UserRole } from '../../../../shared/domain/user-role';
import { CreateUserDto } from './dto/create-user.dto';
import { SearchUsersDto } from './dto/search-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { toUserResponse } from './responses/user.response';

@Roles(UserRole.ADMIN)
@Controller('users')
export class UsersController {
  constructor(
    private readonly queryUsers: QueryUsersUseCase,
    private readonly createUser: CreateUserUseCase,
    private readonly updateUser: UpdateUserUseCase,
  ) {}

  @Get()
  async search(@Query() query: SearchUsersDto) {
    const { page, limit, search, role, includeInactive } = query;
    const { items, total } = await this.queryUsers.search(
      { search, role, includeInactive },
      { page, limit },
    );
    return { items: items.map(toUserResponse), total, page, limit };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIdPipe) id: string) {
    return toUserResponse(await this.queryUsers.findById(id));
  }

  @Post()
  async create(@Body() dto: CreateUserDto) {
    return toUserResponse(await this.createUser.execute(dto));
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return toUserResponse(await this.updateUser.execute(id, dto));
  }

  @Patch(':id/deactivate')
  async deactivate(@Param('id', ParseIdPipe) id: string) {
    return toUserResponse(await this.updateUser.setActive(id, false));
  }

  @Patch(':id/activate')
  async activate(@Param('id', ParseIdPipe) id: string) {
    return toUserResponse(await this.updateUser.setActive(id, true));
  }
}
