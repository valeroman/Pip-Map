---
id: 06-gps-real
title: Ubicación real vía GPS del navegador
state: Implementado
date: 2026-07-06
objective: Reemplazar el random walk simulado por la posición real del navegador (Geolocation API), activada explícitamente por el usuario con un botón, manteniendo intacta la lectura de posiciones/rutas de otros miembros vía Supabase.
dependencies: 05-ubicacion-en-vivo
---

## Scope

**Dentro:**

- Botón explícito **"Activar ubicación"** en el panel izquierdo de `LiveTracking.tsx`, visible solo para el usuario logueado. Al hacer click, se llama a `navigator.geolocation.watchPosition`, disparando el prompt nativo de permiso del navegador.
- Con permiso concedido, `watchPosition` emite continuamente; se throttlea la escritura a Supabase a **como máximo 1 vez cada 3s**, y **solo si la nueva posición está a más de 5 metros** de la última posición escrita (`distanceMeters` de `lib/geo.ts`). Si no hubo movimiento suficiente, no se escribe nada ese ciclo.
- `heading`/`speed` se toman tal cual los entrega el navegador (`coords.heading`, `coords.speed`) — `null` si el usuario está quieto o el navegador no los provee. No hay cálculo manual de reemplazo.
- El botón es **toggle**: una vez activado pasa a decir "Desactivar ubicación"; al desactivar se llama `clearWatch` y se deja de escribir. Las filas ya escritas en `live_locations`/`location_history` no se borran.
- Cualquier error de geolocalización (permiso denegado, posición no disponible, timeout) muestra el **mismo mensaje genérico de error** junto al botón, y ese usuario queda como `SIN SEÑAL` para el resto del grupo. No hay botón "Reintentar" — recargar la página es la única forma de que el navegador vuelva a preguntar.
- El estado de activación **no persiste** entre recargas ni sesiones — cada carga de `/dashboard` empieza desactivado y exige apretar el botón de nuevo.
- Un usuario que **no** activa su propio GPS igual ve en el mapa los marcadores y rutas del resto del grupo — la lectura vía Realtime/`location_history` no depende de tener el GPS propio activo.
- Se elimina de `lib/geo.ts` y `LiveTracking.tsx`: `randomDelta`, `bearing`, y el origen simulado `deterministicOffset`/`MAP_CENTER + offset`. `distanceMeters` se conserva (se reutiliza para el filtro de umbral de movimiento).
- Si aún no llegó el primer fix real del navegador, no se escribe nada (no hay "origen simulado" de arranque).

**Fuera de scope (para specs futuras):**

- Rotar el ícono del marcador según `heading` real o mostrar `speed` en la UI (ya estaba fuera en 05).
- Toggle de privacidad `sharing` visible en la UI o políticas RLS basadas en ese campo.
- Persistir el estado de activación entre sesiones (`localStorage` o similar).
- Despliegue en HTTPS / infraestructura de producción — se verifica en `localhost`, contexto seguro válido para la Geolocation API.
- Distinguir mensajes de error específicos por tipo (denegado vs. timeout vs. no disponible) — todos comparten el mismo mensaje genérico.
- Cambios al umbral de 2 min para `ACTIVO`/`INACTIVO` o al vocabulario de estados — ya definido en 05, sin cambios.
- Multi-grupo, responsive mobile.

---

## Data model

Esta spec no crea tablas nuevas ni columnas nuevas — reutiliza el mismo esquema de `05-ubicacion-en-vivo` (`live_locations`, `location_history`). Solo cambia el **origen** de los datos que se escriben y el estado en memoria del client component.

**`lib/geo.ts` — se elimina `randomDelta` y `bearing`, se conserva `distanceMeters`:**

```ts
export type Point = { lat: number; lng: number };
export function distanceMeters(a: Point, b: Point): number; // sin cambios
```

**Estado nuevo en `LiveTracking.tsx` (no persistido):**

```ts
type GpsStatus = "OFF" | "ACTIVE" | "ERROR";

// refs, no state — no deben disparar re-render
const watchIdRef = useRef<number | null>(null);
const lastWrittenRef = useRef<{ lat: number; lng: number; at: number } | null>(
  null,
);
```

**Constantes:**

```ts
const MIN_MOVEMENT_METERS = 5; // umbral para descartar jitter de GPS
// TICK_MS (3000) se reutiliza como intervalo mínimo entre escrituras
```

**Filtro throttle + movimiento (reemplaza el `setInterval` del random walk):**

```ts
function shouldWrite(
  next: { lat: number; lng: number },
  last: { lat: number; lng: number; at: number } | null,
  now: number,
): boolean {
  if (!last) return true;
  if (now - last.at < TICK_MS) return false;
  return distanceMeters(last, next) > MIN_MOVEMENT_METERS;
}
```

**Llamada a la Geolocation API (al activar el botón):**

```ts
watchIdRef.current = navigator.geolocation.watchPosition(
  (position) => {
    const next = {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
    };
    const now = Date.now();
    if (!shouldWrite(next, lastWrittenRef.current, now)) return;
    lastWrittenRef.current = { ...next, at: now };
    // upsert live_locations + insert location_history (mismo patrón que 05)
  },
  () => setGpsStatus("ERROR"),
  { enableHighAccuracy: true, maximumAge: 0 },
);
```

**Fila escrita en Supabase (upsert `live_locations` / insert `location_history`):**

```ts
{
  group_id: groupId,
  user_id: currentUserId,
  lat: position.coords.latitude,
  lng: position.coords.longitude,
  heading: position.coords.heading ?? null,
  speed: position.coords.speed ?? null,
  sharing: true,
  updated_at: new Date().toISOString(), // solo en live_locations
}
```

Al desactivar (`clearWatch(watchIdRef.current)`), no se escribe ninguna fila adicional ni se borran las existentes.

---

## Implementation plan

1. **Agregar botón y estado de GPS en `LiveTracking.tsx`**
   Se agrega el tipo `GpsStatus` (`OFF | ACTIVE | ERROR`), el botón toggle "Activar ubicación" / "Desactivar ubicación" en el panel izquierdo, y el texto de error genérico cuando `GpsStatus === "ERROR"`. Todavía no llama a la Geolocation API real — el botón solo cambia el estado visual.
   El sistema queda funcional: el dashboard sigue simulando posición con el random walk actual, con un botón nuevo sin efecto real todavía.

2. **Reemplazar el `useEffect` del random walk por `watchPosition`**
   Se quita el `setInterval` que usaba `randomDelta`/`bearing`. El botón ahora arranca/detiene `navigator.geolocation.watchPosition` (guardado en `watchIdRef`) / `clearWatch`. Cada posición recibida pasa por `shouldWrite` (throttle de 3s + umbral de 5m) antes de hacer upsert en `live_locations` e insert en `location_history`. Errores del callback (`PositionError`: denegado, no disponible, timeout) setean `GpsStatus.ERROR`.
   El sistema queda funcional: el usuario debe apretar "Activar ubicación" para empezar a compartir la propia; sin eso, sigue viendo en el mapa a los demás miembros del grupo vía Realtime, sin cambios.

3. **Eliminar código muerto de `lib/geo.ts` y `LiveTracking.tsx`**
   Se borran `randomDelta`, `bearing` y `deterministicOffset`/`MAP_CENTER + offset` (el origen simulado ya no aplica). Se conserva `distanceMeters` y el tipo `Point`, reutilizados por `shouldWrite`.
   El sistema queda funcional: mismo comportamiento del paso 2, sin funciones sin uso.

4. **Verificar flujo completo en browser**
   `npm run dev` en `localhost` (contexto seguro válido para Geolocation API). Con DevTools → Sensors → Location (Chrome) se simula movimiento real en una sesión. Verificar: el botón activa/desactiva correctamente; denegar el permiso muestra el mensaje de error y ese usuario queda `SIN SEÑAL` para el resto; solo se escribe en Supabase cuando pasaron ≥3s **y** el movimiento supera 5m; una segunda sesión que no activa su propio GPS igual ve moverse el marcador y crecer la ruta del primero en tiempo real; recargar la página vuelve a pedir activación (no persiste).

---

## Acceptance criteria

- [ ] `lib/geo.ts` ya no exporta `randomDelta` ni `bearing` — solo `distanceMeters` y el tipo `Point`
- [ ] `LiveTracking.tsx` no tiene ningún `setInterval` con random walk ni `deterministicOffset`
- [ ] Existe un botón "Activar ubicación" visible en el panel izquierdo, visible solo para el usuario logueado
- [ ] Al hacer click en "Activar ubicación", el navegador dispara el prompt nativo de permiso de geolocalización
- [ ] Con permiso concedido, el botón cambia a "Desactivar ubicación"
- [ ] Con GPS activo, se escribe una fila en `live_locations`/`location_history` solo si pasaron ≥3s **y** la nueva posición está a más de 5m de la última escrita
- [ ] Si el movimiento es menor a 5m o no pasaron 3s, no se escribe nada en Supabase
- [ ] `heading`/`speed` guardados provienen de `position.coords.heading`/`position.coords.speed`, `null` si el navegador no los provee
- [ ] Al hacer click en "Desactivar ubicación" se detiene `watchPosition` (`clearWatch`) y no se escribe ninguna fila más
- [ ] Si el usuario deniega el permiso, o la Geolocation API devuelve error, se muestra un mensaje de error genérico junto al botón
- [ ] Un usuario con el permiso denegado o el GPS desactivado aparece como `SIN SEÑAL` para el resto del grupo
- [ ] Un usuario que no activó su propio GPS sigue viendo en el mapa los marcadores y rutas de los demás miembros del grupo, actualizándose vía Realtime
- [ ] Al recargar la página o volver a entrar a `/dashboard`, el botón vuelve a mostrar "Activar ubicación" (el estado no persiste)
- [ ] Tras denegar el permiso, no hay botón "Reintentar" — solo recargar la página vuelve a disparar el prompt del navegador
- [ ] El tema Fallout/Pip-Boy se mantiene sin regresiones visuales en `/dashboard`

---

## Decisions

- **Botón explícito "Activar ubicación" vs. arranque automático:** se eligió botón explícito. Razón: a diferencia del random walk (que no necesitaba permiso), la Geolocation API real dispara un prompt nativo del navegador — pedirlo sin acción del usuario sería una mala práctica de UX y probablemente el navegador lo bloquee o el usuario lo rechace por sorpresa.
- **Usuarios sin GPS propio activo igual ven a los demás:** la lectura (Realtime + `location_history`) no depende de que el usuario esté transmitiendo su propia posición — son mecanismos independientes ya separados desde `05`. Permite "solo mirar" sin compartir.
- **Throttle de 3s + umbral de 5m para decidir cuándo escribir, en vez de escribir cada evento de `watchPosition`:** `watchPosition` puede emitir a ritmo variable y con jitter incluso estando quieto. Combinar tiempo mínimo + distancia mínima evita flood de `location_history` con ruido de GPS sin descartar movimiento real.
- **`heading`/`speed` tal cual los da el navegador, sin cálculo manual de reemplazo:** con GPS real no tiene sentido inferir heading/speed a partir de dos puntos cuando el propio dispositivo ya lo mide (o directamente no lo sabe, en cuyo caso `null` es más honesto que un valor calculado con ruido).
- **Botón toggle (activar/desactivar) en vez de una sola vía:** el usuario puede querer dejar de compartir su ubicación en medio de la sesión sin cerrar la pestaña. No agrega complejidad relevante sobre `clearWatch`, que ya hay que manejar en el unmount.
- **Sin persistencia de la activación entre sesiones:** decisión explícita del usuario — cada carga de `/dashboard` exige reactivar. Evita compartir ubicación "sin darse cuenta" en una sesión futura.
- **Mensaje de error único y genérico para cualquier falla de geolocalización (denegado, no disponible, timeout):** simplifica la UI; distinguir cada `PositionError.code` con mensajes específicos no aporta valor de producto en esta etapa y queda para una spec futura si hace falta.
- **Sin botón "Reintentar" tras error — recargar la página:** decisión explícita del usuario. Recargar ya dispara de nuevo el flujo completo (nuevo prompt de permiso), sin necesidad de manejar el ciclo de vida de un reintento en el mismo montaje del componente.
- **Se elimina `randomDelta`/`bearing`/`deterministicOffset` en vez de dejarlos como código muerto:** ya no tienen ningún caller tras el reemplazo; mantenerlos "por si acaso" no tiene justificación (no hay fallback a simulación en esta spec).
- **Verificación en `localhost` en vez de exigir HTTPS de producción:** `localhost` es un contexto seguro válido para la Geolocation API; el despliegue productivo con HTTPS real es una preocupación de infraestructura fuera del alcance de esta spec.

---

## Risks

| Risk                                                                                                                                                                         | Mitigation                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La Geolocation API en desktop suele tener baja precisión (triangulación por IP/wifi, no GPS real), lo que puede generar posiciones erráticas o saltos grandes entre lecturas | Aceptable para pruebas; el umbral de 5m ya filtra jitter chico, pero saltos grandes de precisión no se filtran en esta spec — se evalúa si hace falta en spec futura |
| `watchPosition` puede quedar activo indefinidamente si el componente se desmonta sin llamar `clearWatch` (ej. error en el cleanup)                                           | Se verifica explícitamente en el paso 4 del plan que el `useEffect`/handler de desactivación llame `clearWatch` en todos los caminos (unmount, botón, error)         |
| En navegadores o dispositivos sin soporte de `navigator.geolocation` (poco común, pero posible en contextos embebidos)                                                       | Se trata igual que un error de geolocalización: mensaje genérico + `SIN SEÑAL`, sin crash                                                                            |
| Probar "movimiento real" en desarrollo requiere DevTools (Sensors → Location) o moverse físicamente con un dispositivo — no se puede simular con un botón como antes         | Aceptado como parte del flujo de verificación manual (paso 4); no se agrega un modo "simular movimiento" de vuelta                                                   |
| El umbral fijo de 5m puede ser demasiado chico en zonas de baja precisión GPS (falsos "movimientos") o demasiado grande para tracking peatonal preciso                       | Valor elegido como punto de partida razonable; ajustable sin cambiar la arquitectura si en el uso real resulta muy sensible o muy laxo                               |
| Sin HTTPS en producción, la Geolocation API no funciona en absoluto (a diferencia del random walk, que no lo necesitaba)                                                     | Documentado como fuera de scope; debe resolverse antes de desplegar esta feature fuera de `localhost`                                                                |

---

## What is **not** in this spec

- Rotar el marcador según `heading` real o mostrar `speed` en la UI.
- Toggle de privacidad `sharing` en la UI o RLS basada en ese campo.
- Persistencia de la activación entre sesiones.
- HTTPS / despliegue de producción.
- Mensajes de error específicos por tipo de falla de geolocalización.
- Cambios al umbral/vocabulario de `ACTIVO`/`INACTIVO`.
- Multi-grupo, responsive mobile.

Cada uno de estos, si se implementa, va en su propia spec.
