/**
 * Puerto para ejecutar varias escrituras como una sola operación.
 *
 * Todo lo que los repositorios hagan dentro de `work` comparte la transacción:
 * si `work` falla, no queda ningún cambio.
 */
export abstract class UnitOfWork {
  abstract run<T>(work: () => Promise<T>): Promise<T>;
}
