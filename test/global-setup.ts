/**
 * Los e2e corren en una zona distinta de UTC, también en CI: así se detectan
 * las fechas que dependen de la hora local de la máquina.
 */
export default function globalSetup() {
  process.env.TZ = 'America/Argentina/Buenos_Aires';
}
