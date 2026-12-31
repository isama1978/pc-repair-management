import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const DESCRIPTION = `
API para gestionar un taller de reparación de PCs: clientes, inventario, órdenes y usuarios.

**Para probarla:** ingresá con \`POST /auth/login\`, copiá \`access_token\` y pegalo en **Authorize**. La sesión dura 8 horas.

**Roles:** \`TECH\` gestiona clientes y sus propias órdenes. \`ADMIN\` también gestiona el inventario, los usuarios y cualquier orden.

**Estados de una orden:** \`RECIBIDO\` → \`DIAGNOSTICANDO\` → \`PRESUPUESTADO\` → \`REPARANDO\` → \`TESTEANDO\` → \`LISTO\` → \`ENTREGADO\`. Puede pasar por \`ESPERANDO_REPUESTO\`, y se puede cancelar hasta antes de \`LISTO\`.

**Idioma de los mensajes:** encabezado \`Accept-Language\` o parámetro \`lang\`, con \`es\` o \`en\`.
`;

/** Documentación interactiva en /docs y OpenAPI en /docs/json. */
export function setupDocs(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Taller de reparación de PCs')
    .setDescription(DESCRIPTION)
    .setVersion('1.0')
    .addBearerAuth()
    .addSecurityRequirements('bearer')
    .build();

  SwaggerModule.setup(
    'docs',
    app,
    () => SwaggerModule.createDocument(app, config),
    {
      jsonDocumentUrl: 'docs/json',
      customSiteTitle: 'Taller de reparación de PCs · API',
      swaggerOptions: { persistAuthorization: true },
    },
  );
}
