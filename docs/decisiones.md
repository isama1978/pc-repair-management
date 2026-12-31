# Decisiones técnicas

Cada decisión indica el problema, qué se eligió y qué se pierde a cambio.

## 1. Bloquear filas al cambiar el stock

**Problema.** Dos técnicos agregan la última unidad de un repuesto al mismo tiempo. Si ambos pedidos leen "queda 1", los dos la descuentan.

**Decisión.** La operación bloquea la orden y el repuesto (`SELECT ... FOR UPDATE`) hasta terminar. El segundo pedido espera, lee el stock ya actualizado y recibe un error de stock insuficiente. Siempre se bloquea primero la orden y después los repuestos, para que dos operaciones no se esperen entre sí.

**A cambio.** Los pedidos sobre una misma orden o repuesto se atienden de a uno. En un taller, la espera es imperceptible.

**Alternativa descartada.** Detectar el conflicto con un número de versión y reintentar. No bloquea, pero obliga a cada operación a manejar los reintentos.

## 2. Transacciones detrás de un puerto

**Problema.** Agregar un repuesto cambia cuatro cosas: el stock, la orden, su total y el historial. Se guardan todas o ninguna, pero los casos de uso no deben conocer TypeORM.

**Decisión.** Los casos de uso usan el puerto `UnitOfWork`. Su adaptador abre la transacción y la guarda en un `AsyncLocalStorage`, de donde la toman los repositorios. Si ya hay una en curso, se suma a ella.

**A cambio.** La relación entre un repositorio y su transacción no se ve en el código del caso de uso.

**Alternativa descartada.** Pasar el `EntityManager` como parámetro. Es más explícito, pero lleva TypeORM a la capa de aplicación.

## 3. Reglas en el dominio, formato en los DTOs

**Problema.** Si las reglas están solo en los DTOs, se pierden al usar los casos de uso desde otro lugar, como la carga de datos de demostración.

**Decisión.** Los DTOs validan el formato: tipos, largos y campos obligatorios. Las entidades validan las reglas: transiciones, stock e importes. Al leer de la base no se vuelven a aplicar todas, porque puede haber datos anteriores a una regla.

**A cambio.** Algunas comprobaciones, como un campo obligatorio, están en los dos lugares.

## 4. Errores con código estable y mensaje traducido

**Problema.** Un frontend que compara textos deja de funcionar cuando cambia un mensaje o el idioma.

**Decisión.** Todos los errores tienen el mismo formato, con un `code` que no cambia y un `message` en español o inglés. El dominio lanza errores con un código y un tipo, como `NOT_FOUND`. Un único filtro los convierte en respuestas HTTP.

**A cambio.** Cada error nuevo necesita sus dos traducciones. Un test falla si falta alguna.

## 5. Consultar al usuario en cada pedido

**Problema.** Un token JWT vale 8 horas. Si solo se confía en él, un usuario desactivado conserva el acceso hasta que venza.

**Decisión.** Cada pedido busca al usuario en la base y usa su estado y su rol actuales.

**A cambio.** Hay una consulta más por pedido y se pierde parte de la ventaja de JWT. Para este volumen, importa más que una baja sea inmediata.

## 6. Límite de intentos en memoria

**Problema.** Sin un límite, se pueden probar contraseñas sin parar.

**Decisión.** En 15 minutos se admiten 5 intentos fallidos por cuenta y origen, y 20 por origen. Los contadores están en memoria. El límite por cuenta depende también del origen, para que un tercero no pueda bloquear la cuenta de otra persona.

**A cambio.** Los contadores se pierden al reiniciar y no se comparten entre instancias. Está detrás del puerto `LoginAttempts`, así que se puede reemplazar por Redis sin tocar el inicio de sesión.
