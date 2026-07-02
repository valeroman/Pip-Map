---
id: 04-grupos-familiares
title: Grupos familiares — crear, unirse y ver miembros
state: Implementado
date: 2026-07-02
objective: Permitir que un usuario autenticado sin grupo cree uno nuevo o se una a uno existente con código de invitación (RPCs create_group/join_group), y mostrar en el dashboard la lista real de miembros del grupo.
dependencies: 03-auth-supabase
---

## Scope

**Dentro:**

- `middleware.ts` — se extiende: si hay sesión pero el usuario no pertenece a ningún grupo (`group_members` vacío para ese `user_id`), y la ruta es `/dashboard`, redirige a `/grupo`. Si el usuario ya tiene grupo y la ruta es `/grupo`, redirige a `/dashboard`.
- `app/grupo/page.tsx` — pantalla única con toggle "Crear grupo" / "Unirme con código":
  - **Crear:** input `name`, llama `supabase.rpc('create_group', { p_name })`. Tras éxito muestra el `join_code` devuelto en pantalla grande (copiable) + botón "Ir a mi grupo" que navega a `/dashboard`.
  - **Unirse:** input de código (se fuerza a mayúsculas mientras se tipea), llama `supabase.rpc('join_group', { p_code })`. Éxito → redirige a `/dashboard`. Error (código inválido/expirado) → mensaje inline, sin redirigir.
- Panel izquierdo de `app/dashboard/page.tsx` — reemplaza el mock `MEMBERS` por datos reales: se consulta el grupo del usuario actual (primer/único `group_members`) y se listan sus miembros vía `profiles` (nombre real). Columnas ESTADO y ÚLTIMA SEÑAL quedan con placeholder fijo ("SIN DATOS") hasta la spec `05-ubicacion-en-vivo`.
- Badge "OWNER" en la fila del miembro cuyo `user_id` coincide con `groups.owner_id`.

**Fuera de scope (para specs futuras):**

- Ubicación en vivo, `live_locations`, Realtime, historial de trayectoria → `05-ubicacion-en-vivo`.
- Regenerar el `join_code` desde la UI.
- Abandonar el grupo / expulsar miembros / eliminar el grupo.
- Editar el nombre del grupo después de creado.
- Pertenecer a más de un grupo / cambiar de grupo (switch).
- Responsive mobile.

---

## Data model

Esta spec no crea tablas nuevas — reutiliza el esquema ya provisionado en Supabase (`groups`, `group_members`, funciones `create_group`/`join_group`, ver SQL de referencia). Solo se consume desde el código.

**Esquema reutilizado (referencia):**

```sql
groups (id uuid, name text, owner_id uuid, join_code text, code_expires_at timestamptz, created_at timestamptz)
group_members (group_id uuid, user_id uuid, joined_at timestamptz)
```

**RPCs consumidas:**

```ts
supabase.rpc("create_group", { p_name: string });
// -> devuelve la fila `groups` creada (incluye join_code)

supabase.rpc("join_group", { p_code: string });
// -> devuelve la fila `groups` a la que se unió
// -> lanza error 'Código inválido o expirado' si no matchea o venció
```

**Forms (estado local, no persistido):**

```ts
// app/grupo/page.tsx
{ mode: 'crear' | 'unirse' }
{ groupName: string }        // modo crear
{ code: string }             // modo unirse, forzado a mayúsculas

// tras crear exitosamente
{ createdGroup: { id: string, name: string, join_code: string } }
```

**Query nueva para el dashboard (reemplaza el mock `MEMBERS`):**

```ts
// 1. Grupo del usuario actual
supabase
  .from("group_members")
  .select("group_id")
  .eq("user_id", user.id)
  .limit(1);

// 2. Grupo (para owner_id, usado en el badge OWNER)
supabase.from("groups").select("id, owner_id, name").eq("id", groupId).single();

// 3. Miembros del grupo (join implícito vía policy profiles_select)
supabase
  .from("group_members")
  .select("user_id, joined_at, profiles(display_name)")
  .eq("group_id", groupId);
```

---

## Implementation plan

1. **Leer docs de Next 16 sobre middleware y redirects**
   Revisar `node_modules/next/dist/docs/` — confirmar que la extensión de `middleware.ts` con una query async a Supabase sigue el patrón soportado en Next 16 antes de tocarlo.
   El sistema queda funcional: sin cambios de código todavía.

2. **Instalar componente shadcn `Tabs` (si no está)**
   `npx shadcn@latest add tabs`
   Se usa para el toggle "Crear grupo" / "Unirme con código" en `/grupo`.

3. **Crear `app/grupo/page.tsx` — estructura, tema Fallout y modo "Crear"**
   Client Component con el mismo tratamiento visual Pip-Boy/CRT que `/login` y `/registro` (scanlines, vignette, paleta verde-fósforo, tipografía monoespaciada de `globals.fallout.css`) — no es una pantalla "neutra".
   `Tabs` (Crear / Unirme). Tab "Crear": input `name`, submit llama `supabase.rpc('create_group', { p_name: name })`.
   Tras éxito: pantalla con el `join_code` devuelto en texto grande + botón "Ir a mi grupo" → `router.push('/dashboard')`.
   Error (ej. nombre vacío): validación simple antes de llamar al RPC.

4. **Modo "Unirse" en `app/grupo/page.tsx`**
   Tab "Unirme": input de código que fuerza mayúsculas en cada `onChange` (`.toUpperCase()`). Submit llama `supabase.rpc('join_group', { p_code: code })`.
   Éxito → `router.push('/dashboard')`. Error → mensaje inline "Código inválido o expirado" (texto del error del RPC), sin redirigir.

5. **Extender `middleware.ts` con el gate de grupo**
   Tras refrescar la sesión: si hay usuario autenticado, consultar `group_members` por `user_id` (`select group_id limit 1`).
   - Ruta `/dashboard` + sin grupo → redirige a `/grupo`.
   - Ruta `/grupo` + con grupo → redirige a `/dashboard`.
     Verificación manual: usuario recién confirmado (sin grupo) entra a `/dashboard` → cae en `/grupo`. Usuario con grupo entra a `/grupo` → cae en `/dashboard`.

6. **Reemplazar mock `MEMBERS` en `app/dashboard/page.tsx` por datos reales**
   Obtener `group_id` del usuario actual, luego `groups` (para `owner_id`/`name`) y `group_members` con `profiles(display_name)`.
   Tabla: columna UNIDAD = `display_name`, badge "OWNER" si `user_id === owner_id`, ESTADO y ÚLTIMA SEÑAL = placeholder fijo "SIN DATOS".
   El mapa central y el panel de alertas siguen con datos mock (fuera de scope, van en `05`). El dashboard ya tiene el tema Fallout aplicado — sin cambios ahí.

7. **Verificar flujo completo en browser**
   `npm run dev` → login con usuario sin grupo → cae en `/grupo` (con tema Fallout) → crear grupo → ver código en pantalla → ir a dashboard → panel izquierdo muestra solo al usuario actual con badge OWNER.
   Segundo usuario (otra sesión/incógnito) → login → `/grupo` → pestaña unirse → pega el código → cae en `/dashboard` → panel izquierdo ahora muestra ambos miembros.
   Probar código inválido y expirado (poniendo `code_expires_at` en el pasado desde Supabase) → mensaje de error visible, sin redirigir.

---

## Acceptance criteria

- [x] Componente shadcn `Tabs` instalado en `components/ui/`
- [x] Usuario autenticado sin grupo que accede a `/dashboard` es redirigido a `/grupo`
- [x] Usuario autenticado con grupo que accede a `/grupo` es redirigido a `/dashboard`
- [x] `/grupo` tiene tema Fallout/Pip-Boy (scanlines, vignette, paleta verde-fósforo) igual que `/login` y `/registro`
- [x] Tab "Crear grupo": completar nombre y enviar crea una fila en `groups` (verificable en Supabase) con el usuario como `owner_id`
- [x] Tras crear el grupo, se muestra el `join_code` en pantalla antes de ir al dashboard
- [x] Crear un grupo también crea automáticamente la fila del creador en `group_members`
- [x] Tab "Unirse": el input fuerza mayúsculas mientras se tipea
- [x] Unirse con un código válido crea la fila en `group_members` y redirige a `/dashboard`
- [x] Unirse con un código inválido o expirado muestra el error inline "Código inválido o expirado", sin redirigir
- [x] Panel izquierdo de `/dashboard` muestra los miembros reales del grupo (nombre desde `profiles.display_name`), no el mock
- [x] El miembro cuyo `user_id` coincide con `owner_id` del grupo tiene badge "OWNER" en la tabla
- [x] Columnas ESTADO y ÚLTIMA SEÑAL muestran placeholder fijo "SIN DATOS" (no datos mock previos, no error)
- [x] Con dos usuarios distintos (uno crea, otro se une con el código), el dashboard de ambos muestra a los dos miembros

---

## Decisions

- **Gate de grupo en `middleware.ts` vs chequeo en cada página:** se eligió middleware. Razón: mismo patrón que la protección de `/dashboard` en `03-auth-supabase`, un solo punto de verdad para las redirecciones de sesión/grupo.
- **"Un solo grupo" forzado a nivel app, no en SQL:** el schema (`group_members`) no tiene restricción unique por `user_id` — permite múltiples grupos. Se decide no tocar el SQL (ya provisionado, fuera de esta spec) y simplemente tratar el primer `group_id` encontrado como "el grupo" del usuario en toda la UI.
- **Pantalla única `/grupo` con tabs vs rutas separadas `/grupo/crear` y `/grupo/unirse`:** se eligió pantalla única. Razón: a diferencia de login/registro, no hay flujo de email de por medio que justifique rutas separadas; es una sola decisión binaria.
- **Mostrar el `join_code` tras crear el grupo:** se eligió mostrarlo en la misma pantalla de éxito. Razón: es el único momento en que el owner lo tiene a mano para compartirlo; no hay otra pantalla en esta spec que lo muestre después.
- **Código de invitación en mayúsculas forzadas en el input:** se eligió forzar visualmente. Razón: el RPC ya normaliza con `upper()`, pero forzarlo en el input evita confusión sobre si importan las mayúsculas.
- **Regenerar `join_code` desde la UI:** descartado. Razón: no es necesidad inmediata; si el código expira, se regenera manualmente desde Supabase por ahora.
- **Abandonar grupo / expulsar miembros / eliminar grupo:** descartado. Razón: no hay RPCs ni políticas RLS provistas para esto todavía; se define en spec futura si hace falta.
- **Badge "OWNER" en la lista de miembros:** se incluye porque el dato (`owner_id`) ya está disponible sin costo adicional, y da contexto útil sin ser una feature de administración completa.
- **ESTADO/ÚLTIMA SEÑAL con placeholder fijo en vez de ocultar las columnas:** se eligió placeholder. Razón: mantiene la estructura de tabla estable para cuando `05-ubicacion-en-vivo` complete esos datos, sin rehacer el layout.

---

## Risks

| Risk                                                                                                                                                                                                                               | Mitigation                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El gate de grupo agrega una query a `group_members` en cada request que pasa por `middleware.ts`                                                                                                                                   | Aceptable para esta escala (proyecto familiar, pocos usuarios); si se vuelve un problema de latencia se revisita en spec futura                                                                                                                                           |
| El mensaje de error de `join_group` (`raise exception 'Código inválido o expirado'`) puede llegar envuelto en un formato distinto vía `supabase-js` (ej. con prefijo)                                                              | Verificar en el paso 4 del plan el `error.message` real devuelto y limpiarlo si hace falta antes de mostrarlo al usuario                                                                                                                                                  |
| El componente `Tabs` de shadcn no trae el estilo Fallout por defecto                                                                                                                                                               | Aplicar clases/overrides de `globals.fallout.css` al integrarlo en el paso 3, igual que se hizo con `Alert` en `02-dashboard-control-center`                                                                                                                              |
| Si dos usuarios se unen al mismo grupo casi simultáneamente, `on conflict do nothing` en `join_group` evita duplicados, pero no hay manejo especial en la UI para ese caso                                                         | No requiere mitigación adicional — el `on conflict do nothing` ya lo cubre a nivel de datos                                                                                                                                                                               |
| El embed `profiles(display_name)` sobre `group_members` fallaba con `PGRST200`: `group_members.user_id` solo tenía FK hacia `auth.users`, no hacia `profiles`, y PostgREST necesita una FK directa para resolver el join implícito | Se agregó en Supabase una segunda FK sobre la misma columna: `ALTER TABLE group_members ADD CONSTRAINT group_members_profile_fkey FOREIGN KEY (user_id) REFERENCES profiles(id);` (coexiste con la FK a `auth.users`, ambas válidas porque `profiles.id = auth.users.id`) |
