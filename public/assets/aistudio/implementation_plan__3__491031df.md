# Sincronización Bidireccional en Tiempo Real (Administrador ↔ Entrenador)

Unificar la base de datos de atletas entre Administración, el panel del Entrenador en Jefe y las fichas de los jugadores para que altas, ediciones, cambios de equipo y bajas se propaguen de forma automática, bidireccional y en tiempo real sin recargar la página.

### User Review & Critical Decisions

> [!IMPORTANT]
> Se aplicarán las decisiones confirmadas para la unificación de bases de datos:
> - **Sincronización bidireccional completa**: tanto los atletas con cuenta de Google como los registrados manualmente en Administración o por el Entrenador compartirán un padrón único.
> - **Última modificación gana automáticamente**: cada alta, edición o eliminación conserva su marca temporal para resolver ediciones concurrentes de forma determinista sin sobrescribir cambios más recientes con datos antiguos.
> - **Actualización en tiempo real sin recargar**: ambos paneles recibirán eventos en vivo del servidor y de Firestore para reflejar cambios al instante mientras estén abiertos.

### 1. Overview & Core Concept

- **What It Does**: Convierte el padrón de atletas en un único catálogo sincronizado entre el portal Administrativo y el panel del Entrenador en Jefe. Cualquier ajuste realizado por Administración (asignar equipo, corregir dorsal, actualizar WhatsApp o tutor, registrar un nuevo atleta o darlo de baja) aparece de inmediato en el directorio del Entrenador y actualiza el perfil oficial del atleta en cuanto el Entrenador o el jugador tengan sesión activa; del mismo modo, cualquier cambio hecho por el Entrenador o por el propio atleta se refleja instantáneamente en la pestaña **Atletas** y en la emisión de recibos de Administración.
- **Target Audience / Persona**: Entrenador en Jefe y personal administrativo de **Chapultepec Voleibol**, operando muchas veces de forma simultánea desde distintos dispositivos o pestañas.
- **Key Value**: Elimina capturas duplicadas, datos desfasados entre cobranza y cancha, y la necesidad de recargar manualmente las pantallas tras cada ajuste.

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Alta o edición desde Administración**: Al crear un atleta, asignar su equipo (`Chap. Prepa` o `Chap A`–`Chap H`), editar tutor o eliminarlo en Administración, el cambio se guarda en el servidor y se emite en vivo hacia el panel del Entrenador; el Entrenador ve aparecer al atleta o su nuevo dato sin recargar, y si el atleta tiene cuenta de Google vinculada, su ficha en Firestore se actualiza automáticamente.
  2. **Alta, edición o baja desde el Entrenador**: Desde **Directorio del Equipo**, el Entrenador contará también con botón directo para registrar un nuevo atleta manual además de editar o eliminar atletas existentes desde su expediente. Cualquier modificación (incluyendo limpiar el equipo asignado o eliminar a un jugador) se propaga en tiempo real a la lista y selector de recibos de Administración.
  3. **Vinculación automática al iniciar sesión con Google**: Si un atleta fue registrado primero de forma manual en Administración o por el Entrenador con su correo electrónico y posteriormente inicia sesión con Google, su historial y recibos emitidos se vinculan automáticamente a su cuenta oficial sin crear registros duplicados.
  4. **Actualización en vivo en ambos paneles**: Cuando dos sesiones permanecen abiertas simultáneamente, las listas de Administración y del Entrenador se actualizan en silencio y de forma idempotente en segundo plano ante cada evento de cambio.
- **Visual Identity & Theme**:
  - Se conserva íntegra la identidad editorial deportiva de **Chapultepec Voleibol**: lienzo neutro claro (`slate-50`), superficies blancas planas con borde sutil de 1 px (`border-slate-200`), acentos `charcoal-900` y `crimson-600`, tipografía `display` para encabezados y `font-mono tabular-nums` en dorsales, teléfonos, fechas y montos.
  - Los metadatos de atleta mantienen formato tipográfico limpio con separadores `·` (sin acumulación de cápsulas ni bordes laterales gruesos).
  - En el panel del Entrenador se integra un único botón primario **Registrar atleta** en la barra de acciones del directorio, reutilizando la estética limpia de botones y modales ya presente en la aplicación.
- **Interactive Feedback & Motion**:
  - Transiciones discretas ($\le 200\text{ms}$), confirmación explícita antes de eliminar un atleta en cualquiera de los dos paneles (advirtiendo si tiene recibos históricos asociados, que permanecerán resguardados en contabilidad), y avisos breves (`toast`) solo cuando el usuario local ejecuta una acción o cuando ocurre un error recuperable.

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Puente de sincronización en el servidor junto a Firestore**
  - *Chosen Approach*: Mantener a Firestore como almacén en tiempo real de los perfiles de Google (`usuarios`) y a la base del servidor como centro unificado que concentra el padrón completo (atletas vinculados + atletas manuales + registro temporal de bajas) y distribuye eventos en vivo por Server-Sent Events (SSE) tanto a Administración como al Entrenador.
  - *Why*: Administración accede con usuario/contraseña propios sin requerir inicio de sesión con Google, mientras que el Entrenador opera autenticado en Firestore. Este diseño puente permite que ambos trabajen en paralelo y con actualización instantánea respetando las reglas de seguridad de Firestore.
  - *Alternatives Considered*: Depender únicamente de sincronizaciones manuales al recargar o usar permisos de servidor privilegiados fuera del alcance actual del proyecto de Firebase; se descartaron porque no garantizan inmediatez ni compatibilidad sin configuración adicional de nube.
- **Decision 2: Resolución de conflictos por marca temporal ("Última modificación gana") y registro de bajas**
  - *Chosen Approach*: Incorporar una marca temporal de última actualización (`actualizado_en` / `fecha_actualizacion`) en cada registro de atleta y una lista acotada de bajas recientes (`tombstones`) en el servidor, de modo que al sincronizar se compare siempre qué lado cambió más recientemente —incluyendo el borrado intencional de campos opcionales como el equipo o la eliminación del atleta.
  - *Why*: Evita que una sesión abierta con datos anteriores vuelva a sobrescribir un cambio recién guardado o resucite un atleta recién eliminado.
  - *Alternatives Considered*: Priorizar ciegamente un solo rol o ignorar campos vacíos; se descartó porque impedía limpiar equipos asignados o reflejar ediciones hechas desde Administración.

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Live Sync Flow**:

```
┌───────────────────────────┐            ┌─────────────────────────────┐
│   Portal Administración   │            │     Panel del Entrenador    │
│   (Cookie HttpOnly SSE)   │            │  (Google Auth + Bearer SSE) │
└─────────────┬─────────────┘            └──────────────┬──────────────┘
              │ CRUD /api/admin/atletas                 │ Sync + Reconciliación
              │ + Stream /api/admin/events              │ + Stream /api/club/events
              ▼                                         ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   Servidor Express (Fuente de Eventos)               │
│  • Catálogo unificado de atletas (timestamp LWW + bajas recientes)   │
│  • Vinculación automática por correo cuando entra con Google         │
│  • Emisor de eventos en tiempo real (athletes:changed, recibos)      │
└───────────────────────────────────────────────────────┬──────────────┘
                                                        │ Sincronización bidireccional
                                                        ▼
                                         ┌─────────────────────────────┐
                                         │   Cloud Firestore           │
                                         │   Colección /usuarios       │
                                         │   (onSnapshot hacia atletas │
                                         │    y Entrenador en Jefe)    │
                                         └─────────────────────────────┘
```

- **Data Model & State**:
  - **Perfil en Firestore (`Usuario`)**: Se añade el campo opcional `fecha_actualizacion` (marca ISO) tanto en el esquema de validación (`firebase-blueprint.json`) como en las reglas de seguridad (`firestore.rules`) para permitir comparar con precisión la antigüedad frente al registro del servidor al conciliar cambios.
  - **Registro unificado en el servidor**: Mantiene `actualizado_en`, métricas deportivas (`estatura_cm`, `alcance_ataque_cm`, `posicion_principal`, `fecha_nacimiento`), datos de equipo/contacto (`equipo`, `rama`, `numero_camiseta`, `nombre_tutor`, `telefono_tutor`, `email`), origen (`firestore` o `manual`) y un historial acotado de identificadores eliminados (`deletedAthletes`) con su marca temporal.
  - **Bajas y recibos históricos**: Al eliminar un atleta desde Administración o desde el Entrenador, se registra su baja para replicarla al otro panel; los recibos ya emitidos conservan el nombre y folio históricos del atleta para no alterar cortes contables.
- **Interactive Component & State Mapping**:
  - **Canal en tiempo real (SSE)**: Administración escucha eventos mediante cookie `HttpOnly` con reconexión automática; el Entrenador consume su flujo SSE autenticado enviando el token en cabecera (sin exponer credenciales en la URL) y ejecuta una reconciliación bidireccional al conectarse y ante cada evento recibido, usando guardas contra bucles infinitos.
  - **Panel del Entrenador**: Muestra la lista combinada de atletas de Firestore y atletas registrados manualmente por Administración o por el propio Entrenador, permite crear un nuevo atleta desde el directorio, editar datos/equipo de cualquier atleta (propagando al servidor y/o Firestore) y eliminar con confirmación.
  - **Panel Administrativo**: Añade acción de eliminar atleta con confirmación en la pestaña **Atletas** y ficha del jugador, y actualiza automáticamente la lista de atletas y recibos en cuanto el Entrenador o un jugador modifican datos en Firestore.
- **Verified Security Safeguards**:
  - Todas las rutas de sincronización y flujos en tiempo real validan la sesión administrativa mediante cookie segura `HttpOnly` con verificación de origen, o el token verificado de Firebase restringido al Entrenador en Jefe o al propio atleta dueño del perfil.
  - Los tokens de autenticación nunca viajan en parámetros de URL ni se almacenan en almacenamiento local del navegador.
  - Las reglas de Firestore y el esquema del proyecto se mantienen sincronizados y validados para aceptar únicamente la marca temporal de actualización dentro de los límites de longitud y permisos de cada rol.
