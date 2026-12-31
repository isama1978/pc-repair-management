export interface PageRequest {
  page: number;
  limit: number;
}

export interface Page<T> {
  items: T[];
  /** Cantidad de resultados en todas las páginas. */
  total: number;
}
