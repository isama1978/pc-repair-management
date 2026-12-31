import { ApiProperty } from '@nestjs/swagger';

export class ErrorDetail {
  @ApiProperty({ example: 'phone' })
  field: string;

  @ApiProperty({ example: 'No puede estar vacío.' })
  message: string;
}

/** Formato único de todas las respuestas de error. */
export class ErrorResponse {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ description: 'Código estable, igual en todos los idiomas.' })
  code: string;

  @ApiProperty({ description: 'Mensaje en el idioma pedido.' })
  message: string;

  @ApiProperty({
    type: [ErrorDetail],
    description:
      'Un elemento por cada problema de validación; vacío en los demás errores.',
  })
  details: ErrorDetail[];

  @ApiProperty({ example: '2026-03-15T12:00:00.000Z' })
  timestamp: string;
}
