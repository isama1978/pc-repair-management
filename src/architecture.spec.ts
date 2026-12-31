import { readdirSync, readFileSync } from 'fs';
import { join, posix } from 'path';
import { preProcessFile } from 'typescript';

/*
  Regla de dependencias entre capas:

  - domain: solo otros dominios, sin ninguna librería.
  - application: domain y application. De las librerías, solo @nestjs/common.
  - infrastructure: puede usar las otras capas. De la infraestructura de otro
    módulo, solo las entidades de TypeORM, para declarar relaciones.
  - shared: no conoce a ningún módulo.
*/

const LAYERS = ['domain', 'application', 'infrastructure'];

const locate = (path: string) => {
  const parts = path.split('/');
  const module = parts[0] === 'modules' ? parts[1] : parts[0];
  return { module, layer: parts.find((part) => LAYERS.includes(part)) };
};

/** Motivo por el que un archivo no puede importar algo, o undefined si puede. */
function violation(file: string, specifier: string): string | undefined {
  const from = locate(file);
  if (specifier.startsWith('src/')) return 'usar rutas relativas';

  if (!specifier.startsWith('.')) {
    if (from.layer === 'domain') return 'el dominio no usa librerías';
    if (from.layer === 'application' && specifier !== '@nestjs/common') {
      return 'la aplicación solo usa @nestjs/common';
    }
    return undefined;
  }

  const target = posix.join(posix.dirname(file), specifier);
  const to = locate(target);
  if (from.module === 'shared' && to.module !== 'shared') {
    return 'shared no conoce a los módulos';
  }
  if (from.layer === 'domain' && to.layer !== 'domain') {
    return 'el dominio solo usa dominio';
  }
  if (
    from.layer === 'application' &&
    to.layer !== 'domain' &&
    to.layer !== 'application'
  ) {
    return 'la aplicación no usa infraestructura';
  }
  if (
    from.layer === 'infrastructure' &&
    to.layer === 'infrastructure' &&
    from.module !== to.module &&
    to.module !== 'shared' &&
    !target.endsWith('.orm-entity')
  ) {
    return 'los módulos no comparten infraestructura';
  }
  return undefined;
}

describe('Arquitectura', () => {
  const files = (readdirSync(__dirname, { recursive: true }) as string[])
    .map((file) => file.replace(/\\/g, '/'))
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'));

  it('todas las importaciones respetan las capas', () => {
    const imports = files.flatMap((file) =>
      preProcessFile(
        readFileSync(join(__dirname, file), 'utf8'),
      ).importedFiles.map(({ fileName }) => [file, fileName]),
    );
    const problems = imports.flatMap(([file, specifier]) => {
      const reason = violation(file, specifier);
      return reason ? [`${file} importa ${specifier}: ${reason}`] : [];
    });

    // Si el recorrido fallara, no habría importaciones y la regla pasaría igual.
    expect(imports.length).toBeGreaterThan(300);
    expect(problems).toEqual([]);
  });

  it('todo módulo tiene solo las tres capas y su archivo de módulo', () => {
    const outside = files.filter(
      (file) =>
        file.startsWith('modules/') &&
        !locate(file).layer &&
        !file.endsWith('.module.ts'),
    );
    expect(outside).toEqual([]);
  });

  it.each([
    ['modules/a/domain/x.ts', 'typeorm'],
    ['modules/a/domain/x.ts', '@nestjs/common'],
    ['modules/a/domain/x.ts', '../application/y'],
    ['modules/a/application/x.ts', '@nestjs/typeorm'],
    ['modules/a/application/x.ts', '../infrastructure/http/dto/y'],
    ['modules/a/application/x.ts', '../../b/infrastructure/y'],
    ['modules/a/application/x.ts', 'src/modules/a/domain/y'],
    ['modules/a/infrastructure/x.ts', '../../b/infrastructure/y.repository'],
    ['shared/domain/x.ts', '../../modules/a/domain/y'],
    ['shared/infrastructure/x.ts', '../../modules/a/domain/y'],
  ])('detecta que %s no puede importar %s', (file, specifier) => {
    expect(violation(file, specifier)).toBeDefined();
  });

  it.each([
    ['modules/a/domain/x.ts', '../../b/domain/y'],
    ['modules/a/application/x.ts', '../../b/domain/y.repository'],
    ['modules/a/application/x.ts', '../../../shared/application/unit-of-work'],
    ['modules/a/infrastructure/x.ts', '../../b/infrastructure/y.orm-entity'],
    ['modules/a/infrastructure/x.ts', 'typeorm'],
  ])('permite que %s importe %s', (file, specifier) => {
    expect(violation(file, specifier)).toBeUndefined();
  });
});
