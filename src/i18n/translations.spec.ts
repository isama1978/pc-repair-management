import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

type Messages = Record<string, string>;

const load = (lang: string, file: string) =>
  JSON.parse(readFileSync(join(__dirname, lang, file), 'utf8')) as Messages;

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

/** Códigos de error que usa el código: excepciones y mapa del filtro. */
const usedCodes = () => {
  const root = join(__dirname, '..');
  const files = (readdirSync(root, { recursive: true }) as string[]).filter(
    (file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'),
  );
  const pattern =
    /(?:Exception|super)\(\s*'([^']+)'|(?:code: |\d{3}: |\?\? )'([A-Z_]{6,})'/g;
  return new Set(
    files.flatMap((file) =>
      [...readFileSync(join(root, file), 'utf8').matchAll(pattern)].map(
        (match) => match[1] ?? match[2],
      ),
    ),
  );
};

describe('Traducciones', () => {
  it.each(['errors.json', 'validation.json'])(
    '%s tiene las mismas claves y variables en ambos idiomas',
    (file) => {
      const [es, en] = [load('es', file), load('en', file)];

      expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
      for (const key of Object.keys(es)) {
        expect([key, placeholders(es[key])]).toEqual([
          key,
          placeholders(en[key]),
        ]);
      }
    },
  );

  it('todo código de error usado está traducido', () => {
    const codes = [...usedCodes()];
    const es = load('es', 'errors.json');

    expect(codes).toEqual(
      expect.arrayContaining([
        'ORDER_NOT_FOUND',
        'INTERNAL_SERVER_ERROR',
        'ROUTE_NOT_FOUND',
      ]),
    );
    expect(codes.filter((code) => !(code in es))).toEqual([]);
  });
});
