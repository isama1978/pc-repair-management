import { ApiHideProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Allow, IsInt } from 'class-validator';
import { AtLeast, AtMost } from './decorators';

/** Parámetros comunes a todos los listados. */
export class PageQueryDto {
  @ApiPropertyOptional({ type: 'integer', default: 1 })
  @Type(() => Number)
  @IsInt()
  @AtLeast(1)
  @AtMost(1_000_000)
  page: number = 1;

  @ApiPropertyOptional({ type: 'integer', default: 20 })
  @Type(() => Number)
  @IsInt()
  @AtLeast(1)
  @AtMost(100)
  limit: number = 20;

  // Los usa nestjs-i18n para elegir el idioma.
  @ApiPropertyOptional({
    enum: ['es', 'en'],
    description: 'Idioma de los mensajes.',
  })
  @Allow()
  lang?: string;

  @ApiHideProperty()
  @Allow()
  l?: string;
}
