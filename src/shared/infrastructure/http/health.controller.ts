import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Public } from './decorators/public.decorator';
import { ApiErrors } from './docs/api-errors.decorator';

const DATABASE_TIMEOUT = 5_000;

export class HealthResponse {
  @ApiProperty({ example: 'ok' })
  status: string;
}

@ApiTags('Estado')
@Public()
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly dataSource: DataSource) {}

  // No consulta la base: el hosting la llama todo el tiempo, y una base que se
  // suspende sin uso (como Neon) quedaría siempre encendida.
  @Get()
  @ApiOperation({ summary: 'Saber si la API responde', security: [] })
  @ApiOkResponse({ type: HealthResponse })
  check(): HealthResponse {
    return { status: 'ok' };
  }

  @Get('ready')
  @ApiOperation({
    summary: 'Saber si la API puede usar la base de datos',
    security: [],
  })
  @ApiOkResponse({ type: HealthResponse })
  @ApiErrors({ 503: ['SERVICE_UNAVAILABLE'] })
  async ready(): Promise<HealthResponse> {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        this.dataSource.query('SELECT 1'),
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('La base no respondió a tiempo')),
            DATABASE_TIMEOUT,
          );
        }),
      ]);
      return { status: 'ok' };
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : error);
      throw new ServiceUnavailableException();
    } finally {
      clearTimeout(timer);
    }
  }
}
