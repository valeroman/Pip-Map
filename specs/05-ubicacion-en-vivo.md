---
id: 05-ubicacion-en-vivo
title: Ubicación en vivo
state: Implementado
date: 2026-07-02
objective: Escribir la posición del usuario logueado (simulada por ahora) en `live_locations`, suscribirse a Realtime, y mostrar en el dashboard marcadores reales con su trayectoria (`location_history`) por cada miembro del grupo.
dependencies: 04-grupos-familiares
---

## Scope

**Dentro:**

- **Simulación de posición propia:** al montar `/dashboard`, arranca automáticamente (sin botón) un client component que cada ~3s calcula un delta aleatorio (random walk) desde la última posición conocida del usuario y hace upsert en `live_locations` (`group_id`, `user_id`, `lat`, `lng`, `heading`, `speed`, `sharing: true`, `updated_at: now()`). Se detiene al desmontar el componente (logout / cerrar pestaña).
- **Historial:** cada tick que actualiza `live_locations` también inserta una fila en `location_history` (`group_id`, `user_id`, `lat`, `lng`, `created_at`).
- **Suscripción Realtime:** un canal sobre `live_locations` filtrado por `group_id=eq.<groupId>` que actualiza en memoria la posición de cualquier miembro del grupo sin recargar la página.
- **Reemplazo del mock del mapa:** marcadores reales (`lat`, `lng`) por cada miembro con fila en `live_locations`. Marcador con **transición suave** (CSS) entre la posición anterior y la nueva cuando llega un update — no salta instantáneo.
- **Trayectoria dibujada (polyline) por miembro:** al cargar `/dashboard`, se trae de `location_history` el recorrido reciente de cada miembro del grupo (últimos 5 minutos) y se dibuja como línea en el mapa. A medida que llegan updates de Realtime, cada nueva posición se agrega al final de la línea de ese miembro (sin volver a consultar `location_history`, ya que cada update de `live_locations` corresponde 1:1 a la fila que se acaba de insertar en `location_history`). La línea se recorta a un máximo de 50 puntos por miembro para no crecer sin límite en una sesión larga.
- **Reemplazo de ESTADO/ÚLTIMA SEÑAL en la tabla del panel izquierdo:** ESTADO = `ACTIVO` si `updated_at` < 2 min, `INACTIVO` si es más viejo, `SIN SEÑAL` (texto plano, sin badge) si el miembro nunca tuvo fila en `live_locations`. ÚLTIMA SEÑAL = tiempo relativo desde `updated_at`, o `—` si `SIN SEÑAL`.
- Se elimina el mock `MOCK_MAP_MEMBERS` y el tipo `MemberStatus` se reduce a `ACTIVO | INACTIVO`.
- Origen del random walk: continúa desde la última fila en `live_locations` si existe; si no, arranca en `MAP_CENTER` con un offset determinístico por `user_id`.
- Mantener el tema Fallout/Pip-Boy ya aplicado — la línea de trayectoria usa el mismo color que el marcador del miembro (por estado).

**Fuera de scope (para specs futuras):**

- Captura de GPS real vía app móvil o `navigator.geolocation` del browser — se simula. Cuando exista la app móvil, cada usuario transmitirá su posición real y aparecerá igual en el dashboard web (el canal Realtime es por `group_id`, no depende de quién escribe).
- Ver trayectoria histórica más allá de la sesión/ventana de 5 minutos (ej. "ver dónde estuvo ayer", selector de fecha) — esta spec solo muestra el tramo reciente en vivo.
- Columna `sharing` — existe en el schema pero no se lee ni se expone en la UI; se asume `true` siempre.
- Rotar el ícono del marcador según `heading`, o mostrar `speed` en la UI — se calculan y guardan, pero no se usan visualmente.
- Estados `ALERTA`/`PELIGRO` — se quitan del vocabulario por falta de disparador real.
- Panel derecho "LOG DE EVENTOS" — sigue con el mock `EVENTS`, sin cambios.
- Autocentrado dinámico del mapa según posición de los miembros — `MAP_CENTER`/`MAP_ZOOM` siguen fijos.
- Botón manual de simular/detener movimiento — automático.
- Multi-grupo, responsive mobile.

---

## Data model

Esta spec no crea tablas nuevas — reutiliza el esquema ya provisionado en Supabase.

**Esquema reutilizado (referencia, confirmado por el usuario):**

```sql
live_locations (group_id uuid, user_id uuid, lat double precision, lng double precision, heading double precision, speed double precision, sharing boolean, updated_at timestamptz)
-- 1 fila por user_id, PK/unique compuesta (group_id, user_id) (upsert on conflict group_id, user_id)

location_history (id uuid, group_id uuid, user_id uuid, lat double precision, lng double precision, created_at timestamptz)
-- append-only, 1 fila por tick
```

> **Confirmado en el paso 1 del plan (verificado contra Supabase real):**
>
> - La columna de grupo en `live_locations` es `group_id` (no `grupo_id` como decía una versión anterior de este documento).
> - El conflict target del upsert es la constraint compuesta `(group_id, user_id)`, no `user_id` solo — confirmado empíricamente vía PostgREST (`on_conflict=user_id` da `42P10: no unique or exclusion constraint`, `on_conflict=group_id,user_id` sí matchea).
> - Policies RLS confirmadas por el usuario vía `pg_policies`: `live_select`/`history_select` (`SELECT`, rol `authenticated`, `qual: is_member(group_id)`), `live_insert`/`history_insert` (`INSERT`, rol `authenticated`), `live_update` (`UPDATE`, rol `authenticated`, `qual: user_id = auth.uid()`). No falta nada — no se requiere migración.

**Estado en memoria del client component (no persistido, se recalcula al montar):**

```ts
type GroupMemberLocation = {
  userId: string;
  name: string;
  isOwner: boolean;
  lat: number | null;
  lng: number | null;
  heading: number | null;
  updatedAt: string | null; // ISO, null = nunca tuvo señal
  trail: [number, number][]; // [lat, lng][], máx. 50 puntos, más viejo primero
};
```

**Cálculo del tick de simulación (cada ~3s, solo para el usuario logueado):**

```ts
const next = { lat: prev.lat + randomDelta(), lng: prev.lng + randomDelta() };
const heading = bearing(prev, next);
const speed = distance(prev, next) / tickSeconds;
```

**Canal Realtime (por grupo):**

```ts
supabase
  .channel(`live_locations:${groupId}`)
  .on(
    "postgres_changes",
    {
      event: "*",
      schema: "public",
      table: "live_locations",
      filter: `group_id=eq.${groupId}`,
    },
    (payload) => {
      /* actualiza posición + hace push del punto al trail del miembro, recorta a 50 */
    },
  )
  .subscribe();
```

**Query inicial de miembros (server):**

> **Corrección hecha en el paso 5 (verificado contra Supabase real):** no existe foreign key entre `group_members` y `live_locations`, así que el embed `live_locations(...)` de la versión original de este documento falla con `PGRST200: Could not find a relationship`. Se resuelve con dos queries separadas (igual patrón que ya se usaba para `location_history`) combinadas en memoria por `user_id`.

```ts
const { data: members } = await supabase
  .from("group_members")
  .select("user_id, joined_at, profiles(display_name)")
  .eq("group_id", groupId);

const { data: locations } = await supabase
  .from("live_locations")
  .select("user_id, lat, lng, heading, updated_at")
  .eq("group_id", groupId);
// combinar por user_id en memoria
```

**Query inicial de trayectoria reciente (server, últimos 5 minutos, agrupada por `user_id` en memoria):**

```ts
supabase
  .from("location_history")
  .select("user_id, lat, lng, created_at")
  .eq("group_id", groupId)
  .gte("created_at", fiveMinutesAgoISOString)
  .order("created_at", { ascending: true });
```

**Props actualizados de `MapPanel`/`MapPanelInner`:**

```ts
export type MapMember = {
  id: number;
  name: string;
  status: MapMemberStatus;
  lat: number;
  lng: number;
  trail: [number, number][]; // se dibuja como <Polyline> del mismo color que el marker
};
```

---

## Implementation plan

1. **Verificar schema y RLS reales en Supabase**
   Confirmar PK de `live_locations` (se asume `user_id`) y que existan policies de `select` sobre `live_locations`/`location_history` para compañeros de grupo. Si falta, se agrega ahí mismo antes de seguir.
   El sistema queda funcional: no se toca código todavía.

2. **Crear `lib/geo.ts` con las funciones puras del random walk**
   `randomDelta()`, `bearing(a, b)`, `distanceMeters(a, b)`. Sin dependencias de Supabase ni de React.
   Verificación manual: probar con dos puntos conocidos que `bearing`/`distanceMeters` devuelvan valores sensatos.

3. **Reducir el vocabulario de estado y agregar `trail` a `MapPanel.tsx`/`MapPanelInner.tsx`**
   `MapMemberStatus` pasa a `"ACTIVO" | "INACTIVO"`. `MapMember` gana el campo `trail: [number, number][]`. En `MapPanelInner.tsx` se agrega un `<Polyline positions={m.trail} pathOptions={{ color: MARKER_COLOR[m.status], weight: 4, opacity: 0.6 }} />` por miembro (solo si `trail.length >= 2`), y el `<Marker>` existente pasa a tener una transición CSS suave de posición.
   El mapa sigue funcionando con `MOCK_MAP_MEMBERS` en este paso (se le agrega `trail: []` al mock para no romper tipos).

4. **Crear `components/dashboard/LiveTracking.tsx` (client component)**
   Recibe `initialMembers: GroupMemberLocation[]` (ya con `trail` poblado desde la query de `location_history` de los últimos 5 minutos), `groupId: string`, `currentUserId: string`.
   - `useEffect` A (solo para `currentUserId`): cada 3s calcula el próximo punto con `lib/geo.ts`, hace `upsert` en `live_locations` e `insert` en `location_history`.
   - `useEffect` B: canal Realtime filtrado por `group_id=eq.${groupId}` — en cada evento actualiza `lat/lng/heading/updatedAt` del miembro y hace `push` del nuevo punto a su `trail`, recortando a 50 con `slice(-50)`.
   - Renderiza (Fragment) el Card izquierdo (tabla con ESTADO/ÚLTIMA SEÑAL) y el Card central (`<MapPanel>` con marcador + trail por miembro).
     El sistema queda funcional: componente nuevo, aún no montado en la página.

5. **Reescribir `app/dashboard/page.tsx`**
   `getGroupMembers` incluye el join a `live_locations` y una segunda query a `location_history` (últimos 5 min) para armar el `trail` inicial por `user_id`. Se elimina `MOCK_MAP_MEMBERS`, `MemberStatus` local, y el JSX estático de tabla + `<MapPanel>`. Se monta `<LiveTracking initialMembers={...} groupId={groupId} currentUserId={user.id} />` en el contenedor flex de 3 columnas (el Card derecho de eventos no se toca).
   Verificación manual: `npm run dev`, `/dashboard` carga con datos iniciales (marcador + trail si hubo historial reciente).

6. **Verificar flujo completo en browser con dos sesiones**
   Dos usuarios del mismo grupo en dos ventanas: cada uno ve su propio marcador moverse suavemente y dejar una línea de trayectoria, y ve también el marcador + trayectoria del otro moverse sin refrescar. Cerrar una pestaña → el otro, pasados 2 min, ve pasar a ese miembro a `INACTIVO` (la línea deja de crecer, pero no desaparece). Verificar en Supabase que `location_history` acumula filas por tick.

---

## Acceptance criteria

- [x] `lib/geo.ts` existe con `randomDelta`, `bearing`, `distanceMeters`
- [x] `MapMemberStatus` solo admite `ACTIVO`/`INACTIVO` en `MapPanel.tsx`/`MapPanelInner.tsx`
- [x] Al entrar a `/dashboard`, sin acción manual, arranca la simulación de posición del usuario logueado
- [x] Cada ~3s se hace upsert en `live_locations` con `lat`/`lng`/`heading`/`speed`/`updated_at` actualizados
- [x] Cada tick también inserta una fila en `location_history` (verificable en Supabase, la cantidad de filas crece)
- [x] El marcador del usuario logueado se mueve en el mapa con transición suave (no salto instantáneo), sin recargar la página
- [x] Un segundo usuario del mismo grupo, en otra sesión, ve moverse el marcador del primero sin refrescar (vía Realtime)
- [x] Al cargar `/dashboard`, cada miembro con historial en los últimos 5 minutos muestra una línea de trayectoria dibujada en el mapa
- [x] La línea de trayectoria de cada miembro se extiende en tiempo real a medida que llegan nuevas posiciones, sin volver a consultar `location_history`
- [x] La trayectoria de un miembro no supera los 50 puntos (se recorta el extremo más viejo)
- [x] Un miembro sin fila nunca en `live_locations` no dibuja marcador ni trayectoria
- [x] Columna ESTADO muestra `ACTIVO` si `updated_at` < 2 min, `INACTIVO` si es más viejo, y `SIN SEÑAL` (texto plano) si nunca tuvo fila
- [x] Columna ÚLTIMA SEÑAL muestra tiempo relativo desde `updated_at`, o `—` si `SIN SEÑAL`
- [x] Al cerrar la pestaña/desloguear, el `setInterval` de simulación se limpia
- [x] El panel derecho "LOG DE EVENTOS" sigue mostrando el mock `EVENTS` sin cambios
- [x] El tema Fallout/Pip-Boy se mantiene sin regresiones visuales en `/dashboard`

---

## Decisions

- **Simulación automática al montar el dashboard vs botón manual:** automática. Razón: en producción la app móvil reportará posición sola, sin acción del usuario; un botón sería código descartable.
- **Random walk vs path predefinido:** random walk desde la última posición conocida. Razón: simple, no requiere armar coordenadas a mano, alcanza para validar el pipeline de Realtime y trayectoria.
- **Origen del random walk — continuar desde `live_locations` si existe, si no `MAP_CENTER` + offset por `user_id`:** evita saltos en cada refresh y solapamiento entre usuarios de prueba.
- **Trayectoria dibujada SÍ entra en esta spec (cambio respecto al planteo inicial):** se reconsideró después de aclarar que "ver la ruta en tiempo real" significa ver una línea dibujada, no solo el punto moviéndose. Razón: es el caso de uso central del feature (ver a la familia moverse), no tiene sentido diferirlo a otra spec.
- **Trayectoria se arma con dos fuentes — `location_history` solo para el tramo inicial (últimos 5 min) y Realtime de `live_locations` para lo que sigue:** se eligió esto en vez de suscribirse también a `location_history`. Razón: cada tick escribe ambas tablas en simultáneo (mismo punto), así que suscribirse dos veces sería redundante — alcanza con extender el `trail` en memoria con cada evento de `live_locations`.
- **Ventana de 5 minutos para el tramo inicial de trayectoria:** valor elegido para tener contexto visual al cargar sin traer historial completo de sesiones viejas. Ajustable a futuro sin cambiar la arquitectura.
- **Cap de 50 puntos por trail:** evita crecimiento sin límite de memoria/renderizado en una sesión larga. Con ticks de 3s, 50 puntos cubren ~2.5 minutos de trayectoria visible en todo momento.
- **Transición suave del marcador vía CSS (no librería de animación):** se anima la posición del ícono del marker con `transition` CSS al re-renderizar, evitando sumar una dependencia nueva (ej. `leaflet.marker.slideto`) para un efecto visual simple.
- **`sharing` no se lee ni se expone en esta spec:** se asume `true` siempre. Razón: toggle de privacidad sin UI todavía.
- **`heading`/`speed` se calculan y guardan aunque no se usan visualmente:** son columnas ya provisionadas; no calcularlas dejaría la fila incompleta sin necesidad.
- **Estados `ALERTA`/`PELIGRO` se eliminan del vocabulario:** no hay fuente de datos real ni futura definida para esos estados en esta spec.
- **Un solo client component (`LiveTracking`) para tabla + mapa:** comparten el mismo estado (`members` con `trail`) y ciclo de vida (misma suscripción Realtime); un Context agregaría una capa sin beneficio a esta escala.
- **`MAP_CENTER`/`MAP_ZOOM` sin autocentrado dinámico:** no fue pedido; autocentrar es una decisión de UX propia que merece su propia definición.
- **Ver trayectoria histórica más allá de la ventana de 5 min (ej. "dónde estuvo ayer"):** descartado de esta spec. Razón: requiere selector de fecha/rango, es una feature de consulta distinta a "ver en vivo".

---

## Risks

| Risk                                                                                                                                                                                              | Mitigation                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ~~No está confirmado que existan policies RLS...~~ Confirmado en el paso 1: existen y están correctas (`is_member(group_id)` en SELECT de ambas tablas)                                           | Resuelto — sin acción pendiente                                                                                                                                                                 |
| React-Leaflet mueve el `<Marker>` reposicionando el ícono vía la API de Leaflet, no vía CSS del DOM directamente — lograr una transición suave puede requerir más que un simple `transition: all` | Se investiga en el paso 3 del plan (posible uso de `L.divIcon` con CSS transition sobre `transform`, que si funciona con Leaflet); si no alcanza, se documenta como decisión revisada ahí mismo |
| Cada pestaña de dashboard abierta escribe su propia simulación — dos pestañas del mismo usuario duplican ticks                                                                                    | Aceptable para esta escala de prueba; no se agrega lock entre pestañas                                                                                                                          |
| El canal Realtime puede desconectarse silenciosamente sin que la UI lo indique                                                                                                                    | Fuera de scope manejar reconexión visible; se define en spec futura de robustez si hace falta                                                                                                   |
| Grupos con muchos miembros y trayectorias largas podrían impactar el rendimiento de render del mapa (muchas `Polyline` + `Marker` actualizándose cada 3s)                                         | Aceptable para el tamaño esperado de un grupo familiar (pocos miembros); el cap de 50 puntos por trail ya acota el costo por miembro                                                            |
| Cálculo de `heading`/`speed` con deltas muy chicos puede dar valores con ruido (bearing inestable)                                                                                                | No crítico porque no se muestran en la UI todavía; alcanza con que no rompan la escritura (ej. NaN)                                                                                             |

---

## What is **not** in this spec

- Captura de GPS real vía app móvil o `navigator.geolocation` del browser.
- Ver trayectoria histórica más allá de la ventana de 5 minutos (selector de fecha).
- Columna `sharing` / toggle de privacidad en la UI.
- Rotar el marcador según `heading` o mostrar `speed` en la UI.
- Estados `ALERTA`/`PELIGRO`.
- Cambios al panel "LOG DE EVENTOS".
- Autocentrado dinámico del mapa.
- Multi-grupo, responsive mobile.

Cada uno de estos, si se implementa, va en su propia spec.
