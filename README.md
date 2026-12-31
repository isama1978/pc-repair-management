# Taller de reparación de PCs · API

[![CI](https://github.com/isama1978/pc-repair-management/actions/workflows/ci.yml/badge.svg)](https://github.com/isama1978/pc-repair-management/actions/workflows/ci.yml)

API REST para gestionar un taller de reparación de computadoras: el ingreso del equipo, el diagnóstico, los repuestos, el cobro y la entrega. Es un proyecto de portfolio, hecho con **NestJS, TypeScript y PostgreSQL**.

**Demo:** [pc-repair-management.onrender.com/docs](https://pc-repair-management.onrender.com/docs). Si estuvo un rato sin uso, la primera respuesta puede demorar. Muestra la documentación completa; para probarla con sesión, conviene la instalación local.

## Qué resuelve

En un taller chico, las órdenes suelen quedar en papel o en una planilla. Entonces no se sabe en qué estado está un equipo, quién usó un repuesto ni por qué cambió un total. Esta API lo resuelve así:

- **Órdenes con estados definidos.** Una orden no puede saltear etapas, y cada cambio guarda quién lo hizo, cuándo y por qué.
- **Stock confiable.** Usar un repuesto lo descuenta y cancelar la orden lo devuelve. Dos técnicos no pueden usar la misma última unidad.
- **Importes calculados.** El total es siempre mano de obra más repuestos, con el precio del momento en que se usaron. Nadie puede escribirlo a mano.
- **Permisos por rol.** Un técnico ve todas las órdenes, pero solo modifica las suyas. Los precios, el stock y los usuarios son del administrador.

## Probarlo en dos minutos

Solo hace falta Docker:

```bash
docker compose up -d --build --wait
docker compose exec api node dist/database/seed
```

Abrí **http://localhost:3000/docs**, ingresá con `POST /auth/login` y pegá el `access_token` en **Authorize**.

| Cuenta | Rol | Contraseña |
|---|---|---|
| `admin@taller.example` | Administrador | `demo1234` |
| `lucia@taller.example` | Técnica | `demo1234` |
| `diego@taller.example` | Técnico | `demo1234` |

El segundo comando carga 54 repuestos, 4 clientes y 9 órdenes, una en cada estado. Se puede repetir sin duplicar datos. La contraseña de la tabla vale solo para una base local.

## Ciclo de una orden

```mermaid
stateDiagram-v2
    [*] --> RECIBIDO
    RECIBIDO --> DIAGNOSTICANDO
    DIAGNOSTICANDO --> PRESUPUESTADO
    PRESUPUESTADO --> REPARANDO
    PRESUPUESTADO --> ESPERANDO_REPUESTO
    PRESUPUESTADO --> DIAGNOSTICANDO
    ESPERANDO_REPUESTO --> REPARANDO
    REPARANDO --> TESTEANDO
    REPARANDO --> ESPERANDO_REPUESTO
    TESTEANDO --> LISTO
    TESTEANDO --> REPARANDO
    LISTO --> ENTREGADO
    LISTO --> REPARANDO
    ENTREGADO --> [*]
```

Además, se puede cancelar desde cualquier estado anterior a `LISTO`: los repuestos vuelven al stock y solo queda por cobrar la mano de obra.

## Arquitectura

Es una arquitectura hexagonal: las reglas del taller no dependen de NestJS, de la base ni de HTTP.

```mermaid
flowchart LR
    cliente([Cliente HTTP]) --> http

    subgraph infraIn [infrastructure]
        http[Controladores, DTOs y guards]
    end
    subgraph app [application]
        casos[Casos de uso]
        puertosApp[/Puertos: UnitOfWork, PasswordHasher, TokenService/]
    end
    subgraph dom [domain]
        entidades[Entidades y reglas]
        puertosDom[/Puertos: repositorios/]
    end
    subgraph infraOut [infrastructure]
        adaptadores[TypeORM, bcrypt y JWT]
    end

    http --> casos
    casos --> entidades
    casos --> puertosApp
    casos --> puertosDom
    adaptadores -. implementa .-> puertosApp
    adaptadores -. implementa .-> puertosDom
    adaptadores --> base[(PostgreSQL)]
```

```text
src/
├── modules/
│   ├── auth/         sesión y usuarios
│   ├── clients/      clientes
│   ├── inventory/    repuestos y movimientos de stock
│   └── orders/       órdenes, repuestos usados e historial
│       ├── domain/          reglas, sin librerías
│       ├── application/     un caso de uso por operación
│       └── infrastructure/  HTTP y persistencia
├── shared/           lo común a todos los módulos, con las mismas capas
├── database/         migraciones y datos de demostración
└── i18n/             mensajes en español e inglés
```

[Un test](src/architecture.spec.ts) falla si alguna importación no respeta estas capas.

## Modelo de datos

```mermaid
erDiagram
    clients ||--o{ repair_orders : "trae equipos"
    users |o--o{ repair_orders : "tiene asignadas"
    repair_orders ||--o{ order_parts : usa
    inventory ||--o{ order_parts : "se usa en"
    repair_orders ||--o{ order_history : registra
    users |o--o{ order_history : "hace cambios"
    inventory ||--o{ stock_movements : registra
    repair_orders |o--o{ stock_movements : origina
    users |o--o{ stock_movements : realiza

    users {
        uuid id PK
        varchar email UK
        user_role role
        boolean is_active
    }
    clients {
        uuid id PK
        varchar dni UK
        varchar full_name
    }
    inventory {
        uuid id PK
        varchar sku UK
        integer stock
        numeric unit_price
        boolean is_active
    }
    repair_orders {
        uuid id PK
        serial folio UK
        uuid client_id FK
        uuid technician_id FK
        order_status status
        numeric labor_cost
        numeric total_amount
    }
    order_parts {
        uuid id PK
        uuid order_id FK
        uuid part_id FK
        integer quantity
        numeric price_at_snapshot
    }
    order_history {
        uuid id PK
        uuid order_id FK
        uuid user_id FK
        order_status new_status
        text notes
    }
    stock_movements {
        uuid id PK
        uuid part_id FK
        uuid order_id FK
        varchar type
        integer quantity
        integer stock_after
    }
```

El diagrama muestra las columnas principales.

## Decisiones técnicas

| Decisión | Por qué |
|---|---|
| [Bloquear filas al cambiar el stock](docs/decisiones.md#1-bloquear-filas-al-cambiar-el-stock) | Dos pedidos simultáneos no pueden vender la misma unidad |
| [Transacciones detrás de un puerto](docs/decisiones.md#2-transacciones-detrás-de-un-puerto) | Los casos de uso son atómicos sin conocer TypeORM |
| [Reglas en el dominio, formato en los DTOs](docs/decisiones.md#3-reglas-en-el-dominio-formato-en-los-dtos) | Las reglas valen también fuera de HTTP |
| [Errores con código estable y mensaje traducido](docs/decisiones.md#4-errores-con-código-estable-y-mensaje-traducido) | El frontend no depende del texto |
| [Consultar al usuario en cada pedido](docs/decisiones.md#5-consultar-al-usuario-en-cada-pedido) | Una baja tiene efecto inmediato, aunque el token siga vigente |
| [Límite de intentos en memoria](docs/decisiones.md#6-límite-de-intentos-en-memoria) | Alcanza para una instancia y no agrega infraestructura |

## Desarrollo

Requiere Node 22 o superior y Docker.

```bash
npm ci
cp .env.example .env
docker compose up -d db      # PostgreSQL en el puerto 5434
npm run migration:run
npm run seed                 # opcional
npm run start:dev
```

Las variables de entorno están explicadas en [.env.example](.env.example). La API no arranca si falta alguna obligatoria o tiene un valor inválido.

### Tests

```bash
npm test                               # unitarios
npm run test:cov                       # con cobertura: mínimo 80 % en dominio y aplicación
docker compose up -d --wait db-test    # base descartable para los e2e
npm run test:e2e
```

Los e2e corren contra PostgreSQL real e incluyen pedidos simultáneos sobre el mismo stock. También comprueban que las respuestas coincidan con la documentación de Swagger. En cada pull request, el CI ejecuta lint, compilación, tests, auditoría de dependencias y una prueba de la imagen de Docker.

### Despliegue

1. Definir las variables de `.env.example`, con un `JWT_SECRET` propio.
2. Aplicar las migraciones con `npm run migration:run`, o usar `DB_MIGRATIONS_RUN=true`.
3. Compilar con `npm run build` e iniciar con `npm run start:prod`.
4. Definir `CORS_ORIGINS` con la dirección del frontend. Por defecto, cualquier sitio puede usar la API.
5. Configurar `TRUST_PROXY` con la cantidad de proxies del hosting. Si no coincide, la API avisa en el log el valor detectado al primer inicio de sesión.

Para controlar el estado, `/health` indica si la API responde y `/health/ready`, si puede usar la base. El control periódico del hosting debe usar `/health`: la otra mantendría encendida una base que se suspende sin uso.

En producción, el log es un JSON por línea. Cada respuesta trae un `X-Request-Id`, que también figura en el log de los errores.

Para cargar los datos de demostración en una base remota hay que elegir la contraseña con `SEED_PASSWORD`.

## Más documentación

- [Guía para el frontend](docs/guia-frontend.md): reglas, casos de uso y contrato de cada endpoint
- [Decisiones técnicas](docs/decisiones.md)
- [Progreso](docs/progreso.md): qué está hecho, en qué pull request y qué falta
- [Análisis](docs/analisis-backend.md): punto de partida, reglas de negocio, historias de usuario y notas de cada cambio
