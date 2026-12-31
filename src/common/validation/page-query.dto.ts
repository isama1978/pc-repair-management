import { Type } from 'class-transformer';
import { Allow, IsInt } from 'class-validator';
import { AtLeast, AtMost } from './decorators';

/** Parámetros comunes a todos los listados. */
export class PageQueryDto {
  @Type(() => Number)
  @IsInt()
  @AtLeast(1)
  @AtMost(1_000_000)
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @AtLeast(1)
  @AtMost(100)
  limit: number = 20;

  // Los usa nestjs-i18n para elegir el idioma.
  @Allow()
  lang?: string;

  @Allow()
  l?: string;
}
