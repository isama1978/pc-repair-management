import { ILike } from 'typeorm';

/** Busca el texto en cualquier parte, sin distinguir mayúsculas. */
export const contains = (text: string) =>
  // % y _ son comodines en SQL: se escapan para buscarlos tal cual.
  ILike(`%${text.replace(/[\\%_]/g, '\\$&')}%`);
