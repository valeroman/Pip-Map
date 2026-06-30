---
id: 01-visual-base-fallout
title: Base visual Fallout / Pip-Boy
state: Implementado
date: 2026-06-30
objective: Instalar shadcn/ui con el tema Fallout/Pip-Boy y crear la página `/` que sirva de showcase de los componentes base de la interfaz.
dependencies: ninguna
---

## Scope

### Dentro

- Instalar `tw-animate-css` si no está presente
- Ejecutar `npx shadcn@latest init` (estilo New York, sin sobrescribir globals.css)
- Reemplazar el globals.css generado por shadcn con `globals.fallout.css`
- Instalar los componentes shadcn necesarios: Button, Switch, Input, Badge, Card, Tabs, Dialog
- Crear `app/page.tsx` con un showcase de todos los componentes bajo el layout CRT (`.scanlines .crt-vignette`)
- Componentes del showcase:
  - Botones (variantes: default, secondary, destructive, outline, ghost)
  - Switch etiquetado "Transmitiendo / Inactivo" con estado local
  - Input "Código de grupo"
  - Badges: ACTIVO · INACTIVO · ALERTA · PELIGRO
  - Card con lista de miembros hardcoded
  - Tabs: ESTADO / MIEMBROS / AJUSTES (con contenido placeholder)
  - Dialog de confirmación genérico (trigger + contenido)

### Fuera de scope

- Lógica real detrás de ningún componente (sin API calls, sin contexto global)
- Autenticación, rutas adicionales, layout compartido
- Dark mode toggle (el tema es siempre Fallout/dark)
- Responsive mobile (diseño desktop-first por ahora)

---

## Data model

No se introduce ningún modelo persistido.

Datos mock inline en `app/page.tsx`:

```ts
// Miembros de la card
const MEMBERS = [
  { id: 1, name: "VAULT DWELLER #001", status: "ACTIVO" },
  { id: 2, name: "VAULT DWELLER #042", status: "INACTIVO" },
  { id: 3, name: "VAULT DWELLER #013", status: "ALERTA" },
  { id: 4, name: "RAIDER PETE", status: "PELIGRO" },
];

// Estado local del Switch
const [transmitting, setTransmitting] = useState(false);

// Estado local del Dialog
const [dialogOpen, setDialogOpen] = useState(false);
```

---

## Implementation plan

1. **Verificar/instalar `tw-animate-css`**
   Ejecutar `npm ls tw-animate-css`; si no está, `npm install tw-animate-css`.
   El sistema queda funcional: el import en globals.fallout.css deja de fallar.

2. **Leer docs de Next.js 16 antes de tocar rutas/config**
   Revisar `node_modules/next/dist/docs/` para confirmar si el App Router
   y la estructura de `app/` cambiaron respecto a v15.

3. **Ejecutar `npx shadcn@latest init`**
   - Style: New York
   - Base color: cualquiera (será sobreescrito)
   - Dejar que genere `components/ui/`, `lib/utils.ts`, `components.json`
   - **No** confirmar sobrescritura del globals.css si lo pregunta

4. **Reemplazar globals.css con globals.fallout.css**
   Copiar el contenido de `globals.fallout.css` al archivo globals que
   shadcn haya configurado (normalmente `app/globals.css`).

5. **Instalar componentes shadcn**
   `npx shadcn@latest add button switch input badge card tabs dialog`

6. **Crear `app/page.tsx`**
   - Wrapper raíz: `<div className="scanlines crt-vignette min-h-screen p-8">`
   - Sección Buttons: todas las variantes con `crt-glow` en el primario
   - Switch con label dinámico Transmitiendo / Inactivo
   - Input "Código de grupo" con placeholder `GRP-____`
   - Badges ACTIVO · INACTIVO · ALERTA · PELIGRO (colores mapeados a tokens)
   - Card con lista de MEMBERS mockeados, cada fila con su Badge de estado
   - Tabs ESTADO / MIEMBROS / AJUSTES con contenido placeholder en cada panel
   - Dialog: botón trigger + modal con título, descripción y botones Confirmar/Cancelar

7. **Verificar en browser**
   `npm run dev` → abrir `/` → confirmar efecto CRT visible, todos los
   componentes renderizan con tema verde fósforo.

---

## Acceptance criteria

- [ ] `tw-animate-css` está instalado y el import en globals.css no genera error
- [ ] `npx shadcn@latest init` completado; existen `components/ui/`, `lib/utils.ts`, `components.json`
- [ ] El globals.css activo contiene los tokens del tema Fallout (--primary: #21FF6C, etc.)
- [ ] Los 7 componentes shadcn están instalados: Button, Switch, Input, Badge, Card, Tabs, Dialog
- [ ] La página `/` carga sin errores en consola
- [ ] El efecto scanlines y la viñeta CRT son visibles en pantalla completa
- [ ] Se muestran las 5 variantes de Button; el botón primario tiene glow verde
- [ ] El Switch alterna entre label "TRANSMITIENDO" e "INACTIVO" al hacer click
- [ ] El Input muestra placeholder `GRP-____` con estilos del tema
- [ ] Los 4 badges ACTIVO · INACTIVO · ALERTA · PELIGRO son visibles con colores distintos
- [ ] La Card muestra los 4 miembros mock cada uno con su badge de estado
- [ ] Los Tabs ESTADO / MIEMBROS / AJUSTES son navegables y muestran contenido placeholder
- [ ] El Dialog se abre desde un botón trigger y tiene botones Confirmar / Cancelar funcionales

---

## Decisions taken and discarded

- **shadcn init vía CLI (opción a) vs copiar archivos manualmente:** Se eligió CLI oficial.
  Razón: más compatible con Next.js 16 y Tailwind v4; los paths de import se generan correctos automáticamente.

- **Ruta `/ui-kit` vs `/`:** Se eligió `/` como página principal.
  Razón: es el primer artefacto visual del proyecto; se puede mover a `/ui-kit` en una spec posterior.

- **Responsive mobile:** Descartado en esta spec.
  Razón: el tema CRT es inherentemente desktop; se aborda cuando haya diseño mobile definido.

- **Dark mode toggle:** Descartado. El tema Fallout es siempre dark; no hay variante light prevista.

- **Datos mock en fixture vs hardcoded:** Se eligió hardcoded en el componente.
  Razón: es showcase puro, no hay lógica que lo consuma; una abstracción sería prematura.

- **Switch con callback vs solo visual:** Solo visual con useState local.
  Razón: no hay dominio real conectado aún; se reconecta cuando exista un contexto global.

---

## Risks

- **Next.js 16 + shadcn/ui incompatibilidad:** shadcn puede no haber actualizado
  su init para Next.js 16. Mitigación: leer `node_modules/next/dist/docs/` antes
  del init y ajustar paths si el wizard genera estructura incorrecta.

- **shadcn + Tailwind v4 friction:** el init de shadcn asume Tailwind v3 por defecto
  en versiones antiguas del CLI. Mitigación: usar `npx shadcn@latest` (no una versión
  pinneada) y verificar que `components.json` apunte a CSS variables, no a clases
  de color hardcoded.

- **Badge sin variantes ALERTA/PELIGRO:** shadcn Badge solo trae `default`, `secondary`,
  `destructive`, `outline`. ALERTA y PELIGRO necesitan mapeo manual a los tokens
  `--warning` y `--destructive`. Mitigación: definir variantes inline con `className`
  en lugar de extender el componente.

- **`tw-animate-css` ausente:** si no está instalado el build fallará al procesar
  globals.css. Se verifica en el paso 1 del plan de implementación.
