# Análisis del backend: gestor de taller de reparación de PCs

- **Fecha:** 31/12/2026
- **Código analizado:** rama `main`, commit `10213c5`
- **Alcance:** foto del código en ese commit. El avance posterior está en [progreso.md](progreso.md) y las notas técnicas, en la [sección 12](#12-notas-de-implementación).
- **Objetivo:** dejar el backend como un MVP presentable en un portfolio.

## Índice

1. [Resumen](#1-resumen)
2. [Cómo se hizo el análisis](#2-cómo-se-hizo-el-análisis)
3. [Estado actual](#3-estado-actual)
4. [Reglas de negocio relevadas](#4-reglas-de-negocio-relevadas)
5. [Errores a corregir](#5-errores-a-corregir)
6. [Refactorización hacia la arquitectura hexagonal](#6-refactorización-hacia-la-arquitectura-hexagonal)
7. [Funcionalidad faltante para el MVP](#7-funcionalidad-faltante-para-el-mvp)
8. [Sugerencias para el portfolio](#8-sugerencias-para-el-portfolio)
9. [Decisiones pendientes](#9-decisiones-pendientes)
10. [Historias de usuario](#10-historias-de-usuario)
11. [Orden de trabajo propuesto](#11-orden-de-trabajo-propuesto)
12. [Notas de implementación](#12-notas-de-implementación)

---

## 1. Resumen

El backend tiene una base razonable: cuatro módulos separados por capas, entidades con comportamiento, excepciones de dominio, i18n y CI. Compila, y sus 6 tests pasan. Sin embargo, **todavía no es un MVP**: varias reglas están escritas pero nunca se invocan, y otras se pueden esquivar por otra ruta.

Lo más urgente:

| # | Problema | Consecuencia |
|---|---|---|
| 1 | Las transacciones no protegen nada ([BUG-01](#51-críticos)) | Una operación rechazada igual descuenta stock |
| 2 | Diez altas de repuestos simultáneas bloquean la API ([BUG-02](#51-críticos)) | Deja de responder hasta reiniciarla |
| 3 | El inventario no pide autenticación ([BUG-03](#51-críticos)) | Cualquiera puede cambiar precios y stock |
| 4 | Se aceptan ajustes de stock negativos ([BUG-04](#51-críticos)) | Se puede sumar o restar stock por la operación equivocada; solo la base frena el stock negativo |
| 5 | Se puede cancelar sin devolver repuestos ([BUG-05](#51-críticos)) | Se pierde stock |
| 6 | El esquema de la base no está en el repo ([BUG-06](#51-críticos)) | Nadie puede levantar el proyecto desde cero |

Los tres primeros refactors a encarar son las transacciones, la máquina de estados de la orden y el cálculo del total dentro de la entidad. Resuelven la mayor parte de los errores graves.

## 2. Cómo se hizo el análisis

- Lectura completa del código fuente, la configuración, el CI y los tests.
- Compilación (`tsc`), lint sin autocorrección, tests con cobertura y `npm audit`.
- Ejecución de la API compilada contra un **PostgreSQL local descartable**, con pedidos HTTP reales. No hubo conexión a la base configurada en `.env`.

Cada hallazgo indica su respaldo:

- 🧪 **Reproducido** ejecutando la API o el comando.
- 📖 **Leído** en el código, sin ejecutarlo.

> **Corrección posterior:** las pruebas usaron un esquema generado desde las entidades ORM. Al leer después la estructura real de Neon se vio que allí el DNI es único y existen `CHECK (stock >= 0)` y `CHECK (quantity > 0)`. Por eso BUG-04 y BUG-22 son menos graves de lo que se pensó; abajo ya figuran corregidos.

## 3. Estado actual

**Stack:** NestJS 11, TypeScript 5, TypeORM 0.3, PostgreSQL, Passport/JWT, bcrypt, class-validator, nestjs-i18n, Jest 30, GitHub Actions.

### 3.1 Endpoints existentes

| Método y ruta | Función | Auth | Estado |
|---|---|---|---|
| `POST /auth/login` | Iniciar sesión | Pública | Funciona; admite usuarios inactivos |
| `POST /clients` | Crear cliente | JWT | Funciona; acepta email inválido, y un DNI repetido expone el error de la base |
| `GET /clients/dni/:dni` | Buscar por DNI | JWT | Funciona |
| `GET /clients/name/:name` | Buscar por nombre | JWT | Distingue mayúsculas de minúsculas |
| `PATCH /clients/id/:id` | Editar cliente | JWT | Obliga a enviar el DNI |
| `GET /inventory` | Listar repuestos | **Ninguna** | Funciona |
| `GET /inventory/low-stock` | Listar stock bajo | **Ninguna** | Usa un mínimo mal guardado |
| `POST /inventory` | Crear repuesto | **Ninguna** | Pierde el stock mínimo indicado |
| `PATCH /inventory/:id` | Editar repuesto | **Ninguna** | Permite pisar el stock directamente |
| `PATCH /inventory/:id/increase` | Sumar stock | **Ninguna** | Acepta cantidades negativas |
| `PATCH /inventory/:id/decrease` | Restar stock | **Ninguna** | Acepta cantidades negativas |
| `POST /orders` | Crear orden | JWT | No calcula el total ni registra historial |
| `GET /orders` | Listar órdenes | JWT | Funciona; sin paginación |
| `GET /orders/my-orders` | Órdenes del técnico | JWT | Funciona; devuelve datos incompletos |
| `GET /orders/:dni/dni` | Órdenes por DNI | JWT | Funciona; devuelve datos incompletos |
| `GET /orders/:serialNumber/serial-number` | Orden por n.º de serie | JWT | Devuelve una sola, o vacío con 200 |
| `GET /orders/:status/orders` | Órdenes por estado | JWT | Un estado inexistente devuelve `[]` |
| `PATCH /orders/:id` | Editar y cambiar estado | JWT | Permite casi cualquier transición |
| `PATCH /orders/:id/cancel` | Cancelar | JWT | Funciona en el caso simple |
| `GET /orders/:id/history` | Ver historial | JWT | Funciona |
| `GET /orders/:id/parts` | Ver repuestos de la orden | JWT | Funciona; no valida que la orden exista |
| `POST /orders/:id/parts` | Agregar repuesto | JWT | Problemas de estado, atomicidad y concurrencia |

**No existen**, aunque se esperarían: `GET /orders/:id`, `GET /clients`, `GET /clients/:id`, `GET /inventory/:id`, `DELETE /orders/:id/parts/:partId` y cualquier gestión de usuarios.

### 3.2 Modelo de datos según las entidades ORM

| Tabla | Contenido | Relaciones |
|---|---|---|
| `users` | Email único, hash, nombre, rol (`ADMIN`/`TECH`), activo | Sin relaciones declaradas |
| `clients` | Nombre, teléfono, email, dirección, notas, DNI | — |
| `inventory` | SKU único, nombre, categoría, stock, precio, stock mínimo | — |
| `repair_orders` | Folio único, equipo, falla, diagnóstico, estado, importes, fechas | FK a `clients`; `technician_id` tiene FK a `users` en la base, pero no en el ORM |
| `order_parts` | Cantidad y precio congelado | FK a `inventory`; `order_id` tiene FK en la base, pero no en el ORM |
| `order_history` | Cambio de estado y copia de los datos de la orden | FK a la orden y al usuario en la base, pero no en el ORM |

El **folio** (número de orden legible) existe en la tabla, pero nunca llega al dominio ni a las respuestas.

### 3.3 Calidad

| Control | Resultado |
|---|---|
| Compilación | ✅ Sin errores |
| Lint | ✅ 0 errores, 6 advertencias |
| Tests unitarios | ⚠️ 6 de 6 pasan, con una cobertura de sentencias del 11 % |
| Test e2e | ❌ Espera `Hello World!` en `/`, pero esa ruta no está registrada (404) |
| `npm run start:prod` | ❌ Falla: `Cannot find module dist/main` |
| `npm audit --omit=dev` | ❌ 11 vulnerabilidades: 2 críticas, 4 altas, 5 moderadas; `npm audit` indica corrección disponible |
| README | ❌ Es la plantilla de NestJS |

## 4. Reglas de negocio relevadas

**Estados:** ✅ funciona · ⚠️ parcial o esquivable · ❌ no funciona · 💤 escrita, pero nunca se ejecuta

### 4.1 Autenticación y usuarios

| ID | Regla | Estado | Ubicación | Observaciones |
|---|---|---|---|---|
| RN-01 | Se ingresa con email y contraseña comparada contra un hash bcrypt | ✅ | [login.use-case.ts](../src/modules/auth/application/login.use-case.ts) | |
| RN-02 | El error de login no revela si falló el email o la contraseña | ✅ | auth.service.ts | `INVALID_CREDENTIALS` no está traducido |
| RN-03 | La sesión dura 8 horas, un turno de trabajo | ✅ | [auth.module.ts](../src/modules/auth/auth.module.ts) | |
| RN-04 | La contraseña tiene al menos 6 caracteres | ⚠️ | [login.dto.ts](../src/modules/auth/infrastructure/http/dto/login.dto.ts) | Se valida al ingresar; correspondería al crear el usuario |
| RN-05 | Hay dos roles: `ADMIN` y `TECH` (por defecto) | 💤 | [user.entity.ts](../src/modules/auth/domain/user.entity.ts) | El rol viaja en el token, pero nada lo controla |
| RN-06 | Un usuario puede estar inactivo | ❌ | [user.orm-entity.ts](../src/modules/auth/infrastructure/persistence/user.orm-entity.ts) | El login lo ignora |
| RN-07 | El email del usuario es único | ✅ | user.orm-entity.ts | Solo como restricción de base |
| RN-08 | El email del usuario debe contener `@` | 💤 | user.entity.ts | La entidad `User` nunca se instancia |
| RN-09 | La API no arranca sin `JWT_SECRET` | ✅ | [jwt.strategy.ts](../src/modules/auth/infrastructure/security/jwt.strategy.ts) | |

### 4.2 Clientes

| ID | Regla | Estado | Ubicación | Observaciones |
|---|---|---|---|---|
| RN-10 | Nombre, teléfono, email, dirección y DNI son obligatorios; las notas, opcionales | ⚠️ | [create-client-dto.ts](../src/modules/clients/infrastructure/http/dto/create-client.dto.ts) | Solo en el DTO; la entidad no valida nada |
| RN-11 | El DNI identifica al cliente | ⚠️ | [typeorm-client.repository.ts](../src/modules/clients/infrastructure/persistence/typeorm-client.repository.ts) | Solo lo garantiza la base; la aplicación no lo controla |
| RN-12 | Buscar un cliente inexistente devuelve 404 | ✅ | casos de uso `find-client-by-*` | |
| RN-13 | Se busca por coincidencia parcial del nombre | ⚠️ | typeorm-client.repository.ts | `ana` no encuentra a `Ana Perez` |
| RN-14 | Al editar solo cambian los campos enviados; el ID es inmutable | ⚠️ | [client.entity.ts](../src/modules/clients/domain/client.entity.ts) | El DTO obliga a enviar el DNI |

### 4.3 Inventario

| ID | Regla | Estado | Ubicación | Observaciones |
|---|---|---|---|---|
| RN-15 | El SKU es único | ⚠️ | `create-inventory-item.use.case.ts` | Se controla al crear; al editar solo frena la base, con un 500 |
| RN-16 | El stock no puede ser negativo | ⚠️ | [inventory-item.entity.ts](../src/modules/inventory/domain/inventory-item.entity.ts) | `increase` con una cantidad negativa esquiva la entidad; solo frena la base |
| RN-17 | El precio no puede ser negativo | ✅ | inventory-item.entity.ts | |
| RN-18 | No se puede retirar más stock del disponible | ⚠️ | inventory-item.entity.ts | Falla con pedidos simultáneos |
| RN-19 | Hay stock bajo cuando `stock <= mínimo` | ⚠️ | inventory-item.entity.ts y su repositorio | La regla está duplicada en SQL y el mínimo se guarda mal |
| RN-20 | El stock mínimo por defecto es 2 | ⚠️ | create-inventory-item.use.case.ts | Siempre queda en 2; además, un `0` explícito se reemplaza por 2 |
| RN-21 | El stock se ajusta manualmente por ingreso de mercadería o por mermas | ⚠️ | [inventory.controller.ts](../src/modules/inventory/infrastructure/http/inventory.controller.ts) | Sin motivo, usuario ni registro |
| RN-22 | Un ítem se clasifica como `OUT_OF_STOCK`, `LOW_STOCK` u `OK` | 💤 | `GetInventoryUseCase` | El caso de uso no estaba registrado; se eliminó |

### 4.4 Órdenes de reparación

| ID | Regla | Estado | Ubicación | Observaciones |
|---|---|---|---|---|
| RN-23 | Cliente, marca y tipo de equipo son obligatorios | ✅ | [work-order.entity.ts](../src/modules/orders/domain/work-order.entity.ts) | |
| RN-24 | La falla reportada es obligatoria | ⚠️ | [create-order.dto.ts](../src/modules/orders/infrastructure/http/dto/create-order.dto.ts) | Falta en la entidad |
| RN-25 | El cliente debe existir | ⚠️ | FK de `repair_orders` | La respuesta expone el error de PostgreSQL |
| RN-26 | Toda orden nueva comienza en `RECIBIDO` | ✅ | work-order.entity.ts | |
| RN-27 | El técnico asignado es quien crea la orden | ✅ | [orders.controller.ts](../src/modules/orders/infrastructure/http/orders.controller.ts) | No se puede reasignar |
| RN-28 | Una orden entregada no se modifica ni cambia de estado | ⚠️ | work-order.entity.ts | El agregado de repuestos deja cambios a pesar del rechazo |
| RN-29 | Una orden `LISTO` no vuelve a `RECIBIDO` | ✅ | work-order.entity.ts | Es la única transición prohibida, aparte de salir de `ENTREGADO` |
| RN-30 | Solo se entrega una orden `LISTO` | 💤 | `canBeDelivered()` | Se puede pasar de `RECIBIDO` a `ENTREGADO` |
| RN-31 | No se cancela una orden lista, entregada o ya cancelada | ⚠️ | `canBeCancelled()` | Se esquiva con `PATCH /orders/:id` |
| RN-32 | Una orden cancelada es definitiva | ❌ | — | Se puede volver a `REPARANDO` |
| RN-33 | Editar una orden exige una nota de 5 caracteres o más | ✅ | [update-order.dto.ts](../src/modules/orders/infrastructure/http/dto/update-order.dto.ts) | Solo en el DTO; al cancelar es opcional |
| RN-34 | Cada actualización o cancelación guarda usuario, nota y copia de los datos | ⚠️ | [edit-order.use-case.ts](../src/modules/orders/application/edit-order.use-case.ts) | No cubre el alta ni los repuestos |
| RN-35 | El historial se muestra del más reciente al más antiguo | ✅ | [typeorm-work-order.repository.ts](../src/modules/orders/infrastructure/persistence/typeorm-work-order.repository.ts) | |
| RN-36 | Cada orden tiene un folio único | 💤 | [work-order.orm-entity.ts](../src/modules/orders/infrastructure/persistence/work-order.orm-entity.ts) | No se expone |

### 4.5 Repuestos, importes y cancelación

| ID | Regla | Estado | Ubicación | Observaciones |
|---|---|---|---|---|
| RN-37 | Agregar un repuesto descuenta stock | ⚠️ | [add-part-to-order.use-case.ts](../src/modules/orders/application/add-part-to-order.use-case.ts) | No es atómico ni seguro con concurrencia |
| RN-38 | La cantidad debe ser mayor que cero | ⚠️ | [order-part.entity.ts](../src/modules/orders/domain/order-part.entity.ts) | Los decimales provocan un 500 |
| RN-39 | El precio del repuesto se congela al agregarlo | ✅ | add-part-to-order.use-case.ts | Buena decisión de diseño |
| RN-40 | Total = mano de obra + repuestos | ⚠️ | casos de uso de repuestos | Solo se calcula al agregar repuestos |
| RN-41 | No se agregan repuestos a órdenes entregadas o canceladas | 💤 | `canAddParts()` | Las canceladas los aceptan |
| RN-42 | Quitar un repuesto devuelve stock y recalcula el total | ❌ | [remove-part-from-order.use-case.ts](../src/modules/orders/application/remove-part-from-order.use-case.ts) | No tiene ruta y su lógica es incorrecta |
| RN-43 | Cancelar devuelve los repuestos al stock y los quita de la orden | ⚠️ | [cancel-order.use-case.ts](../src/modules/orders/application/cancel-order.use-case.ts) | Correcto en `/cancel`; no ocurre por `PATCH` |
| RN-44 | Al cancelar, el total queda igual a la mano de obra | ✅ | cancel-order.use-case.ts | Conviene confirmar si es lo deseado (ver [D-03](#9-decisiones-pendientes)) |

### 4.6 Reglas transversales

| ID | Regla | Estado | Observaciones |
|---|---|---|---|
| RN-45 | Se rechazan los campos no declarados en el DTO | ✅ | Hay rutas que leen campos sueltos sin DTO |
| RN-46 | Los errores se responden en español o inglés | ⚠️ | Funciona cuando la excepción usa una clave conocida; ver [BUG-17](#53-medios) |
| RN-47 | Los errores tienen un formato uniforme | ⚠️ | Los controladores de clientes y el alta de órdenes responden con otro formato |

## 5. Errores a corregir

### 5.1 Críticos

**BUG-01 · Las transacciones no protegen nada** 🧪
[add-part-to-order.use-case.ts](../src/modules/orders/application/add-part-to-order.use-case.ts) y [cancel-order.use-case.ts](../src/modules/orders/application/cancel-order.use-case.ts) abren una transacción, pero no usan su `manager`. Los repositorios escriben por otra conexión, así que el rollback no revierte nada.
*Prueba:* agregar 3 repuestos a una orden entregada devuelve 400, pero el stock baja de 10 a 7 y el repuesto queda cargado.

**BUG-02 · La concurrencia bloquea la API y pierde stock** 🧪
Consecuencia del anterior: cada operación ocupa una conexión y necesita otra. Con el pool por defecto de 10, diez pedidos simultáneos se esperan entre sí para siempre.
*Prueba con 10 pedidos:* ninguno responde, tampoco un `GET /orders` posterior, y quedan 10 conexiones `idle in transaction`.
*Prueba con 5 pedidos:* se registran 5 repuestos, pero el stock baja de 10 a 7 en lugar de a 5.
*Solución:* usar una única conexión por operación y bloquear la fila del repuesto o descontar de forma atómica.

**BUG-03 · El inventario es público** 🧪
[inventory.controller.ts](../src/modules/inventory/infrastructure/http/inventory.controller.ts) no tiene guard. Se crean repuestos y se modifica el stock sin token.

**BUG-04 · Las cantidades negativas corrompen el inventario** 🧪
`increase` con un número negativo resta stock, y `decrease` con `-5` lo suma. En la base real, `CHECK (stock >= 0)` impide llegar a un stock negativo, pero el error sale como 500. En una base sin esa restricción, un solo ítem negativo hace fallar todo `GET /inventory`.

**BUG-05 · Se puede cancelar sin devolver stock** 🧪
`PATCH /orders/:id` con `status: CANCELADO` saltea toda la lógica de cancelación: los repuestos quedan en la orden y el stock no se repone. Después no se puede corregir con `/cancel`, porque la orden ya figura cancelada.

**BUG-06 · El esquema de la base no está versionado** 📖
`synchronize` está desactivado, se menciona un DDL manual y no hay migraciones en el repo. Es imposible reproducir el proyecto en otra máquina.

### 5.2 Altos

| ID | Error | Evidencia |
|---|---|---|
| BUG-07 | Las transiciones son casi libres: `RECIBIDO → ENTREGADO` y `CANCELADO → REPARANDO` funcionan | 🧪 |
| BUG-08 | Se pueden agregar repuestos a una orden cancelada | 🧪 |
| BUG-09 | El total queda desactualizado: una orden creada con mano de obra 100 queda con total 0; al cambiar la mano de obra, el total no cambia | 🧪 |
| BUG-10 | Quien edita una orden puede fijar `totalAmount` a mano, y también cargar importes negativos | 🧪 |
| BUG-11 | Un usuario inactivo puede ingresar | 🧪 |
| BUG-12 | Quitar repuestos no funciona: no hay ruta y el caso de uso busca por ID de orden usando el ID del repuesto. Si no hay resultados, falla con un `TypeError` | 📖 (ruta: 🧪) |
| BUG-13 | `minStockAlert` no se guarda al crear: se pidió 7 y quedó 2 | 🧪 |
| BUG-14 | `npm run start:prod` falla: el build genera `dist/src/main.js` porque `seed-inventory.ts`, en la raíz, entra en la compilación | 🧪 |
| BUG-15 | No se puede usar un PostgreSQL sin SSL: `DB_SSL=false` llega como texto (valor verdadero) y `extra.ssl` lo fuerza. Además se desactiva la verificación del certificado | 🧪 |

> **Cuidado con BUG-14:** la ruta de i18n depende hoy de esa estructura de `dist`. Al corregirla hay que ajustar también `path.join(__dirname, '..', 'i18n')` en [app.module.ts](../src/app.module.ts), o las traducciones dejarán de cargarse.

### 5.3 Medios

| ID | Error | Evidencia |
|---|---|---|
| BUG-16 | Las entidades se serializan como `{ "props": { ... } }`, exponiendo su estructura interna. El inventario responde con dos formatos distintos | 🧪 |
| BUG-17 | Varias excepciones usan texto libre como clave de traducción y responden, por ejemplo, `errors.Order with ID "..." not found`. Afecta a orden, repuesto, SKU duplicado y cantidad inválida; por código, también a `EntityNotFoundException` | 🧪 |
| BUG-18 | Errores del usuario devueltos como 500: ID que no es UUID, cantidad o stock decimal, ítem inexistente al editar | 🧪 |
| BUG-19 | Se exponen mensajes internos de PostgreSQL (nombres de tablas y claves foráneas) | 🧪 |
| BUG-20 | El controlador de clientes convierte cualquier error en 404 o 400, incluso una caída de la base | 📖 |
| BUG-21 | `DecreaseInventoryItemStockUseCase` informa cualquier fallo como stock insuficiente | 📖 |
| BUG-22 | Se acepta un email inválido, y un DNI duplicado responde con el error interno de la base en lugar de un 409 | 🧪 (DNI: 📖) |
| BUG-23 | La búsqueda de clientes distingue mayúsculas | 🧪 |
| BUG-24 | La búsqueda por número de serie devuelve una sola orden, aunque un equipo puede ingresar varias veces; si no hay ninguna, responde 200 vacío | 🧪 (una sola: 📖) |
| BUG-25 | Según la consulta, faltan datos de la orden: técnico, cliente, fecha de entrega, número de serie | 📖 |
| BUG-26 | La nota inicial de la orden se acepta y se descarta; el alta no genera historial | 🧪 |
| BUG-27 | Una fecha de entrega inválida llega hasta la base | 🧪 |
| BUG-28 | Actualizar una orden y guardar su historial no es atómico | 📖 |

### 5.4 Bajos

| ID | Error | Evidencia |
|---|---|---|
| BUG-29 | El test e2e no puede pasar, y levanta la aplicación dos veces sin cerrarla | 📖 (404: 🧪) |
| BUG-30 | El CI no compila ni ejecuta e2e; define `DATABASE_URL`, que la aplicación no usa | 📖 |
| BUG-31 | El CI ejecuta el lint con `--fix`, que puede ocultar errores autocorregibles | 📖 |
| BUG-32 | [orders.module.ts](../src/modules/orders/orders.module.ts) registra `InventoryModule` como si fuera una entidad ORM | 📖 |
| BUG-33 | La configuración de Jest está duplicada en la raíz de `package.json`, donde no tiene efecto | 📖 |
| BUG-34 | Quedan `console.log` en el dominio y en el arranque, y la recarga de i18n activa en producción | 📖 |
| BUG-35 | Hay dependencias con vulnerabilidades conocidas | 🧪 |

## 6. Refactorización hacia la arquitectura hexagonal

La regla a respetar: **las dependencias apuntan hacia adentro**. `infrastructure` conoce a `application`, `application` conoce a `domain`, y `domain` no conoce a nadie.

### 6.1 Reglas y código en la capa equivocada

| ID | Qué ocurre hoy | Dónde debería estar |
|---|---|---|
| REF-01 | `Client` (dominio) importa `UpdateClientDto` (HTTP) | El dominio define sus propios tipos |
| REF-02 | Casos de uso de clientes, inventario y órdenes importan DTOs HTTP | Cada caso de uso define su comando de entrada |
| REF-03 | `AuthService` usa el repositorio de TypeORM y `UserOrmEntity`; la entidad `User` no se usa | Puerto `UserRepository` en el dominio y adaptador en infraestructura |
| REF-04 | `AuthService` depende directamente de bcrypt y `JwtService` | Puertos `PasswordHasher` y `TokenService` |
| REF-05 | `JwtStrategy` está en `application` | `infrastructure` |
| REF-06 | Los casos de uso inyectan `DataSource` de TypeORM | Puerto `UnitOfWork` en aplicación; resuelve también BUG-01 |
| REF-07 | El total se calcula en los casos de uso | Entidad `WorkOrder` |
| REF-08 | Los casos de uso no invocan `canAddParts()` ni `canBeDelivered()` | La entidad los aplica dentro de `addPart()`, `deliver()` y `cancel()` |
| REF-09 | Validaciones de negocio solo en DTOs: falla reportada, datos del cliente, cantidades | Entidades; el DTO valida formato |
| REF-10 | Los errores de dominio conocen códigos HTTP e importan `HttpStatus` | Código de error en el dominio; el filtro lo traduce a HTTP |
| REF-11 | Los casos de uso lanzan `NotFoundException` de Nest o `Error` genérico | Excepciones de dominio |
| REF-12 | Los controladores de clientes y órdenes usan `@Res()` con `try/catch` | El filtro global maneja los errores |
| REF-13 | Los endpoints devuelven entidades de dominio | DTOs de respuesta en la capa HTTP |
| REF-14 | `'Cliente no encontrado'` se decide en el repositorio | Capa de presentación |
| REF-15 | `SystemConfigurationException` figura como excepción de dominio | Infraestructura o validación de configuración |

> `@Injectable()` en los casos de uso también es una dependencia del framework. Es una concesión habitual en NestJS y no hace falta eliminarla, pero conviene mencionarla en el README como decisión consciente.

### 6.2 Límites entre módulos

| ID | Tarea |
|---|---|
| REF-16 | `OrdersModule` crea su propia instancia del repositorio de inventario. Debería importar `InventoryModule`, y este exportar su puerto |
| REF-17 | Quitar `findByOrderId` y `deleteByOrderId` de `InventoryRepository`. Filtran por ID de repuesto, no de orden: el segundo **borraría un ítem del inventario** |
| REF-18 | Considerar los repuestos como parte del agregado `WorkOrder`, para que total y estado se validen juntos |

### 6.3 Simplificación y consistencia

| ID | Tarea |
|---|---|
| REF-19 | Un único mapper por entidad. Las conversiones de órdenes y de clientes están repetidas cinco veces cada una; de ahí sale BUG-25 |
| REF-20 | `Client.update()` escribe sobre campos `readonly` con `this[key]`. Reemplazar por métodos explícitos |
| REF-21 | Separar `UpdateOrderStatusUseCase` en edición de datos y cambio de estado |
| REF-22 | Unificar la inyección: hoy conviven clases abstractas y tokens de texto, algunos sin uso |
| REF-23 | Eliminar código muerto: `GetInventoryUseCase`, `AppController`, `AppService`, `MissingRequirementException` y tokens sin uso |
| REF-24 | Evaluar eliminar `InventoryService`, que solo reenvía llamadas |
| REF-25 | Unificar `src/common` y `src/modules/common` en `src/shared` |
| REF-26 | Corregir nombres: `persistance`, `use.case.ts`, `find-orders-by-client-status`, `update-inventory-item-stock` (edita el ítem completo) y la clave `TESTEANDO` del enum |
| REF-27 | Unificar importaciones: conviven rutas `src/...` y relativas |
| REF-28 | Activar `strict` en TypeScript y reducir el uso de `any` |

### 6.4 Estructura propuesta

```text
src/
├── shared/
│   ├── domain/            # DomainException, Money
│   ├── application/       # puerto UnitOfWork
│   └── infrastructure/    # filtro HTTP, guards, configuración, UnitOfWork TypeORM
└── modules/
    └── orders/
        ├── domain/        # entidades, estados, excepciones, puertos de repositorio
        ├── application/   # casos de uso y comandos de entrada
        └── infrastructure/
            ├── http/        # controladores, DTOs de entrada y de respuesta
            └── persistence/ # entidades ORM, mappers, repositorios
```

## 7. Funcionalidad faltante para el MVP

| ID | Funcionalidad | Motivo |
|---|---|---|
| FAL-01 | Alta, listado, edición y baja lógica de usuarios | Hoy solo se crean por SQL |
| FAL-02 | Permisos por rol | Los roles existen, pero no hacen nada |
| FAL-03 | Detalle de una orden, con folio, cliente, técnico y repuestos | Es la consulta principal del sistema |
| FAL-04 | Quitar un repuesto de una orden | Un error de carga no se puede corregir |
| FAL-05 | Máquina de estados completa | Es el núcleo del negocio |
| FAL-06 | Presupuesto con aprobación o rechazo del cliente | El estado `PRESUPUESTADO` existe, pero sin proceso |
| FAL-07 | Asignar y reasignar técnico | Hoy queda fijo quien recibe el equipo |
| FAL-08 | Registro de la entrega con su fecha real | `deliveryDate` representa la fecha *prevista* |
| FAL-09 | Listado y detalle de clientes, con sus órdenes | Solo se puede buscar |
| FAL-10 | Detalle y baja lógica de repuestos | No se pueden retirar del catálogo |
| FAL-11 | Movimientos de stock con motivo y usuario | El stock cambia sin dejar rastro |
| FAL-12 | Paginación, filtros y orden en los listados | Hoy devuelven todo |
| FAL-13 | Migraciones y datos de ejemplo | Imprescindibles para probar el proyecto |

### 7.1 Máquina de estados propuesta

✅ **Aprobada e implementada** en [work-order-status.ts](../src/modules/orders/domain/work-order-status.ts):

| Desde | Puede pasar a |
|---|---|
| `RECIBIDO` | `DIAGNOSTICANDO`, `CANCELADO` |
| `DIAGNOSTICANDO` | `PRESUPUESTADO`, `CANCELADO` |
| `PRESUPUESTADO` | `REPARANDO` o `ESPERANDO_REPUESTO` (aprobado), `DIAGNOSTICANDO` (revisión), `CANCELADO` (rechazado) |
| `ESPERANDO_REPUESTO` | `REPARANDO`, `CANCELADO` |
| `REPARANDO` | `TESTEANDO`, `ESPERANDO_REPUESTO`, `CANCELADO` |
| `TESTEANDO` | `LISTO`, `REPARANDO`, `CANCELADO` |
| `LISTO` | `ENTREGADO`, `REPARANDO` |
| `ENTREGADO` | Estado final |
| `CANCELADO` | Estado final |

`CANCELADO` y `ENTREGADO` deberían alcanzarse solo mediante sus operaciones propias, nunca con la edición general.

## 8. Sugerencias para el portfolio

Quien evalúe el proyecto le dedicará pocos minutos. Conviene priorizar lo que se ve rápido.

**Alto impacto, poco esfuerzo**

| ID | Sugerencia |
|---|---|
| MEJ-01 | README propio: qué resuelve, arquitectura, decisiones, cómo ejecutarlo y credenciales de demostración |
| MEJ-02 | Swagger/OpenAPI con ejemplos y autenticación |
| MEJ-03 | Docker Compose con la API y PostgreSQL |
| MEJ-04 | Seed reproducible con usuarios, clientes, repuestos y órdenes en distintos estados |
| MEJ-05 | Diagramas Mermaid de arquitectura, estados y base de datos |
| MEJ-06 | Endpoint `/health`, helmet, CORS configurable y límite de intentos de login |

**Diferenciales técnicos**

| ID | Sugerencia |
|---|---|
| MEJ-07 | Test de concurrencia sobre el stock contra PostgreSQL real. Demuestra un problema concreto y su solución |
| MEJ-08 | Tests de arquitectura que fallen si el dominio importa infraestructura |
| MEJ-09 | Registros breves de decisiones (ADR) |
| MEJ-10 | Logs estructurados con identificador de pedido |

**Funciones opcionales**

| ID | Sugerencia |
|---|---|
| MEJ-11 | Consulta pública del estado de la reparación con un código no adivinable |
| MEJ-12 | Panel de indicadores: órdenes por estado, tiempo medio de reparación, repuestos más usados |
| MEJ-13 | Comprobante de ingreso en PDF |
| MEJ-14 | Eventos de dominio, por ejemplo para avisar que el equipo está listo |
| MEJ-15 | Garantía y vínculo entre reingresos del mismo equipo |
| MEJ-16 | Equipo como entidad propia, para ver su historial completo |

**Conviene dejar afuera:** facturación fiscal, pagos en línea, varias sucursales y microservicios. Suman complejidad sin mostrar mejor criterio técnico.

## 9. Decisiones pendientes

Las marcadas con ✅ ya están resueltas. En las demás se propone un valor para no frenar el trabajo; todas se pueden cambiar.

| ID | Pregunta | Propuesta o decisión |
|---|---|---|
| D-01 | ¿Es correcta la máquina de estados de la sección 7.1? | ✅ Sí, se implementa como está |
| D-02 | ¿Se pueden agregar repuestos en cualquier estado activo? | ✅ Solo desde `DIAGNOSTICANDO` hasta `TESTEANDO` |
| D-03 | ¿Se cobra mano de obra al cancelar? | Mantener la regla actual, permitiendo ajustar el importe |
| D-04 | ¿Qué puede hacer cada rol? | ✅ `ADMIN`: usuarios, precios y ajustes de stock. `TECH`: clientes y órdenes |
| D-05 | ¿Un técnico ve las órdenes de otros? | ✅ Las ve todas, pero solo modifica las suyas. `ADMIN` modifica cualquiera |
| D-06 | ¿Email y dirección del cliente son obligatorios? | Implementado como opcionales; alcanza con nombre, teléfono y DNI |
| D-07 | ¿Los repuestos se descuentan al presupuestar o al usarlos? | Al agregarlos a la orden, como ahora |
| D-08 | ¿Estados de la API en español o inglés? | Mantener los valores actuales para no migrar datos |
| D-09 | ¿Hay datos valiosos en la base actual? | ✅ Son datos ficticios en `users`, `clients` e `inventory`. Interesa conservar los 54 repuestos, que tienen un backup en JSON y pasarán a ser parte del seed (HU-02). El backup está comprobado: 54 filas con SKU único y sin valores nulos. Neon tiene además 3 órdenes, 3 repuestos asignados y 1 entrada de historial **sin backup**. No hace falta recrear la base: la migración inicial la adopta sin modificarla |

## 10. Historias de usuario

**Prioridad:** 🔴 imprescindible · 🟡 importante · 🟢 opcional
**Tamaño relativo:** S (acotada) · M (varios archivos) · L (transversal)

### Épica A: Base técnica

**HU-01 · Levantar el proyecto desde cero** · 🔴 · L
*Como persona que evalúa el proyecto, quiero levantarlo con pocos comandos para poder probarlo.*
- [x] Las migraciones crean el esquema completo en una base vacía, con claves foráneas y restricciones (DNI y SKU únicos, stock no negativo).
- [x] Docker Compose levanta la API y PostgreSQL.
- [x] Existe `.env.example` y se valida la configuración al arrancar.
- [x] La conexión funciona con y sin SSL.
- [x] `start:prod` funciona y las traducciones se cargan.
- *Cubre:* BUG-06, BUG-14, BUG-15, FAL-13, MEJ-03, REF-15

**HU-02 · Contar con datos de demostración** · 🟡 · S
*Como persona que evalúa el proyecto, quiero datos de ejemplo para recorrerlo sin cargarlos a mano.*
- [x] El seed crea un administrador, técnicos, clientes, repuestos y órdenes en distintos estados.
- [x] Los repuestos son los 54 del backup en JSON, no valores aleatorios.
- [x] Se puede ejecutar más de una vez sin duplicar datos.
- [x] No depende de que la API esté encendida.
- *Cubre:* FAL-13, MEJ-04

**HU-03 · Ejecutar operaciones de forma atómica** · 🔴 · L
*Como responsable del taller, quiero que una operación se complete entera o no se aplique, para confiar en el stock.*
- [x] Un puerto `UnitOfWork` hace que todos los repositorios compartan la transacción.
- [x] Un rechazo no deja cambios parciales.
- [x] La actualización de la orden y su historial se guardan juntos.
- [x] Diez altas simultáneas se completan sin bloquear la API y con el stock exacto.
- *Cubre:* BUG-01, BUG-02, BUG-28, REF-06, MEJ-07

**HU-04 · Recibir errores claros y consistentes** · 🔴 · M
*Como consumidor de la API, quiero errores uniformes y traducidos para saber qué corregir.*
- [x] Todas las respuestas de error usan el mismo formato, con un código estable.
- [x] Todas las claves existen en español e inglés.
- [x] Un dato inválido devuelve 400, un recurso inexistente 404 y un conflicto 409.
- [x] Un error interno no expone detalles técnicos.
- *Cubre:* BUG-17 a BUG-21, BUG-27, REF-10, REF-11, REF-12

**HU-05 · Recibir respuestas con un formato estable** · 🔴 · M
*Como consumidor de la API, quiero respuestas predecibles para integrarme con facilidad.*
- [x] Ninguna respuesta contiene `props`.
- [x] Una orden tiene los mismos campos en todos los listados, incluido el folio.
- [x] Hay un solo mapper por entidad.
- *Cubre:* BUG-16, BUG-25, REF-13, REF-14, REF-19

**HU-06 · Respetar la arquitectura hexagonal** · 🔴 · L
*Como desarrollador, quiero capas bien separadas para poder cambiar y probar cada parte.*
- [x] El dominio no importa NestJS, TypeORM ni infraestructura.
- [x] La aplicación no importa infraestructura ni TypeORM.
- [x] Los módulos se comunican mediante puertos exportados.
- [x] No queda código muerto y los nombres son consistentes.
- [x] Una regla automática verifica las dependencias entre capas.
- *Cubre:* REF-01, REF-02, REF-09, REF-16, REF-17, REF-20, REF-22 a REF-28, BUG-32, BUG-34, MEJ-08

### Épica B: Usuarios y seguridad

**HU-07 · Iniciar sesión** · 🔴 · M
*Como miembro del taller, quiero ingresar con mi cuenta para usar el sistema.*
- [x] Un usuario inactivo no puede ingresar, con el mismo error que una credencial inválida.
- [x] Un usuario desactivado pierde el acceso aunque su token siga vigente.
- [x] El módulo usa puertos para usuarios, hash y tokens.
- [x] Se limitan los intentos fallidos.
- *Cubre:* BUG-11, REF-03, REF-04, REF-05

**HU-08 · Restringir acciones por rol** · 🔴 · M
*Como administrador, quiero limitar acciones por rol para proteger precios, stock y usuarios.*
- [x] Toda ruta exige autenticación salvo las marcadas como públicas.
- [x] El inventario queda protegido.
- [x] Sin token se responde 401; sin permiso, 403.
- [x] Los permisos siguen D-04 y D-05.
- *Cubre:* BUG-03, FAL-02

**HU-09 · Gestionar usuarios** · 🔴 · M
*Como administrador, quiero crear, editar y desactivar usuarios para controlar quién accede.*
- [x] Se validan email único y contraseña mínima al crear.
- [x] Ninguna respuesta incluye el hash.
- [x] No se puede desactivar al último administrador.
- *Cubre:* FAL-01, RN-04, RN-08

**HU-10 · Cambiar mi contraseña** · 🟢 · S
*Como usuario, quiero cambiar mi contraseña para mantener segura mi cuenta.*
- [ ] Se exige la contraseña actual.

### Épica C: Clientes

**HU-11 · Registrar un cliente** · 🔴 · S
*Como técnico, quiero registrar clientes sin duplicarlos para mantener ordenados sus datos.*
- [x] Un DNI existente devuelve 409.
- [x] El email, si se informa, debe ser válido.
- [x] Las reglas están en la entidad y tienen tests.
- *Cubre:* BUG-22, RN-10, RN-11

**HU-12 · Buscar y listar clientes** · 🔴 · M
*Como técnico, quiero encontrar clientes por nombre o DNI para atenderlos rápido.*
- [x] La búsqueda ignora mayúsculas.
- [x] El listado está paginado; si no hay resultados, devuelve una lista vacía.
- *Cubre:* BUG-23, FAL-09, FAL-12

**HU-13 · Editar un cliente** · 🔴 · S
*Como técnico, quiero corregir los datos de un cliente para mantenerlos al día.*
- [x] Se pueden enviar solo los campos que cambian.
- [x] No se puede usar el DNI de otro cliente.
- *Cubre:* RN-14, REF-20

**HU-14 · Ver un cliente y sus órdenes** · 🟡 · S
*Como técnico, quiero ver las reparaciones de un cliente para conocer sus antecedentes.*
- [ ] El detalle incluye sus órdenes, de la más reciente a la más antigua.
- *Cubre:* FAL-09

### Épica D: Inventario

**HU-15 · Administrar el catálogo** · 🔴 · M
*Como administrador, quiero crear, consultar, editar y retirar repuestos para mantener el catálogo.*
- [x] Se guarda el stock mínimo indicado, incluido el cero.
- [x] Un SKU repetido devuelve 409 al crear y al editar.
- [x] La edición no modifica el stock.
- [x] Un repuesto retirado no se puede usar, pero sigue visible en órdenes anteriores.
- *Cubre:* BUG-13, FAL-10, RN-15, RN-20

**HU-16 · Ajustar stock con trazabilidad** · 🔴 · M
*Como administrador, quiero registrar ingresos y mermas con su motivo para explicar cada cambio.*
- [x] Solo se aceptan cantidades enteras positivas.
- [x] El stock nunca queda negativo.
- [x] Cada movimiento guarda tipo, cantidad, motivo, usuario, fecha y orden relacionada.
- [x] Los movimientos se pueden consultar por repuesto.
- *Cubre:* BUG-04, FAL-11, RN-21

**HU-17 · Detectar faltantes** · 🟡 · S
*Como administrador, quiero ver los repuestos con stock bajo para reponerlos a tiempo.*
- [ ] Cada repuesto indica si está agotado, bajo o disponible.
- [ ] El listado se puede filtrar por ese estado.
- *Cubre:* RN-19, RN-22

### Épica E: Órdenes de reparación

**HU-18 · Registrar el ingreso de un equipo** · 🔴 · M
*Como técnico, quiero registrar un equipo y su falla para iniciar la reparación.*
- [x] Un cliente inexistente devuelve un error claro.
- [x] Se devuelve el folio.
- [x] El total inicial coincide con la mano de obra y no lo define quien llama.
- [x] El alta y la nota inicial quedan en el historial.
- *Cubre:* BUG-09, BUG-26, RN-24, RN-25, RN-36

**HU-19 · Consultar una orden** · 🔴 · S
*Como técnico, quiero ver el detalle de una orden para saber qué hacer.*
- [x] Incluye folio, cliente, técnico, equipo, repuestos e importes.
- *Cubre:* FAL-03

**HU-20 · Buscar y filtrar órdenes** · 🔴 · M
*Como técnico, quiero filtrar órdenes para encontrar mi trabajo pendiente.*
- [x] `GET /orders` filtra por estado, técnico, DNI, número de serie y fechas, y reemplaza las rutas actuales.
- [x] Un estado inexistente devuelve 400.
- [x] El número de serie devuelve todos los ingresos del equipo.
- [x] Hay paginación y orden.
- *Cubre:* BUG-24, FAL-12

**HU-21 · Avanzar una orden por sus estados** · 🔴 · M
*Como técnico, quiero avanzar la orden paso a paso para reflejar el trabajo real.*
- [x] Solo se permiten las transiciones acordadas en D-01.
- [x] Cada cambio registra usuario, fecha y nota.
- [x] Los estados finales no admiten cambios.
- [x] Hay tests para las transiciones válidas e inválidas.
- *Cubre:* BUG-07, FAL-05, REF-08, REF-21

**HU-22 · Registrar el diagnóstico** · 🔴 · S
*Como técnico, quiero cargar el diagnóstico y los datos del equipo para documentar el trabajo.*
- [x] No permite modificar el estado ni el total.
- [x] Una orden entregada o cancelada no se puede editar.
- *Cubre:* BUG-10, RN-28, REF-21

**HU-23 · Gestionar el presupuesto** · 🟡 · M
*Como técnico, quiero registrar si el cliente aprueba el presupuesto para no trabajar sin autorización.*
- [ ] El presupuesto detalla mano de obra y repuestos.
- [ ] Se registran decisión y fecha.
- [ ] No se puede reparar sin aprobación.
- [ ] El rechazo cancela la orden y repone el stock.
- *Cubre:* FAL-06

**HU-24 · Asignar un técnico** · 🟡 · S
*Como administrador, quiero asignar o reasignar órdenes para repartir el trabajo.*
- [ ] Solo se asigna a usuarios activos.
- [ ] El cambio queda en el historial.
- *Cubre:* FAL-07, RN-27

**HU-25 · Cancelar una orden** · 🔴 · M
*Como técnico, quiero cancelar una orden para cerrar una reparación que no se hará.*
- [x] Es la única forma de llegar a `CANCELADO`.
- [x] Repone todo el stock una sola vez y exige un motivo.
- [x] Conserva qué repuestos se habían usado.
- *Cubre:* BUG-05, RN-31, RN-32, RN-43

**HU-26 · Entregar un equipo** · 🔴 · S
*Como técnico, quiero registrar la entrega para cerrar la orden.*
- [x] Solo se entrega una orden `LISTO`.
- [x] La fecha real se guarda aparte de la prevista.
- *Cubre:* FAL-08, RN-30

**HU-27 · Consultar el historial** · 🟡 · S
*Como responsable del taller, quiero ver qué pasó con una orden para responder reclamos.*
- [ ] Incluye alta, estados, repuestos, importes y asignaciones, con el nombre del usuario.
- *Cubre:* RN-34, RN-35

### Épica F: Repuestos e importes de la orden

**HU-28 · Agregar repuestos** · 🔴 · M
*Como técnico, quiero cargar los repuestos usados para descontarlos y cobrarlos.*
- [x] Solo se permite en los estados acordados en D-02.
- [x] La cantidad es un entero positivo.
- [x] Se conserva el precio del momento.
- [x] Queda en el historial y en los movimientos de stock.
- *Cubre:* BUG-08, RN-37, RN-38, RN-39, RN-41

**HU-29 · Quitar repuestos** · 🔴 · M
*Como técnico, quiero quitar un repuesto mal cargado para corregir la orden.*
- [x] Repone el stock y recalcula el total de forma atómica.
- [x] Un repuesto de otra orden devuelve 404.
- [x] No se permite en órdenes cerradas.
- *Cubre:* BUG-12, FAL-04, RN-42

**HU-30 · Calcular el total automáticamente** · 🔴 · M
*Como responsable del taller, quiero que el total siempre sea correcto para cobrar bien.*
- [x] El total es mano de obra más repuestos y se recalcula ante cualquier cambio.
- [x] No se puede enviar un total ni importes negativos.
- [x] Los importes evitan errores de redondeo.
- *Cubre:* BUG-09, BUG-10, REF-07, REF-18

### Épica G: Calidad y presentación

**HU-31 · Confiar en los tests** · 🔴 · L
*Como desarrollador, quiero tests sobre las reglas importantes para cambiar el código sin miedo.*
- [x] Hay tests unitarios de entidades y casos de uso, incluidos los errores.
- [x] Los e2e recorren el flujo completo contra PostgreSQL.
- [x] La cobertura del dominio y la aplicación llega al 80 %.
- *Cubre:* BUG-29

**HU-32 · Validar cada cambio en CI** · 🔴 · S
*Como desarrollador, quiero que el CI detecte errores antes de integrar cambios.*
- [x] Ejecuta lint sin autocorrección, compilación, tests y e2e.
- [x] Las dependencias no tienen vulnerabilidades altas ni críticas conocidas.
- *Cubre:* BUG-30, BUG-31, BUG-33, BUG-35

**HU-33 · Explorar la API** · 🔴 · S
*Como persona que evalúa el proyecto, quiero documentación interactiva para probar los endpoints.*
- [x] Swagger incluye autenticación, ejemplos y errores.
- *Cubre:* MEJ-02

**HU-34 · Entender el proyecto** · 🔴 · S
*Como persona que evalúa el proyecto, quiero un README claro para entender el problema y las decisiones.*
- [x] Incluye descripción, diagramas, instalación, credenciales de demostración y decisiones técnicas.
- *Cubre:* MEJ-01, MEJ-05, MEJ-09

**HU-35 · Operar la API con seguridad básica** · 🟡 · S
*Como responsable técnico, quiero controles básicos para desplegar una demo pública.*
- [x] Hay `/health`, helmet, CORS configurable y logs estructurados.
- *Cubre:* MEJ-06, MEJ-10

### Épica H: Extras

MEJ-14, MEJ-15 y MEJ-16 quedan como ideas a futuro, sin historia asignada.

**HU-36 · Seguir mi reparación** · 🟢 · M
*Como cliente, quiero consultar el estado de mi equipo sin llamar al taller.*
- [ ] Se usa un código no adivinable y no se muestran datos personales.
- *Cubre:* MEJ-11

**HU-37 · Ver indicadores del taller** · 🟢 · M
*Como administrador, quiero ver métricas para saber cómo funciona el taller.*
- [ ] Muestra órdenes por estado, tiempo medio de reparación y repuestos más usados.
- *Cubre:* MEJ-12

**HU-38 · Emitir un comprobante** · 🟢 · M
*Como técnico, quiero entregar un comprobante de ingreso en PDF al cliente.*
- [ ] Incluye folio, datos del equipo, condición estética y falla.
- *Cubre:* MEJ-13

## 11. Orden de trabajo propuesto

| Etapa | Historias | Resultado |
|---|---|---|
| 1. Poder trabajar | HU-01, HU-32 | Entorno local reproducible y CI confiable |
| 2. Cimientos | HU-03, HU-04, HU-05, HU-06 | Transacciones reales y capas correctas |
| 3. Seguridad | HU-07, HU-08, HU-09 | Acceso controlado |
| 4. Clientes e inventario | HU-11, HU-12, HU-13, HU-15, HU-16 | Datos de base confiables |
| 5. Núcleo del negocio | HU-18 a HU-22, HU-25, HU-26, HU-28 a HU-30 | Ciclo completo de reparación |
| 6. Presentación | HU-02, HU-31, HU-33, HU-34 | **MVP listo para mostrar** |
| 7. Mejoras | HU-14, HU-17, HU-23, HU-24, HU-27, HU-35 | Producto más completo |
| 8. Extras | HU-10, HU-36, HU-37, HU-38 | Diferenciales |

Los tests de HU-31 se escriben junto con cada historia; la etapa 6 completa lo que falte. Si hay que desplegar una demo antes, proteger el inventario (parte de HU-08) debe hacerse primero.

**Una historia está terminada cuando** cumple sus criterios, tiene tests, pasa el CI, respeta las capas y actualiza Swagger y las traducciones.

## 12. Notas de implementación

Qué cambió en la API y por qué. El estado de cada historia, error y regla está en [progreso.md](progreso.md).

### Etapa 1: entorno reproducible y CI

**Decisiones tomadas:**

- Las migraciones ya no se aplican solas al arrancar, salvo con `DB_MIGRATIONS_RUN=true`. Así, iniciar la API en local no modifica una base remota.
- Si las tablas ya existen, la migración inicial solo se registra. No se puede revertir, porque borraría todo.
- Los tests e2e ignoran el `.env` y usan siempre su propia base descartable.

### Seguridad (adelanto de la etapa 3)

- Toda ruta exige sesión, salvo las marcadas con `@Public()`. Hoy la única pública es el login.
- `@Roles()` limita una ruta por rol: cualquier usuario consulta el inventario, pero solo `ADMIN` lo modifica.
- Sin sesión se responde 401; sin permiso, 403.
- Desactivar un usuario o cambiarle el rol tiene efecto inmediato, aunque su token siga vigente. A cambio, cada pedido hace una consulta más a la base.

### Etapa 2: cimientos

- Los casos de uso usan el puerto `UnitOfWork` y no conocen TypeORM. Los repositorios toman la conexión de la transacción en curso, así que cada operación ocupa una sola.
- `findByIdForUpdate` bloquea la fila hasta que termina la operación. Siempre se bloquea primero la orden y después los repuestos, para evitar bloqueos cruzados.

### Máquina de estados (adelanto de la etapa 5)

- `CANCELADO` y `ENTREGADO` ya no se alcanzan con `PATCH /orders/:id`, sino con `/cancel` y `/deliver`.
- Una orden sin técnico asignado solo la puede modificar un `ADMIN`.

### Importes y repuestos (adelanto de las etapas 4 y 5)

- Enviar `totalAmount` al crear o editar una orden responde 400.
- Una orden que ya tenía un total incorrecto se corrige la próxima vez que se edite.

### Respuestas y errores (completa parte de la etapa 2)

Formato de error:

```json
{
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "Hay datos inválidos. Revisá el detalle de cada campo.",
  "details": [{ "field": "brand", "message": "No puede tener más de 50 caracteres." }],
  "timestamp": "2026-03-15T12:00:00.000Z"
}
```

- `code` no cambia con el idioma: es el dato que debe usar un cliente de la API. `details` está siempre y solo trae elementos en los errores de validación.
- Las respuestas son el recurso o una lista, sin envoltorio. Un campo sin valor se devuelve como `null`.
- Crear, editar, cancelar o entregar una orden, y agregarle o quitarle repuestos, responde lo mismo que `GET /orders/:id`. Los listados traen los mismos campos, salvo `parts`.
- Una búsqueda sin resultados devuelve una lista vacía, no un 404.
- Los DNI y SKU repetidos los detecta la base, así que dos altas simultáneas no se duplican.
- Las reglas de negocio incumplidas (stock insuficiente, cambio de estado no permitido) siguen respondiendo 400.

### Alta, búsqueda y cierre de órdenes (etapa 5)

Parámetros de `GET /orders`, todos opcionales:

| Parámetro | Valor |
|---|---|
| `status` | Un estado de la orden |
| `technicianId` | Id del técnico, o `me` para las propias |
| `dni`, `serialNumber` | Valor exacto |
| `from`, `to` | Fecha de ingreso, con ambos extremos incluidos. Sin hora, el día se cuenta en UTC |
| `page`, `limit` | Por defecto 1 y 20; como máximo, 100 por página |
| `sort` | `desc` (las más nuevas primero, por defecto) o `asc` |

- La respuesta es `{ items, total, page, limit }`.
- Reemplaza a `/orders/my-orders`, `/orders/:dni/dni`, `/orders/:serialNumber/serial-number` y `/orders/:status/orders`, que se eliminaron.
- `PATCH /orders/:id/cancel` recibe `reason`, obligatorio, en lugar de `notes`.
- **Requiere la migración** `DeliveryAndCancellation`, que agrega `delivered_at` y `cancellation_reason`. Hay que aplicarla antes de usar esta versión: sin ella fallan las consultas de órdenes. En las órdenes ya entregadas, completa la fecha con la del historial, si existe.

### Clientes e inventario (etapa 4)

| Operación | Detalle |
|---|---|
| `GET /clients` | Filtra por `name` (parcial, sin distinguir mayúsculas) y `dni` (exacto). Reemplaza a `/clients/name/:name` y `/clients/dni/:dni` |
| `GET /clients/:id`, `PATCH /clients/:id` | La edición reemplaza a `/clients/id/:id` y ya no obliga a enviar el DNI |
| `GET /inventory` | Filtra por `search` (SKU o nombre), `lowStock` e `includeInactive`. Reemplaza a `/inventory/low-stock` |
| `GET /inventory/:id` | Detalle de un repuesto, también si está retirado |
| `PATCH /inventory/:id/increase` y `/decrease` | Ahora exigen `reason`, de 5 caracteres como mínimo |
| `PATCH /inventory/:id/deactivate` y `/activate` | Retiran un repuesto del catálogo o lo reincorporan, sin borrarlo |
| `GET /inventory/movements` | Movimientos por `partId` y `orderId`, del más reciente al más antiguo |

- Los listados responden `{ items, total, page, limit }`, igual que las órdenes.
- El stock solo cambia mediante `InventoryItem`, que registra un movimiento en cada cambio. El repositorio guarda ambos en la misma transacción, así que no puede haber un cambio sin rastro. Enviar `stock` al editar un repuesto da 400.
- Cada movimiento guarda tipo, cantidad, saldo, motivo, usuario, fecha y orden. Con `orderId` se ve qué repuestos usó una orden, aunque se haya cancelado.
- Un repuesto retirado no se puede usar ni ajustar, pero sigue visible en las órdenes que lo usaron y acepta sus devoluciones.
- Agregar o quitar un repuesto también queda en el historial de la orden.
- La búsqueda de clientes distingue tildes: `maria` no encuentra a `María`.
- **Requiere la migración** `StockMovements`. Los cambios de stock anteriores a ella no tienen movimientos.

### Usuarios e inicio de sesión (etapa 3)

Todas las rutas de `/users` son solo para `ADMIN`.

| Operación | Detalle |
|---|---|
| `GET /users` | Filtra por `search` (nombre o email), `role` e `includeInactive`. Responde `{ items, total, page, limit }` |
| `GET /users/:id` | Detalle de un usuario, también si está desactivado |
| `POST /users` | Recibe `email`, `fullName`, `role` y `password` (mínimo 6 caracteres, máximo 72 bytes por bcrypt) |
| `PATCH /users/:id` | Cambia solo los campos enviados, incluida la contraseña |
| `PATCH /users/:id/deactivate` y `/activate` | Quitan o devuelven el acceso, sin borrar al usuario |

- El email se guarda en minúsculas y no distingue mayúsculas, ni al ingresar ni al comprobar que sea único.
- No se puede desactivar al último administrador activo ni quitarle el rol, tampoco con dos pedidos simultáneos.
- `POST /auth/login` devuelve en `user` los mismos datos que `GET /users/:id`; `access_token` no cambia.
- **Intentos fallidos:** en 15 minutos se admiten 5 por cuenta y origen, y 20 por origen. Después se responde 429 con el código `TOO_MANY_LOGIN_ATTEMPTS`. Un tercero no puede bloquear la cuenta de otra persona desde otra IP.
- Los contadores están en memoria: se reinician con la API y sirven para una sola instancia. Con más de una, hay que implementar el puerto `LoginAttempts` sobre un almacenamiento compartido, como Redis.
- **Al desplegar, configurar `TRUST_PROXY`** con la cantidad de proxies que tenga el hosting. Con el valor por defecto (0) detrás de un proxy, todos los usuarios comparten IP, así que 20 fallos bloquean a todos. Con un valor mayor al real, la IP se puede falsificar. Render no documenta el número, pero la API lo informa: después del primer inicio de sesión, el log dice `TRUST_PROXY es 0, pero el pedido pasó por N proxies`. Ese N es el valor a configurar. **En Render es 3**, medido el 31/12/2026; si Render cambiara su red, el aviso volvería a aparecer.
- El primer administrador de una base vacía se crea con `npm run seed`.

### Diagnóstico y arquitectura (etapas 2 y 5)

| Operación | Detalle |
|---|---|
| `PATCH /orders/:id` | Edita `technicalDiagnosis`, `equipmentType`, `brand`, `model`, `serialNumber`, `aestheticCondition`, `laborCost` y `deliveryDate`. Exige `notes`. Enviar `status` da 400 |
| `PATCH /orders/:id/status` | Cambia el estado. Recibe `status` y `notes`, ambos obligatorios |

- Al editar, un campo que no se envía no cambia y `null` lo borra. No se pueden borrar tipo, marca ni mano de obra.
- La falla reportada no se edita: es lo que declaró el cliente al ingresar el equipo.
- Pasar una orden al estado que ya tiene da 400. Antes se aceptaba sin hacer nada.
- Lo compartido entre módulos está en `src/shared`, con las mismas capas que un módulo.
- Las excepciones del dominio indican un tipo de error (`NOT_FOUND`, `CONFLICT`) y el filtro HTTP lo traduce a un código de respuesta.
- [architecture.spec.ts](../src/architecture.spec.ts) falla si una importación no respeta las capas. Corre con los tests unitarios.
- TypeScript usa el modo `strict`, salvo la inicialización de propiedades, que en DTOs y entidades hacen las librerías.

### Swagger y datos de demostración (etapa 6)

- La documentación interactiva está en `/docs` y el OpenAPI en `/docs/json`. Es pública; las rutas siguen exigiendo sesión.
- Un test compara las respuestas reales con las documentadas y prueba los ejemplos, para que la documentación no quede desactualizada.
- `npm run seed` crea 3 usuarios, 4 clientes, los 54 repuestos y 9 órdenes, una en cada estado. Usa los casos de uso, así que también genera historial y movimientos. Solo agrega lo que falta y no modifica lo existente. No necesita la API encendida, pero sí las migraciones aplicadas.
- Cuentas: `admin@taller.example`, `lucia@taller.example` y `diego@taller.example`. En una base local, la contraseña es `demo1234`. En una remota hay que elegirla con `SEED_PASSWORD`: la de este documento es pública.
- El historial guarda la hora de cada cambio y no la de la transacción, así conserva el orden cuando hay varios cambios juntos.

### Tests y README (etapa 6)

- Los casos de uso se prueban con repositorios en memoria. La cobertura unitaria de dominio y aplicación pasó del 55 % al 96 % de las líneas, y el CI falla si baja del 80 %.
- El [README](../README.md) explica cómo ejecutar el proyecto, y [decisiones.md](decisiones.md) reúne las decisiones técnicas con sus alternativas.

### Operación y seguridad básica (etapa 7)

- `/health` no consulta la base y `/health/ready` sí. Están separadas para que el control del hosting no mantenga encendida la base de Neon.
- `CORS_ORIGINS` limita qué sitios usan la API desde un navegador. Por defecto admite cualquiera, para no cortar un frontend al actualizar, y en producción lo avisa en el log. La sesión viaja en un encabezado y no en una cookie, así que otro sitio no puede usar la de un visitante.
- Cada pedido se registra con método, ruta, estado, duración, usuario e identificador. No se registran IP, parámetros ni cuerpos, porque pueden tener datos personales.
- Los controles de estado correctos no se registran.
