# Progreso del backend

- **Actualizado:** 31/12/2026, con el PR #12
- **Base:** historias, errores y reglas definidos en [analisis-backend.md](analisis-backend.md)

Las historias no se hacen en orden numérico: se agrupan por tema para que cada PR sea coherente. Este registro indica qué está hecho, en qué PR y qué falta. **Se actualiza en cada PR.**

**Estados:** ✅ completa · 🟡 parcial · ⬜ pendiente
**Prioridad:** 🔴 imprescindible para el MVP · 🟡 importante · 🟢 opcional

## 1. Resumen

| | ✅ | 🟡 | ⬜ | Total |
|---|---|---|---|---|
| **Historias del MVP (🔴)** | 20 | 4 | 3 | 27 |
| Todas las historias | 20 | 6 | 12 | 38 |
| Errores (BUG) | 34 | 1 | 0 | 35 |
| Refactorizaciones (REF) | 14 | 6 | 8 | 28 |
| Funcionalidad faltante (FAL) | 8 | 2 | 3 | 13 |
| Sugerencias (MEJ) | 2 | 0 | 14 | 16 |

Criterios de aceptación cumplidos: **71 de 103**. Están marcados uno por uno en la [sección 10 del análisis](analisis-backend.md#10-historias-de-usuario).

**Lo que falta para el MVP:** HU-06 (arquitectura), HU-07 (inicio de sesión), HU-09 (usuarios), HU-22 (diagnóstico), HU-31 (tests), HU-33 (Swagger) y HU-34 (README). También conviene HU-02 (datos de demostración), que no es imprescindible, pero facilita probar el proyecto.

## 2. Historias por etapa

### Etapa 1. Poder trabajar: 2 de 2

| Historia | Prioridad | Estado | Criterios | PR | Qué falta |
|---|---|---|---|---|---|
| HU-01 · Levantar el proyecto desde cero | 🔴 | ✅ | 5/5 | #4 | — |
| HU-32 · Validar cada cambio en CI | 🔴 | ✅ | 2/2 | #4 | — |

### Etapa 2. Cimientos: 3 de 4

| Historia | Prioridad | Estado | Criterios | PR | Qué falta |
|---|---|---|---|---|---|
| HU-03 · Ejecutar operaciones de forma atómica | 🔴 | ✅ | 4/4 | #7 | — |
| HU-04 · Recibir errores claros y consistentes | 🔴 | ✅ | 4/4 | #10 | — |
| HU-05 · Recibir respuestas con un formato estable | 🔴 | ✅ | 3/3 | #10 | — |
| HU-06 · Respetar la arquitectura hexagonal | 🔴 | 🟡 | 2/5 | #7, #10, #12 | Sacar TypeORM, bcrypt y JWT de `auth/application`, y el DTO HTTP de la edición de órdenes. Limpiar código muerto y nombres. Agregar la regla automática entre capas |

### Etapa 3. Seguridad: 1 de 3

| Historia | Prioridad | Estado | Criterios | PR | Qué falta |
|---|---|---|---|---|---|
| HU-07 · Iniciar sesión | 🔴 | 🟡 | 2/4 | #6 | Puertos de usuarios, hash y tokens; límite de intentos fallidos |
| HU-08 · Restringir acciones por rol | 🔴 | ✅ | 4/4 | #5, #8 | — |
| HU-09 · Gestionar usuarios | 🔴 | ⬜ | 0/3 | — | Todo. Hoy los usuarios se crean por SQL |

### Etapa 4. Clientes e inventario: 5 de 5

| Historia | Prioridad | Estado | Criterios | PR | Qué falta |
|---|---|---|---|---|---|
| HU-11 · Registrar un cliente | 🔴 | ✅ | 3/3 | #10, #12 | — |
| HU-12 · Buscar y listar clientes | 🔴 | ✅ | 2/2 | #12 | — |
| HU-13 · Editar un cliente | 🔴 | ✅ | 2/2 | #12 | — |
| HU-15 · Administrar el catálogo | 🔴 | ✅ | 4/4 | #9, #10, #12 | — |
| HU-16 · Ajustar stock con trazabilidad | 🔴 | ✅ | 4/4 | #9, #12 | — |

### Etapa 5. Núcleo del negocio: 9 de 10

| Historia | Prioridad | Estado | Criterios | PR | Qué falta |
|---|---|---|---|---|---|
| HU-18 · Registrar el ingreso de un equipo | 🔴 | ✅ | 4/4 | #10, #11 | — |
| HU-19 · Consultar una orden | 🔴 | ✅ | 1/1 | #10 | — |
| HU-20 · Buscar y filtrar órdenes | 🔴 | ✅ | 4/4 | #10, #11 | — |
| HU-21 · Avanzar una orden por sus estados | 🔴 | ✅ | 4/4 | #8 | — |
| HU-22 · Registrar el diagnóstico | 🔴 | 🟡 | 1/2 | #8, #9 | Separar la edición de datos del cambio de estado: hoy comparten `PATCH /orders/:id`. El total ya no se puede modificar |
| HU-25 · Cancelar una orden | 🔴 | ✅ | 3/3 | #8, #11, #12 | — |
| HU-26 · Entregar un equipo | 🔴 | ✅ | 2/2 | #8, #11 | — |
| HU-28 · Agregar repuestos | 🔴 | ✅ | 4/4 | #8, #9, #12 | — |
| HU-29 · Quitar repuestos | 🔴 | ✅ | 3/3 | #9 | — |
| HU-30 · Calcular el total automáticamente | 🔴 | ✅ | 3/3 | #9 | — |

### Etapa 6. Presentación: 0 de 4

| Historia | Prioridad | Estado | Criterios | PR | Qué falta |
|---|---|---|---|---|---|
| HU-02 · Contar con datos de demostración | 🟡 | ⬜ | 0/4 | — | Todo. Existe `seed-inventory.ts`, pero carga valores aleatorios y necesita la API encendida |
| HU-31 · Confiar en los tests | 🔴 | 🟡 | 1/3 | #4 a #12 | Tests unitarios de casi todos los casos de uso, que hoy se prueban con e2e. La cobertura unitaria de dominio y aplicación es del 43 % de las líneas; el objetivo es 80 % |
| HU-33 · Explorar la API | 🔴 | ⬜ | 0/1 | — | Todo |
| HU-34 · Entender el proyecto | 🔴 | ⬜ | 0/1 | — | Todo. El README sigue siendo la plantilla de NestJS |

### Etapa 7. Mejoras: 0 de 6

| Historia | Prioridad | Estado | Criterios | PR | Qué falta |
|---|---|---|---|---|---|
| HU-14 · Ver un cliente y sus órdenes | 🟡 | ⬜ | 0/1 | — | Incluir las órdenes en el detalle. Mientras tanto se obtienen con `GET /orders?dni=` |
| HU-17 · Detectar faltantes | 🟡 | 🟡 | 0/2 | #12 | Distinguir agotado, bajo y disponible. Ya existen `isLowStock` y el filtro `lowStock` |
| HU-23 · Gestionar el presupuesto | 🟡 | ⬜ | 0/4 | — | Registrar la decisión del cliente y su fecha. La máquina de estados ya obliga a pasar por `PRESUPUESTADO` |
| HU-24 · Asignar un técnico | 🟡 | ⬜ | 0/2 | — | Todo. El técnico es siempre quien crea la orden |
| HU-27 · Consultar el historial | 🟡 | 🟡 | 0/1 | #11, #12 | Mostrar el nombre del usuario (hoy, solo su id) y las asignaciones, que dependen de HU-24 |
| HU-35 · Operar la API con seguridad básica | 🟡 | ⬜ | 0/1 | — | Todo |

### Etapa 8. Extras: 0 de 4

| Historia | Prioridad | Estado | Criterios | PR | Qué falta |
|---|---|---|---|---|---|
| HU-10 · Cambiar mi contraseña | 🟢 | ⬜ | 0/1 | — | Todo |
| HU-36 · Seguir mi reparación | 🟢 | ⬜ | 0/1 | — | Todo |
| HU-37 · Ver indicadores del taller | 🟢 | ⬜ | 0/1 | — | Todo |
| HU-38 · Emitir un comprobante | 🟢 | ⬜ | 0/1 | — | Todo |

## 3. Errores, refactorizaciones y funcionalidad

### Errores

| ID | Estado | PR o detalle |
|---|---|---|
| BUG-01, BUG-02, BUG-21, BUG-28 | ✅ | #7 |
| BUG-03 | ✅ | #5 |
| BUG-04, BUG-09, BUG-10, BUG-12, BUG-13, BUG-34 | ✅ | #9 |
| BUG-05, BUG-07, BUG-08 | ✅ | #8 |
| BUG-06, BUG-14, BUG-15, BUG-29, BUG-30, BUG-31, BUG-33 | ✅ | #4 |
| BUG-11 | ✅ | #6 |
| BUG-16 a BUG-20, BUG-24, BUG-25, BUG-27 | ✅ | #10 |
| BUG-22, BUG-23, BUG-32 | ✅ | #12 (el 409 por DNI repetido, en #10) |
| BUG-26 | ✅ | #11 |
| BUG-35 | 🟡 | #4. Quedan solo vulnerabilidades moderadas, sin corrección compatible |

### Refactorizaciones

| ID | Estado | PR o detalle |
|---|---|---|
| REF-01, REF-16, REF-17, REF-20, REF-24 | ✅ | #12 |
| REF-02 | 🟡 | #12. Falta `UpdateOrderStatusUseCase` |
| REF-03, REF-04, REF-05 | ⬜ | Con HU-07 |
| REF-06 | ✅ | #7 |
| REF-07 | ✅ | #9 |
| REF-08 | ✅ | #8 |
| REF-09 | 🟡 | #9, #12. Falta validar en la entidad que la falla reportada sea obligatoria |
| REF-10 | 🟡 | #10. El dominio no importa NestJS, pero las excepciones conservan su código HTTP |
| REF-11 a REF-14, REF-19 | ✅ | #10 |
| REF-15 | ✅ | #4 |
| REF-18 | ⬜ | A evaluar |
| REF-21 | ⬜ | Con HU-22 |
| REF-22 | 🟡 | #12. Los repositorios se inyectan por clase abstracta; quedan dos tokens de texto por borrar |
| REF-23 | 🟡 | #10. Quedan `AppController`, `AppService` y los tokens de REF-22 |
| REF-25 | ⬜ | Con HU-06 |
| REF-26 | 🟡 | #11, #12. Quedan `persistance` y la clave `TESTEANDO` |
| REF-27, REF-28 | ⬜ | Con HU-06 |

### Funcionalidad faltante

| ID | Estado | PR o detalle |
|---|---|---|
| FAL-01 | ⬜ | HU-09 |
| FAL-02 | ✅ | #5, #8 |
| FAL-03 | ✅ | #10 |
| FAL-04 | ✅ | #9 |
| FAL-05 | ✅ | #8 |
| FAL-06 | ⬜ | HU-23 |
| FAL-07 | ⬜ | HU-24 |
| FAL-08 | ✅ | #11 |
| FAL-09 | 🟡 | #12. Hay listado y detalle; faltan las órdenes en el detalle (HU-14) |
| FAL-10, FAL-11 | ✅ | #12 |
| FAL-12 | ✅ | #11 (órdenes) y #12 (clientes, inventario y movimientos) |
| FAL-13 | 🟡 | #4. Hay migraciones; faltan los datos de ejemplo (HU-02) |

### Sugerencias

| ID | Estado | PR o detalle |
|---|---|---|
| MEJ-01, MEJ-05, MEJ-09 | ⬜ | HU-34 |
| MEJ-02 | ⬜ | HU-33 |
| MEJ-03 | ✅ | #4 |
| MEJ-04 | ⬜ | HU-02 |
| MEJ-06, MEJ-10 | ⬜ | HU-35 |
| MEJ-07 | ✅ | #7 |
| MEJ-08 | ⬜ | HU-06 |
| MEJ-11, MEJ-12, MEJ-13 | ⬜ | HU-36, HU-37, HU-38 |
| MEJ-14, MEJ-15, MEJ-16 | ⬜ | Ideas sin historia asignada |

## 4. Reglas de negocio

De las 47 reglas relevadas, 43 se cumplen. Las tablas de la sección 4 del análisis muestran el estado *inicial*.

| Regla pendiente | Situación | Historia |
|---|---|---|
| RN-04 | La contraseña mínima solo se valida al ingresar | HU-09 |
| RN-08 | La entidad `User` todavía no se usa | HU-07, HU-09 |
| RN-22 | No se distingue agotado, bajo y disponible | HU-17 |
| RN-24 | La falla reportada se exige en el DTO, no en la entidad | REF-09 |

**Reglas que cambiaron:**

- **RN-10:** solo son obligatorios nombre, teléfono y DNI. Email y dirección pasaron a ser opcionales, según D-06.
- **RN-21:** los ajustes manuales de stock exigen un motivo.
- **RN-31:** cancelar una orden exige un motivo.

**Decisiones aplicadas sin confirmación explícita:** D-03 (al cancelar se cobra la mano de obra), D-06, D-07 (el stock se descuenta al agregar el repuesto a la orden) y D-08 (estados en español). Se pueden cambiar.

## 5. Bitácora de cambios

| PR | Tema | Historias | Tests unitarios / e2e |
|---|---|---|---|
| #4 | Entorno reproducible, migración inicial y CI | HU-01, HU-32 | — |
| #5 | Inventario con sesión y roles | HU-08 | — |
| #6 | Sin acceso para usuarios desactivados | HU-07 | — |
| #7 | Transacciones y concurrencia | HU-03 | — |
| #8 | Máquina de estados y permisos por orden | HU-08, HU-21, HU-25, HU-26, HU-28 | — |
| #9 | Total automático, quitar repuestos y cantidades | HU-15, HU-16, HU-29, HU-30 | 110 / 52 |
| #10 | Respuestas y errores consistentes, detalle de orden | HU-04, HU-05, HU-11, HU-18, HU-19, HU-20 | 113 / 83 |
| #11 | Búsqueda de órdenes, alta en el historial y cierre | HU-18, HU-20, HU-25, HU-26 | 118 / 113 |
| #12 | Clientes, catálogo y movimientos de stock | HU-11, HU-12, HU-13, HU-15, HU-16, HU-17, HU-25, HU-28 | 135 / 142 |

Los PR #1 a #3 son anteriores al análisis.

## 6. Migraciones

| Migración | PR | Qué hace | En Neon |
|---|---|---|---|
| `InitialSchema` | #4 | Esquema original | ✅ Registrada el 31/12/2026 |
| `DeliveryAndCancellation` | #11 | Fecha real de entrega y motivo de cancelación | ✅ Aplicada el 31/12/2026 |
| `StockMovements` | #12 | Movimientos de stock y baja de repuestos | ✅ Aplicada el 31/12/2026 |

Cada migración se aplica **antes** de usar la versión que la necesita: `npm run migration:run`.
