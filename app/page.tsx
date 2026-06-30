"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

// ── Data ────────────────────────────────────────────────────────────────────
const MEMBERS = [
  { id: 1, call: "ALPHA-7", name: "Vault Dweller #001", hp: 98, status: "ACTIVO" as const },
  { id: 2, call: "BRAVO-2", name: "Vault Dweller #042", hp: 45, status: "INACTIVO" as const },
  { id: 3, call: "CHARLIE", name: "Vault Dweller #013", hp: 72, status: "ALERTA" as const },
  { id: 4, call: "DELTA-X", name: "Raider Pete",        hp: 11, status: "PELIGRO" as const },
]

type Status = "ACTIVO" | "INACTIVO" | "ALERTA" | "PELIGRO"

const STATUS_META: Record<Status, { cls: string; label: string }> = {
  ACTIVO:   { cls: "pip-badge-activo",   label: "ACTIVO"   },
  INACTIVO: { cls: "pip-badge-inactivo", label: "INACTIVO" },
  ALERTA:   { cls: "pip-badge-alerta",   label: "ALERTA"   },
  PELIGRO:  { cls: "pip-badge-peligro",  label: "PELIGRO"  },
}

const BOOT_LINES = [
  "ROBCO INDUSTRIES UNIFIED OPERATING SYSTEM",
  "COPYRIGHT 2075-2077 ROBCO INDUSTRIES",
  "LOADING PIP-OS v6.0.0...",
  "CHECKING MEMORY...OK",
  "INITIALIZING RADIO MODULE...OK",
  "ESTABLISHING VAULT-TEC UPLINK...OK",
  "> SYSTEM READY_",
]

const CONSOLE_LINES = [
  "[00:00:01] Sistema iniciado. Bienvenido, Vault Dweller.",
  "[00:00:03] Señal de radio detectada en 87.4 MHz.",
  "[00:00:07] Grupo ALPHA conectado. 4 miembros activos.",
  "[00:00:12] Frecuencia estabilizada. RSSI: -42 dBm.",
  "[00:00:18] Transmisión de voz habilitada.",
  "[00:00:24] Advertencia: Vault Dweller #042 fuera de rango.",
  "[00:00:31] Ping de ubicación enviado a CHARLIE.",
  "[00:00:39] Respuesta recibida. Lat: 38.41° Lon: -105.28°",
]

// ── Sub-components ───────────────────────────────────────────────────────────
function PipBadge({ status }: { status: Status }) {
  const m = STATUS_META[status]
  return (
    <span className={`pip-badge ${m.cls}`}>
      <span className="pip-badge-dot" />
      {m.label}
    </span>
  )
}

function SectionHeader({ n, label }: { n: string; label: string }) {
  return (
    <div className="pip-section-header">
      <span className="pip-section-label">{n} · {label}</span>
      <span className="pip-section-line" />
    </div>
  )
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Page() {
  const [transmitting, setTransmitting] = useState(false)
  const [selectedMember, setSelectedMember] = useState<number | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [consoleLines, setConsoleLines] = useState<string[]>(CONSOLE_LINES.slice(0, 3))
  const [bootIdx, setBootIdx] = useState(0)
  const consoleRef = useRef<HTMLDivElement>(null)

  // Live console
  useEffect(() => {
    let i = 3
    const t = setInterval(() => {
      if (i >= CONSOLE_LINES.length) { clearInterval(t); return }
      setConsoleLines(prev => [...prev, CONSOLE_LINES[i++]])
    }, 1800)
    return () => clearInterval(t)
  }, [])

  // Auto-scroll console
  useEffect(() => {
    if (consoleRef.current)
      consoleRef.current.scrollTop = consoleRef.current.scrollHeight
  }, [consoleLines])

  // Boot terminal
  useEffect(() => {
    if (bootIdx >= BOOT_LINES.length) return
    const t = setTimeout(() => setBootIdx(i => i + 1), 300)
    return () => clearTimeout(t)
  }, [bootIdx])

  return (
    <div className="min-h-screen">

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="pip-display crt-glow" style={{ fontSize: "1.6rem", letterSpacing: ".2em" }}>ROBCO INDUSTRIES</span>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem", letterSpacing: ".3em", color: "var(--muted-foreground)" }}>PIP-OS v6.0.0</span>
        </div>
        <div className="flex items-center gap-6" style={{ fontFamily: "var(--font-mono)", fontSize: "0.65rem", letterSpacing: ".16em", color: "var(--muted-foreground)" }}>
          <span className="flex items-center gap-2">
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--primary)", display: "inline-block", boxShadow: "0 0 8px var(--primary)", animation: "pulse 2s ease-in-out infinite" }} />
            SEÑAL 87.4 MHz
          </span>
          {/* Battery — segmented rectangular */}
          <span className="flex items-center gap-1">
            ALIM.
            <span className="inline-flex items-center" style={{ marginLeft: 6, height: 16, border: "1px solid var(--primary)", padding: "2px", gap: "2px" }}>
              {[1,2,3].map(i => <span key={i} style={{ width: 7, height: "100%", background: "var(--primary)", display: "inline-block" }} />)}
              <span style={{ width: 7, height: "100%", background: "transparent", border: "1px solid rgba(33,255,108,0.2)", display: "inline-block" }} />
            </span>
            <span style={{ width: 3, height: 8, background: "var(--primary)", display: "inline-block", marginLeft: 1 }} />
            75%
          </span>
        </div>
      </header>

      {/* ── HERO TITLE ─────────────────────────────────────────────────────── */}
      <div style={{ padding: "32px 40px 0", borderBottom: "1px solid rgba(31,138,76,0.4)" }}>
        <div style={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem", letterSpacing: ".4em", color: "var(--muted-foreground)", marginBottom: 4 }}>
          ROBCO INDUSTRIES (TM) // TERMITE-LINK PROTOCOL v2.77
        </div>
        <div className="pip-display crt-glow" style={{ fontSize: "clamp(2.2rem, 5vw, 3.8rem)", lineHeight: ".95", letterSpacing: ".08em" }}>
          GUÍA DE COMPONENTES · GRUPO DE RASTREO
        </div>
        <div style={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem", letterSpacing: ".22em", color: "var(--muted-foreground)", margin: "8px 0 20px" }}>
          VAULT-TEC // COMPONENTES DE INTERFAZ // ID-CDX-04
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-10 space-y-14">

        {/* ── 01 FUNDAMENTOS ────────────────────────────────────────────────── */}
        <section>
          <SectionHeader n="01" label="FUNDAMENTOS" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Color swatches */}
            <div>
              <p className="pip-section-label mb-3">Paleta de color</p>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { name: "PRIMARY",     bg: "#21FF6C" },
                  { name: "SECONDARY",   bg: "#1F8A4C" },
                  { name: "ACCENT",      bg: "#FFC72C" },
                  { name: "DESTRUCTIVE", bg: "#E23B3B" },
                  { name: "WARNING",     bg: "#FFB642" },
                  { name: "VAULT BLUE",  bg: "#16385E" },
                  { name: "CARD",        bg: "#0E160E" },
                  { name: "BACKGROUND",  bg: "#0A0F0A" },
                ].map(c => (
                  <div key={c.name} className="space-y-1">
                    <div className="h-8 w-full border border-border" style={{ background: c.bg }} />
                    <p className="text-[9px] text-muted-foreground leading-tight">{c.name}</p>
                  </div>
                ))}
              </div>
            </div>
            {/* Typography */}
            <div>
              <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem", letterSpacing: ".22em", color: "var(--muted-foreground)", marginBottom: 12 }}>ESCALA TIPOGRÁFICA</p>
              <div className="space-y-1">
                <p className="pip-display crt-glow" style={{ fontSize: "3rem", lineHeight: 1 }}>DISPLAY XL</p>
                <p className="pip-display" style={{ fontSize: "2rem", lineHeight: 1 }}>HEADING LG</p>
                <p className="pip-display" style={{ fontSize: "1.4rem", color: "var(--muted-foreground)", lineHeight: 1 }}>HEADING MD</p>
                <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.75rem", borderTop: "1px dashed rgba(31,138,76,.4)", paddingTop: 8, marginTop: 4 }}>SHARE TECH MONO — CUERPO</p>
                <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.65rem", color: "var(--muted-foreground)" }}>SMALL — Info secundaria</p>
                <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.55rem", letterSpacing: ".22em", color: "var(--muted-foreground)" }}>MICRO LABEL — ESTADO</p>
              </div>
            </div>
          </div>
        </section>

        {/* ── 02 BOTONES ────────────────────────────────────────────────────── */}
        <section>
          <SectionHeader n="02" label="BOTONES" />
          <div className="space-y-3">
            {/* Row 1 */}
            <div className="flex flex-wrap gap-3 items-center">
              <Button variant="default">PRIMARIO</Button>
              <Button variant="secondary">SECUNDARIO</Button>
              <Button variant="ghost">FANTASMA</Button>
              <Button variant="destructive">PELIGRO</Button>
              <Button variant="outline">CONTORNO</Button>
            </div>
            {/* Row 2 – sizes */}
            <div className="flex flex-wrap gap-3 items-center">
              <Button size="sm">SM</Button>
              <Button size="default">DEFAULT</Button>
              <Button size="lg">LG</Button>
              <Button disabled>DESACTIVADO</Button>
            </div>
          </div>
        </section>

        {/* ── 03 TOGGLE + CAMPOS ────────────────────────────────────────────── */}
        <section>
          <SectionHeader n="03" label="TOGGLE + CAMPOS" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Custom Pip-Boy toggle */}
            <div className="space-y-4">
              <p className="pip-section-label">Control de transmisión</p>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setTransmitting(v => !v)}
                  className={`pip-toggle ${transmitting ? "active" : ""}`}
                  aria-checked={transmitting}
                  role="switch"
                >
                  <span className="pip-toggle-thumb" />
                </button>
                <span className={`text-sm ${transmitting ? "crt-glow text-primary" : "text-muted-foreground"}`}>
                  {transmitting ? "TRANSMITIENDO" : "INACTIVO"}
                </span>
              </div>
            </div>

            {/* Inputs */}
            <div className="space-y-3">
              <p className="pip-section-label">Campos de entrada</p>
              <input className="pip-input" placeholder="CÓDIGO DE GRUPO: GRP-____" />
              <input className="pip-input" placeholder="FRECUENCIA: 87._ MHz" />
              <Input placeholder="Input shadcn/ui" className="clip-chamfer" />
            </div>
          </div>
        </section>

        {/* ── 04 PANELES HUD ────────────────────────────────────────────────── */}
        <section>
          <SectionHeader n="04" label="PANELES HUD" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="pip-panel pip-panel-glow">
              <p className="pip-panel-header">▶ PANEL ESTÁNDAR</p>
              <p className="text-sm">Sistema operativo nominal. Señal estable. Frecuencia: 87.4 MHz. Sin alertas activas.</p>
              <div className="mt-3 flex gap-2">
                <PipBadge status="ACTIVO" />
                <PipBadge status="INACTIVO" />
              </div>
            </div>
            <div className="pip-panel" style={{ border: "1px solid var(--destructive)", boxShadow: "0 0 16px rgba(226,59,59,0.3)" }}>
              <p className="pip-panel-header" style={{ color: "var(--destructive)" }}>▶ PANEL ALERTA ROJA</p>
              <p className="text-sm" style={{ color: "var(--destructive)" }}>ADVERTENCIA: Radiación detectada. Nivel: 4 RAD/h. Evacuar sector B.</p>
              <div className="mt-3 flex gap-2">
                <PipBadge status="ALERTA" />
                <PipBadge status="PELIGRO" />
              </div>
            </div>
          </div>
        </section>

        {/* ── 05 LISTA DE MIEMBROS ──────────────────────────────────────────── */}
        <section>
          <SectionHeader n="05" label="LISTA DE MIEMBROS" />
          <div className="pip-panel pip-panel-glow">
            <p className="pip-panel-header">▶ GRUPO ACTIVO — 4 MIEMBROS</p>
            <div className="space-y-1">
              {MEMBERS.map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMember(m.id === selectedMember ? null : m.id)}
                  className="w-full text-left flex items-center justify-between gap-4 px-2 py-2 border-b border-border/30 last:border-0 transition-colors"
                  style={{
                    background: selectedMember === m.id ? "rgba(33,255,108,0.05)" : "transparent",
                    borderLeft: selectedMember === m.id ? "2px solid var(--primary)" : "2px solid transparent",
                  }}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-16">{m.call}</span>
                    <span className="text-sm">{m.name}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    {/* HP bar */}
                    <div className="hidden sm:flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">HP</span>
                      <div className="w-20 h-2 bg-muted rounded-none overflow-hidden">
                        <div className="h-full" style={{
                          width: `${m.hp}%`,
                          background: m.hp > 60 ? "var(--primary)" : m.hp > 30 ? "var(--warning)" : "var(--destructive)",
                          boxShadow: "0 0 6px rgba(33,255,108,0.5)",
                          transition: "width 0.3s",
                        }} />
                      </div>
                      <span className="text-xs text-muted-foreground">{m.hp}%</span>
                    </div>
                    <PipBadge status={m.status} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ── 06 NAVEGACIÓN (TABS) ─────────────────────────────────────────── */}
        <section>
          <SectionHeader n="06" label="NAVEGACIÓN" />
          <Tabs defaultValue="estado">
            <TabsList className="clip-chamfer w-full justify-start">
              <TabsTrigger value="estado">ESTADO</TabsTrigger>
              <TabsTrigger value="miembros">MIEMBROS</TabsTrigger>
              <TabsTrigger value="ajustes">AJUSTES</TabsTrigger>
              <TabsTrigger value="mapa">MAPA</TabsTrigger>
            </TabsList>
            <TabsContent value="estado" className="mt-4 pip-panel">
              <p className="pip-panel-header">▶ ESTADO DEL SISTEMA</p>
              <p className="text-sm">Sistema operativo. Señal estable. Frecuencia: 87.4 MHz. Sin alertas activas.</p>
            </TabsContent>
            <TabsContent value="miembros" className="mt-4 pip-panel">
              <p className="pip-panel-header">▶ MIEMBROS</p>
              <p className="text-sm">4 miembros registrados. 1 fuera de cobertura (BRAVO-2).</p>
            </TabsContent>
            <TabsContent value="ajustes" className="mt-4 pip-panel">
              <p className="pip-panel-header">▶ CONFIGURACIÓN</p>
              <p className="text-sm">Canal de voz, cifrado AES-256, zona de cobertura 50km.</p>
            </TabsContent>
            <TabsContent value="mapa" className="mt-4 pip-panel">
              <p className="pip-panel-header">▶ MAPA TÁCTICO</p>
              <p className="text-sm">Grid ref: GR-4412. Últimas coordenadas sincronizadas hace 3 min.</p>
            </TabsContent>
          </Tabs>
        </section>

        {/* ── 07 INDICADORES ───────────────────────────────────────────────── */}
        <section>
          <SectionHeader n="07" label="INDICADORES" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

            {/* Status badges */}
            <div className="pip-panel space-y-3">
              <p className="pip-panel-header">▶ ESTADOS</p>
              <div className="flex flex-wrap gap-2">
                <PipBadge status="ACTIVO" />
                <PipBadge status="INACTIVO" />
                <PipBadge status="ALERTA" />
                <PipBadge status="PELIGRO" />
              </div>
            </div>

            {/* Battery indicator */}
            <div className="pip-panel space-y-3">
              <p className="pip-panel-header">▶ BATERÍA</p>
              <div className="space-y-2">
                {[
                  { label: "PRINCIPAL", pct: 75, cls: "" },
                  { label: "RADIO",     pct: 48, cls: "pip-progress-fill-warn" },
                  { label: "SISTEMAS",  pct: 12, cls: "pip-progress-fill-danger" },
                ].map(b => (
                  <div key={b.label} className="space-y-1">
                    <div className="flex justify-between" style={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem", letterSpacing: ".16em", color: "var(--muted-foreground)" }}>
                      <span>{b.label}</span><span>{b.pct}%</span>
                    </div>
                    <div className="pip-progress-bar">
                      <div className={`pip-progress-fill ${b.cls}`} style={{ width: `${b.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              {/* Segmented battery icon */}
              <div className="flex items-center gap-2 pt-1">
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem", letterSpacing: ".14em", color: "var(--muted-foreground)" }}>ALIM. PRIN.</span>
                <span className="inline-flex items-center" style={{ height: 20, border: "1.5px solid var(--primary)", padding: "2px", gap: "3px", boxShadow: "0 0 8px rgba(33,255,108,0.25)" }}>
                  {[1,2,3].map(i => <span key={i} style={{ width: 10, height: "100%", background: "var(--primary)", display: "inline-block", boxShadow: "0 0 4px rgba(33,255,108,0.5)" }} />)}
                  <span style={{ width: 10, height: "100%", background: "rgba(31,138,76,0.15)", display: "inline-block" }} />
                </span>
                <span style={{ width: 4, height: 10, background: "var(--primary)", display: "inline-block" }} />
              </div>
            </div>

            {/* Ring gauge */}
            <div className="pip-panel flex flex-col items-center justify-center gap-3">
              <p className="pip-panel-header self-start w-full">▶ SEÑAL</p>
              <div className="pip-ring-outer" style={{ background: "conic-gradient(var(--primary) 0% 72%, rgba(31,138,76,0.2) 72% 100%)" }}>
                <div className="pip-ring-inner">
                  <span className="pip-display" style={{ fontSize: "1.3rem" }}>72%</span>
                </div>
              </div>
              <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem", letterSpacing: ".16em", color: "var(--muted-foreground)" }}>RSSI -42 dBm</p>
            </div>
          </div>
        </section>

        {/* ── 08 MODAL / DIALOG ─────────────────────────────────────────────── */}
        <section>
          <SectionHeader n="08" label="MODAL DE CONFIRMACIÓN" />
          <div className="pip-panel space-y-4">
            <p className="pip-panel-header">▶ ACCIONES CRÍTICAS</p>
            <div className="flex flex-wrap gap-3">
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">ABRIR CONFIRMACIÓN</Button>
                </DialogTrigger>
                <DialogContent className="clip-chamfer border-primary bg-card">
                  <DialogHeader>
                    <DialogTitle className="crt-glow">⚠ CONFIRMAR ACCIÓN</DialogTitle>
                    <DialogDescription>
                      Esta operación afecta al grupo ALPHA activo. Todos los miembros serán notificados. ¿Deseas continuar?
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button variant="ghost" onClick={() => setDialogOpen(false)}>CANCELAR</Button>
                    <Button onClick={() => setDialogOpen(false)}>CONFIRMAR</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Button variant="destructive" onClick={() => alert("Acción peligrosa ejecutada")}>
                ACCIÓN PELIGROSA
              </Button>
            </div>
          </div>
        </section>

        {/* ── 09 CONSOLA ───────────────────────────────────────────────────── */}
        <section>
          <SectionHeader n="09" label="CONSOLA DEL SISTEMA" />
          <div className="pip-panel pip-panel-glow">
            <p className="pip-panel-header">▶ LOG EN TIEMPO REAL</p>
            <div className="pip-console" ref={consoleRef}>
              {consoleLines.map((line, i) => (
                <p key={i} className="text-primary/80">{line}</p>
              ))}
              <p className="text-primary pip-cursor">&gt;</p>
            </div>
          </div>
        </section>

        {/* ── 10 MAPA RADAR ────────────────────────────────────────────────── */}
        <section>
          <SectionHeader n="10" label="MAPA TÁCTICO" />
          <div className="pip-panel pip-panel-glow">
            <p className="pip-panel-header">▶ RADAR — GRID GR-4412</p>
            <div className="flex flex-col md:flex-row gap-6 items-start">
              {/* Radar SVG */}
              <div className="relative shrink-0 mx-auto">
                <svg width="200" height="200" viewBox="0 0 200 200">
                  {/* BG */}
                  <circle cx="100" cy="100" r="98" fill="#060C06" stroke="#1F8A4C" strokeWidth="1" />
                  {/* Range rings */}
                  {[30, 60, 90].map(r => (
                    <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="#1F8A4C" strokeWidth="0.5" strokeDasharray="2,4" />
                  ))}
                  {/* Crosshairs */}
                  <line x1="100" y1="2" x2="100" y2="198" stroke="#1F8A4C" strokeWidth="0.5" />
                  <line x1="2" y1="100" x2="198" y2="100" stroke="#1F8A4C" strokeWidth="0.5" />
                  {/* Sweep */}
                  <g style={{ transformOrigin: "100px 100px", animation: "sweep 4s linear infinite" }}>
                    <path d="M 100 100 L 190 100 A 90 90 0 0 0 100 10 Z"
                      fill="rgba(33,255,108,0.12)" />
                    <line x1="100" y1="100" x2="190" y2="100" stroke="#21FF6C" strokeWidth="1.5" opacity="0.8" />
                  </g>
                  {/* Blips */}
                  {[
                    { x: 135, y: 70 },
                    { x: 75,  y: 130 },
                    { x: 155, y: 120 },
                  ].map((b, i) => (
                    <g key={i}>
                      <circle cx={b.x} cy={b.y} r="3" fill="#21FF6C"
                        style={{ animation: `ping 2s ${i * 0.7}s ease-out infinite` }} />
                      <circle cx={b.x} cy={b.y} r="3" fill="#21FF6C" />
                    </g>
                  ))}
                  {/* Player center */}
                  <circle cx="100" cy="100" r="4" fill="#21FF6C" style={{ filter: "drop-shadow(0 0 4px #21FF6C)" }} />
                  <circle cx="100" cy="100" r="8" fill="none" stroke="#21FF6C" strokeWidth="1" opacity="0.5" />
                  {/* Route */}
                  <polyline points="100,100 135,70 155,120"
                    fill="none" stroke="#FFC72C" strokeWidth="1" strokeDasharray="200"
                    style={{ animation: "route 3s ease-out forwards" }} />
                </svg>
              </div>
              {/* Legend */}
              <div className="space-y-2 text-xs text-muted-foreground min-w-[140px]">
                <p className="text-primary text-[10px] mb-3">OBJETIVOS ACTIVOS</p>
                {[
                  { label: "ALPHA-7",  coords: "135, 70", status: "ACTIVO"   as const },
                  { label: "CHARLIE",  coords: "75, 130", status: "ALERTA"   as const },
                  { label: "DELTA-X",  coords: "155, 120", status: "PELIGRO"  as const },
                ].map(t => (
                  <div key={t.label} className="flex items-center justify-between gap-4">
                    <span>{t.label}</span>
                    <PipBadge status={t.status} />
                  </div>
                ))}
                <hr className="border-border mt-2" />
                <p>Ruta: ALPHA→DELTA</p>
                <p>Dist: ~4.2 km</p>
                <p>ETA: 32 min</p>
              </div>
            </div>
          </div>
        </section>

        {/* ── 11 CARGA / BOOT ──────────────────────────────────────────────── */}
        <section>
          <SectionHeader n="11" label="CARGA Y BOOT" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Progress bars */}
            <div className="pip-panel space-y-4">
              <p className="pip-panel-header">▶ BARRAS DE PROGRESO</p>
              {/* Animated — fills from 0 to 100% */}
              <div className="space-y-1">
                <div className="flex justify-between" style={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem", letterSpacing: ".16em", color: "var(--muted-foreground)" }}>
                  <span>CARGA DEL SISTEMA</span><span>100%</span>
                </div>
                <div className="pip-progress-bar">
                  <div className="pip-progress-fill pip-progress-animated" style={{ width: "100%" }} />
                </div>
              </div>
              {[
                { label: "SINCRONIZACIÓN", pct: 68, cls: "pip-progress-fill-warn" },
                { label: "CALIBRACIÓN",    pct: 23, cls: "pip-progress-fill-danger" },
              ].map(p => (
                <div key={p.label} className="space-y-1">
                  <div className="flex justify-between" style={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem", letterSpacing: ".16em", color: "var(--muted-foreground)" }}>
                    <span>{p.label}</span><span>{p.pct}%</span>
                  </div>
                  <div className="pip-progress-bar">
                    <div className={`pip-progress-fill ${p.cls}`} style={{ width: `${p.pct}%` }} />
                  </div>
                </div>
              ))}

              {/* Segmented */}
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">MÓDULOS CARGADOS</p>
                <div className="flex gap-1">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="flex-1 h-4"
                      style={{
                        background: i < 9 ? "var(--primary)" : "var(--muted)",
                        boxShadow: i < 9 ? "0 0 4px rgba(33,255,108,0.5)" : "none",
                        opacity: i < 9 ? 1 : 0.3,
                      }}
                    />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">9/12 MÓDULOS</p>
              </div>
            </div>

            {/* Boot terminal */}
            <div className="pip-panel">
              <p className="pip-panel-header">▶ SECUENCIA DE ARRANQUE</p>
              <div className="pip-console" style={{ height: 160 }}>
                {BOOT_LINES.slice(0, bootIdx).map((line, i) => (
                  <p key={i}
                    className={i === 0 ? "text-accent" : i < BOOT_LINES.length - 1 ? "text-primary/70" : "text-primary crt-glow"}>
                    {line}
                  </p>
                ))}
                {bootIdx < BOOT_LINES.length && (
                  <p className="text-primary pip-cursor">&gt;</p>
                )}
              </div>
            </div>

          </div>
        </section>

      </div>

      {/* Footer */}
      <footer className="border-t border-border mt-14 px-6 py-4 flex justify-between text-xs text-muted-foreground">
        <span>VAULT-TEC INDUSTRIES © 2077 — PIP-OS v6.0.0</span>
        <span style={{ animation: "blink 2s step-end infinite" }}>█</span>
      </footer>

    </div>
  )
}
