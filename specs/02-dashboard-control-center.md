---
id: 02-dashboard-control-center
title: Dashboard — Centro de Monitoreo
state: Implementado
date: 2026-06-30
objective: Crear la ruta `/dashboard` con un layout de tres columnas estilo Fallout/Pip-Boy — panel de miembros (izquierda), mapa Google Maps con estilo oscuro (centro), panel de alertas/eventos (derecha).
dependencies: 01-visual-base-fallout
---

## Scope

### Dentro

- Crear ruta `app/dashboard/page.tsx`
- Layout de 3 columnas: panel izquierdo (miembros) + mapa central + panel derecho (alertas)
- Header superior con nombre del grupo y estado general
- Instalar `@vis.gl/react-google-maps` para el mapa
- Aplicar custom MapStyle oscuro/verde-fósforo al mapa (filtros CSS + JSON style array)
- Marcadores personalizados en el mapa (estilo Pip-Boy: círculo verde + icono)
- Instalar componentes shadcn: `Table`, `ScrollArea`, `Alert`
- Panel izquierdo: tabla de miembros con columnas Nombre / Estado / Última señal
- Panel derecho: lista scrolleable de eventos/alertas con timestamp y severidad
- Todos los datos mock hardcoded en `app/dashboard/page.tsx`
- Efecto CRT (scanlines + vignette) heredado del layout global

### Fuera de scope

- Conexión a API real (datos, ubicaciones, eventos)
- Autenticación / control de acceso a la ruta
- Navegación desde `/` hacia `/dashboard`
- Click en marcador del mapa con popup/detalle
- Filtros o búsqueda en los paneles
- Responsive mobile
- Real-time updates (WebSocket, polling)

---

## Data model

No se introduce ningún modelo persistido. Todos los datos son constantes inline en `app/dashboard/page.tsx`.

```ts
// Miembros del grupo
const MEMBERS = [
  {
    id: 1,
    name: "VAULT DWELLER #001",
    status: "ACTIVO",
    lastSeen: "00:02:14",
    lat: 19.4326,
    lng: -99.1332,
  },
  {
    id: 2,
    name: "VAULT DWELLER #042",
    status: "INACTIVO",
    lastSeen: "01:14:00",
    lat: 19.428,
    lng: -99.141,
  },
  {
    id: 3,
    name: "VAULT DWELLER #013",
    status: "ALERTA",
    lastSeen: "00:00:31",
    lat: 19.435,
    lng: -99.129,
  },
  {
    id: 4,
    name: "RAIDER PETE",
    status: "PELIGRO",
    lastSeen: "00:00:05",
    lat: 19.44,
    lng: -99.125,
  },
  {
    id: 5,
    name: "VAULT DWELLER #007",
    status: "ACTIVO",
    lastSeen: "00:08:42",
    lat: 19.431,
    lng: -99.137,
  },
];

// Eventos / alertas
const EVENTS = [
  {
    id: 1,
    severity: "PELIGRO",
    message: "RAIDER PETE detectado en sector 7-G",
    time: "00:00:05",
  },
  {
    id: 2,
    severity: "ALERTA",
    message: "#013 señal débil — posible interferencia",
    time: "00:00:31",
  },
  {
    id: 3,
    severity: "INFO",
    message: "#001 regresó al perímetro",
    time: "00:02:14",
  },
  {
    id: 4,
    severity: "INACTIVO",
    message: "#042 sin señal — última posición guardada",
    time: "01:14:00",
  },
  {
    id: 5,
    severity: "INFO",
    message: "Grupo inicializado. 5 unidades rastreadas",
    time: "02:00:00",
  },
];

// Coordenadas del centro del mapa
const MAP_CENTER = { lat: 19.4334, lng: -99.1331 };
const MAP_ZOOM = 14;
```

Variable de entorno requerida: `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` en `.env.local`.

---

## Implementation plan

1. **Instalar dependencias nuevas**
   `npm install @vis.gl/react-google-maps`
   `npx shadcn@latest add table scroll-area alert`
   El sistema queda funcional: nuevos componentes en `components/ui/`.

2. **Leer docs de Next.js 16 antes de crear la ruta**
   Revisar `node_modules/next/dist/docs/` para confirmar estructura de `app/dashboard/`.

3. **Crear `app/dashboard/page.tsx`**
   - Constantes mock: `MEMBERS`, `EVENTS`, `MAP_CENTER`, `MAP_ZOOM`
   - Layout raíz: `<div className="scanlines crt-vignette min-h-screen flex flex-col">`
   - Header: barra superior con título "CENTRO DE MONITOREO" + badge estado general
   - Body: `<div className="flex flex-1 gap-4 p-4">` con 3 columnas

4. **Panel izquierdo — Miembros**
   - `Card` con título "UNIDADES RASTREADAS"
   - `ScrollArea` wrapeando la `Table`
   - Columnas: UNIDAD / ESTADO / ÚLTIMA SEÑAL
   - Badge de estado por fila (colores mapeados: ACTIVO→green, INACTIVO→muted, ALERTA→yellow, PELIGRO→red)

5. **Panel central — Google Map**
   - `APIProvider` con `apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}`
   - `Map` con `mapId="DEMO_MAP_ID"` + JSON styles para tema oscuro/verde-fósforo
   - Un `AdvancedMarker` por cada miembro en `MEMBERS`
   - Marcadores diferenciados por color según status

6. **Panel derecho — Alertas/Eventos**
   - `Card` con título "LOG DE EVENTOS"
   - `ScrollArea` con lista de `Alert` por cada evento en `EVENTS`
   - Severidad mapeada a variante de `Alert`: PELIGRO→destructive, ALERTA→warning, INFO→default

7. **Verificar en browser**
   `npm run dev` → abrir `/dashboard` → confirmar mapa carga, marcadores visibles,
   paneles con scroll, tema Fallout aplicado.

---

## Acceptance criteria

- [ ] `@vis.gl/react-google-maps` instalado en `package.json`
- [ ] Componentes shadcn instalados: `Table`, `ScrollArea`, `Alert` en `components/ui/`
- [ ] Ruta `/dashboard` carga sin errores en consola
- [ ] Efecto scanlines y vignette CRT visibles en el dashboard
- [ ] Header superior muestra "CENTRO DE MONITOREO" con badge de estado general
- [ ] Panel izquierdo muestra los 5 miembros mock en tabla con columnas UNIDAD / ESTADO / ÚLTIMA SEÑAL
- [ ] Cada fila de la tabla tiene badge de estado con color correcto (verde/gris/amarillo/rojo)
- [ ] El mapa de Google Maps carga y se centra en `MAP_CENTER` con zoom 14
- [ ] Los 5 marcadores del mapa son visibles diferenciados por color según status
- [ ] El mapa tiene estilo oscuro/verde-fósforo (no el estilo por defecto de Google)
- [ ] Panel derecho muestra los 5 eventos mock con severidad, mensaje y timestamp
- [ ] Panel derecho tiene scroll cuando el contenido supera la altura
- [ ] La variable `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` está documentada como requerida

---

## Decisions taken and discarded

- **`@vis.gl/react-google-maps` vs `@react-google-maps/api`:** Se eligió `@vis.gl/react-google-maps`.
  Razón: mantenido activamente por colaboradores del equipo de Google Maps, compatible con
  React 19 y Next.js 16; `@react-google-maps/api` tiene issues conocidos con React 19.

- **Ruta `/dashboard` vs reemplazar `/`:** Se eligió `/dashboard` como ruta nueva.
  Razón: el showcase de componentes en `/` sigue siendo útil como referencia visual;
  separar concerns facilita navegación futura.

- **MapStyle via JSON array vs `mapId` de Cloud Console:** Se elige JSON array inline por ahora.
  Razón: no requiere configurar un Map ID en Google Cloud Console; se puede migrar a
  `mapId` en una spec posterior cuando se quiera mayor control desde la consola.

- **Datos mock hardcoded vs fixture JSON:** Se eligió hardcoded en el componente.
  Razón: no hay lógica que consuma los datos aún; una abstracción sería prematura.

- **Layout 3 columnas fijo vs Tabs en mobile:** Mobile descartado en esta spec.
  Razón: el tema CRT es inherentemente desktop; se aborda cuando haya diseño mobile definido.

- **Click en marcador con popup:** Descartado en esta spec.
  Razón: requiere decisiones de UX y datos adicionales; se trata en spec posterior.

---

## Risks

- **`AdvancedMarker` requiere `mapId`:** En `@vis.gl/react-google-maps`, `AdvancedMarker`
  necesita un `mapId` configurado para renderizar. Si se usa `styles` JSON sin `mapId`,
  los marcadores avanzados no aparecen.
  Mitigación: usar `mapId="DEMO_MAP_ID"` (valor especial de Google para desarrollo) o
  caer back a `Marker` legacy si `AdvancedMarker` falla.

- **`APIProvider` debe estar en Client Component:** `@vis.gl/react-google-maps` usa
  contexto de React — `app/dashboard/page.tsx` necesita `"use client"` o extraer el
  mapa a un componente hijo con `"use client"`.
  Mitigación: crear `components/dashboard/MapPanel.tsx` con `"use client"` y mantener
  `page.tsx` como Server Component si se requiere.

- **`Alert` de shadcn sin variante `warning`:** shadcn Alert solo trae `default` y
  `destructive`. ALERTA e INFO necesitan mapeo manual con `className`.
  Mitigación: usar `className` inline para los colores de severidad adicionales.

- **`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` ausente:** Si la variable no está en `.env.local`
  el mapa cargará en modo degradado (sin tiles) y mostrará error en consola.
  Mitigación: documentar el requisito en el paso 1 del plan; el mapa fallará visiblemente
  y no silenciosamente.
