---
id: 03-auth-supabase
title: Autenticación con Supabase
state: Implementado
date: 2026-07-01
objective: Permitir que un usuario se registre e inicie sesión con email/password vía Supabase Auth, con sesión persistida en cookies y la ruta `/dashboard` protegida por middleware.
dependencies: 02-dashboard-control-center
---

## Scope

**In:**

- Instalar `@supabase/supabase-js` y `@supabase/ssr`.
- `lib/supabase/client.ts` — cliente Supabase para browser.
- `lib/supabase/server.ts` — cliente Supabase para Server Components/Route Handlers (cookies).
- `middleware.ts` — refresca la sesión en cada request y protege `/dashboard`: sin sesión, redirige a `/login`.
- `app/registro/page.tsx` — form email + password + `display_name`. Llama `supabase.auth.signUp` con `emailRedirectTo` apuntando a `/auth/callback`. Tras éxito muestra pantalla "revisá tu correo", no loguea directo.
- `app/login/page.tsx` — form email + password. Llama `supabase.auth.signInWithPassword`. Errores visibles: credenciales incorrectas, email no confirmado.
- `app/auth/callback/route.ts` — intercambia el código del link de confirmación por una sesión (`exchangeCodeForSession`) y redirige a `/dashboard`.
- Botón/acción de logout (`supabase.auth.signOut()`) que redirige a `/login`.
- Documentar en `.env.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Post-login o post-confirmación exitosa: redirige siempre a `/dashboard`, sin chequear si el usuario tiene grupo.

**Out of scope (for future specs):**

- Crear/unirse a grupos con código → `04-grupos-familiares`.
- Ubicación en vivo, Realtime, mapa con datos reales → `05-ubicacion-en-vivo`.
- Rol admin que ve todos los grupos ("controla y ve todo") → diferido, sin spec asignada aún.
- OAuth / magic link — solo email+password.
- Recuperar contraseña (reset password).
- Reenviar email de confirmación si no llegó.
- Editar perfil / `display_name` después del registro.
- Responsive mobile.

---

## Data model

Esta spec no crea tablas nuevas — reutiliza el esquema ya provisionado en Supabase (`profiles`, trigger `handle_new_user`). Solo introduce estado de sesión manejado por el SDK (cookies), sin estructuras propias en el código.

Variables de entorno requeridas (`.env.local`):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Forms (estado local, no persistido):

```ts
// app/registro/page.tsx
{ email: string, password: string, displayName: string }

// app/login/page.tsx
{ email: string, password: string }
```

---

## Implementation plan

1. **Instalar dependencias y leer docs de Next 16**
   `npm install @supabase/supabase-js @supabase/ssr`
   Revisar `node_modules/next/dist/docs/` sobre Route Handlers, Middleware y manejo de cookies antes de escribir código — pueden diferir de Next 15.
   El sistema queda funcional: nuevas dependencias en `package.json`, nada roto.

2. **Configurar variables de entorno**
   Completar `.env.local` con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (valores reales del proyecto).
   Documentar ambas claves (vacías) en `.env.example`.

3. **Crear `lib/supabase/client.ts`**
   `createBrowserClient` de `@supabase/ssr` para uso en Client Components.

4. **Crear `lib/supabase/server.ts`**
   `createServerClient` de `@supabase/ssr` leyendo/escribiendo cookies vía las APIs de Next 16 (Server Components, Route Handlers, Middleware).

5. **Crear `middleware.ts`**
   Refresca la sesión en cada request. Si no hay sesión y la ruta es `/dashboard`, redirige a `/login`.
   Verificación manual: entrar a `/dashboard` sin sesión → redirige a `/login`.

6. **Crear `app/auth/callback/route.ts`**
   Recibe el `code` del link de confirmación de email, llama `exchangeCodeForSession`, redirige a `/dashboard`.

7. **Crear `app/registro/page.tsx`**
   Form con `Input` (shadcn) para email, password, `display_name`. Submit llama `supabase.auth.signUp` con `options.data.display_name` y `emailRedirectTo` → `/auth/callback`.
   Tras éxito: pantalla "Revisá tu correo para confirmar la cuenta" (sin redirigir a dashboard).
   Errores visibles: email ya registrado.

8. **Crear `app/login/page.tsx`**
   Form con `Input` email + password. Submit llama `supabase.auth.signInWithPassword`.
   Éxito → redirige a `/dashboard`. Error visible: credenciales incorrectas / email no confirmado.

9. **Agregar logout al dashboard**
   Botón en el header de `app/dashboard/page.tsx` que llama `supabase.auth.signOut()` y redirige a `/login`.

10. **Verificar flujo completo en browser**
    `npm run dev` → registro con email real → confirmar desde el correo → cae en `/dashboard` → logout → login con las mismas credenciales → `/dashboard` de nuevo → acceso directo a `/dashboard` sin sesión redirige a `/login`.

---

## Acceptance criteria

- [ ] `@supabase/supabase-js` y `@supabase/ssr` instalados en `package.json`
- [ ] `.env.local` tiene `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` con valores reales
- [ ] `.env.example` documenta ambas variables (vacías)
- [ ] Acceder a `/dashboard` sin sesión redirige a `/login`
- [ ] Registro en `/registro` con email, password y nombre crea el usuario en Supabase Auth
- [ ] Tras registro exitoso se muestra pantalla "revisá tu correo" (no ingresa directo)
- [ ] Al confirmar el email desde el link, `/auth/callback` crea la sesión y redirige a `/dashboard`
- [ ] Se crea automáticamente una fila en `profiles` con el `display_name` ingresado (verificable en Supabase Table Editor)
- [ ] Login en `/login` con credenciales correctas redirige a `/dashboard`
- [ ] Login con credenciales incorrectas muestra error visible, sin redirigir
- [ ] Login con email no confirmado muestra error visible
- [ ] Botón de logout en `/dashboard` cierra sesión y redirige a `/login`
- [ ] Tras logout, acceder a `/dashboard` directo vuelve a redirigir a `/login`

---

## Decisions

- **Email/password vs OAuth/magic link:** se eligió solo email/password. Razón: proveedor configurado en Supabase por ahora es email; OAuth queda para spec futura si hace falta.
- **Confirmación de email obligatoria:** se respeta la config del proyecto (activada). Razón: no se desactiva seguridad ya configurada en Supabase solo por conveniencia de UX.
- **Rutas separadas `/login` y `/registro` vs una sola con toggle:** se eligieron rutas separadas. Decisión explícita del usuario.
- **Sesión vía cookies + middleware vs client-side only:** se eligió cookies + middleware (`@supabase/ssr`). Razón: `/dashboard` necesita protegerse en servidor, no alcanza con chequeo client-side.
- **Pedir `display_name` en el registro vs autogenerar "Familiar":** se eligió pedirlo en el form. Razón: se usa directo en el trigger `handle_new_user` y evita que todos los miembros aparezcan igual en la lista de grupo más adelante.
- **Post-login siempre a `/dashboard` sin chequear grupo:** se eligió así. Razón: la lógica de "sin grupo → pantalla crear/unirse" es responsabilidad de `04-grupos-familiares`.
- **Rol admin que ve todos los grupos:** descartado de esta spec. Razón: no está en el esquema de RLS actual (`profiles_select` limita a compañeros de grupo); se decide en spec futura sin asignar aún.
- **Recuperar contraseña / reenviar confirmación:** descartado. Razón: no mencionado como necesidad inmediata; se agrega si surge la necesidad.

---

## Risks

| Risk                                                                                                    | Mitigation                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Next.js 16 cambió cookies/middleware API respecto a training data                                       | Leer `node_modules/next/dist/docs/` antes de escribir `middleware.ts` y `lib/supabase/server.ts` (paso 1 del plan)                                                       |
| Link de confirmación redirige a URL no autorizada                                                       | Verificar en Supabase → Authentication → URL Configuration que `http://localhost:3000/auth/callback` esté en "Redirect URLs"                                             |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` es el nombre nuevo de API key de Supabase (reemplaza `anon key`) | Confirmar que la versión instalada de `@supabase/supabase-js`/`@supabase/ssr` soporta el formato `sb_publishable_...`; si no, usar la anon key legacy del mismo proyecto |
| Cookies de sesión no se propagan entre Server Component y Route Handler                                 | Seguir el patrón oficial de `@supabase/ssr` para Next.js App Router al implementar `server.ts` y `middleware.ts`                                                         |

---

## What is **not** in this spec

- Crear o unirse a grupos con código (`04-grupos-familiares`).
- Ubicación en vivo, Realtime, mapa con datos reales (`05-ubicacion-en-vivo`).
- Rol admin que ve todos los grupos.
- OAuth / magic link.
- Recuperar contraseña / reenviar confirmación de email.
- Editar perfil después del registro.
- Responsive mobile.

Cada uno de estos, si se implementa, va en su propia spec.
