"use client"

import { useEffect, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MapPanel, type MapMember } from "@/components/dashboard/MapPanel"
import { ScrollArea } from "@/components/ui/scroll-area"
import { bearing, distanceMeters, randomDelta } from "@/lib/geo"
import { createClient } from "@/lib/supabase/client"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export type GroupMemberLocation = {
  userId: string
  name: string
  isOwner: boolean
  lat: number | null
  lng: number | null
  heading: number | null
  updatedAt: string | null
  trail: [number, number][]
}

const MAP_CENTER = { lat: 19.4334, lng: -99.1331 }
const MAP_ZOOM = 14
const TICK_MS = 3000
const ACTIVE_WINDOW_MS = 2 * 60 * 1000
const TRAIL_MAX = 50
const STATUS_REFRESH_MS = 15000
// Debe matchear la duración de `transition` en `.pip-map-tint .leaflet-marker-icon`
// (app/globals.css) — el punto nuevo se agrega a la trayectoria recién cuando
// el marcador termina de planear ahí, para que la línea no se vea "adelantada".
const MARKER_TRANSITION_MS = 400

type Status = "ACTIVO" | "INACTIVO" | "SIN_SENAL"
type GpsStatus = "OFF" | "ACTIVE" | "ERROR"

const GPS_ERROR_MESSAGE = "No se pudo obtener tu ubicación. Recargá la página para volver a intentar."

// Offset determinístico (no random) para que el origen del random walk no
// se solape entre usuarios de prueba que arrancan sin fila en live_locations.
function deterministicOffset(userId: string) {
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0
  }
  const angle = ((hash % 360) + 360) % 360 * (Math.PI / 180)
  const radius = 0.003
  return { lat: Math.sin(angle) * radius, lng: Math.cos(angle) * radius }
}

// `now` llega como parámetro (en vez de leer Date.now() acá adentro) para que
// el primer render del cliente (antes del useEffect que lo inicializa) coincida
// byte a byte con el HTML de SSR — evita mismatches de hidratación por texto
// dependiente del tiempo (ej. "hace 0s" en el server vs "hace 1s" al hidratar).
function memberStatus(updatedAt: string | null, now: number | null): Status {
  if (now === null || !updatedAt) return "SIN_SENAL"
  const age = now - new Date(updatedAt).getTime()
  return age < ACTIVE_WINDOW_MS ? "ACTIVO" : "INACTIVO"
}

function relativeTime(iso: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000))
  if (seconds < 60) return `hace ${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `hace ${minutes}m`
  const hours = Math.floor(minutes / 60)
  return `hace ${hours}h`
}

function StatusCell({ status }: { status: Status }) {
  if (status === "SIN_SENAL") {
    return <span className="text-muted-foreground">SIN SEÑAL</span>
  }
  const cls = status === "ACTIVO" ? "pip-badge-activo" : "pip-badge-inactivo"
  return (
    <span className={`pip-badge ${cls}`}>
      <span className="pip-badge-dot" />
      {status}
    </span>
  )
}

export function LiveTracking({
  initialMembers,
  groupId,
  currentUserId,
}: {
  initialMembers: GroupMemberLocation[]
  groupId: string
  currentUserId: string
}) {
  const [members, setMembers] = useState<GroupMemberLocation[]>(initialMembers)
  const [now, setNow] = useState<number | null>(null)
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>("OFF")

  function toggleGps() {
    setGpsStatus(prev => (prev === "ACTIVE" ? "OFF" : "ACTIVE"))
  }

  useEffect(() => {
    const update = () => setNow(Date.now())
    const timeout = setTimeout(update, 0)
    const interval = setInterval(update, STATUS_REFRESH_MS)
    // Los navegadores frenan los setInterval de pestañas en segundo plano; al
    // volver a foco se refresca al toque en vez de esperar al próximo tick.
    document.addEventListener("visibilitychange", update)
    return () => {
      clearTimeout(timeout)
      clearInterval(interval)
      document.removeEventListener("visibilitychange", update)
    }
  }, [])

  // Simulación de la posición propia — arranca desde la última fila conocida
  // en live_locations (initialMembers), o desde MAP_CENTER + offset por user_id.
  useEffect(() => {
    const self = initialMembers.find(m => m.userId === currentUserId)
    const origin =
      self?.lat != null && self?.lng != null
        ? { lat: self.lat, lng: self.lng }
        : (() => {
            const offset = deterministicOffset(currentUserId)
            return { lat: MAP_CENTER.lat + offset.lat, lng: MAP_CENTER.lng + offset.lng }
          })()

    const posRef = { current: origin }
    const supabase = createClient()

    const interval = setInterval(async () => {
      const prev = posRef.current
      const next = { lat: prev.lat + randomDelta(), lng: prev.lng + randomDelta() }
      const heading = bearing(prev, next)
      const speed = distanceMeters(prev, next) / (TICK_MS / 1000)
      const now = new Date().toISOString()
      posRef.current = next

      const { error: upsertError } = await supabase
        .from("live_locations")
        .upsert(
          {
            group_id: groupId,
            user_id: currentUserId,
            lat: next.lat,
            lng: next.lng,
            heading,
            speed,
            sharing: true,
            updated_at: now,
          },
          { onConflict: "group_id,user_id" },
        )
      if (upsertError) console.error("[live-tracking] upsert live_locations:", upsertError.message)

      const { error: historyError } = await supabase.from("location_history").insert({
        group_id: groupId,
        user_id: currentUserId,
        lat: next.lat,
        lng: next.lng,
        created_at: now,
      })
      if (historyError) console.error("[live-tracking] insert location_history:", historyError.message)
    }, TICK_MS)

    return () => clearInterval(interval)
  }, [groupId, currentUserId, initialMembers])

  // Suscripción Realtime — actualiza posición + trail de cualquier miembro del grupo.
  useEffect(() => {
    const supabase = createClient()
    let channel: ReturnType<typeof supabase.channel> | null = null
    let cancelled = false

    // El WebSocket de Realtime puede conectar antes de que la sesión termine de
    // hidratarse desde las cookies; si eso pasa, el canal se autentica como
    // `anon` y las policies de `authenticated` bloquean todos los eventos sin
    // error visible. Se fuerza el token de la sesión actual antes de suscribirse.
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (cancelled) return
      if (session) supabase.realtime.setAuth(session.access_token)

      channel = supabase
        .channel(`live_locations:${groupId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "live_locations",
            filter: `group_id=eq.${groupId}`,
          },
          payload => {
            const row = payload.new as {
              user_id: string
              lat: number
              lng: number
              heading: number | null
              updated_at: string
            }

            setMembers(prev =>
              prev.map(m =>
                m.userId === row.user_id
                  ? { ...m, lat: row.lat, lng: row.lng, heading: row.heading, updatedAt: row.updated_at }
                  : m,
              ),
            )

            setTimeout(() => {
              if (cancelled) return
              setMembers(prev =>
                prev.map(m =>
                  m.userId === row.user_id
                    ? { ...m, trail: [...m.trail, [row.lat, row.lng] as [number, number]].slice(-TRAIL_MAX) }
                    : m,
                ),
              )
            }, MARKER_TRANSITION_MS)
          },
        )
        .subscribe()
    })

    return () => {
      cancelled = true
      if (channel) supabase.removeChannel(channel)
    }
  }, [groupId])

  const mapMembers: MapMember[] = members
    .filter(m => m.lat != null && m.lng != null)
    .map((m, index) => ({
      id: index,
      name: m.name,
      status: memberStatus(m.updatedAt, now) === "ACTIVO" ? "ACTIVO" : "INACTIVO",
      lat: m.lat!,
      lng: m.lng!,
      trail: m.trail,
    }))

  return (
    <>
      {/* Panel izquierdo — Miembros */}
      <Card className="w-96 shrink-0 clip-chamfer">
        <CardHeader>
          <CardTitle className="pip-panel-header">▶ UNIDADES RASTREADAS</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden flex flex-col gap-2">
          <div className="flex flex-col gap-1.5 shrink-0">
            <Button size="sm" className="clip-chamfer" onClick={toggleGps}>
              {gpsStatus === "ACTIVE" ? "Desactivar ubicación" : "Activar ubicación"}
            </Button>
            {gpsStatus === "ERROR" && (
              <p className="text-[11px] text-destructive leading-tight">{GPS_ERROR_MESSAGE}</p>
            )}
          </div>
          <ScrollArea className="flex-1 min-h-0 pr-2">
            <Table className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="h-auto whitespace-normal px-1 py-1.5 text-[10px] leading-tight">UNIDAD</TableHead>
                  <TableHead className="h-auto w-[104px] whitespace-normal px-1 py-1.5 text-[10px] leading-tight">ESTADO</TableHead>
                  <TableHead className="h-auto w-[70px] whitespace-normal px-1 py-1.5 text-[10px] leading-tight">ÚLTIMA SEÑAL</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map(m => {
                  const status = memberStatus(m.updatedAt, now)
                  return (
                    <TableRow key={m.userId}>
                      <TableCell className="whitespace-normal break-words px-1 py-1.5 text-[11px] leading-tight">
                        {m.name}
                        {m.isOwner && (
                          <Badge className="ml-1.5 px-1.5 py-0 text-[9px] align-middle">OWNER</Badge>
                        )}
                      </TableCell>
                      <TableCell className="px-1 py-1.5 text-[11px]">
                        <StatusCell status={status} />
                      </TableCell>
                      <TableCell className="px-1 py-1.5 text-[11px] text-muted-foreground">
                        {status === "SIN_SENAL" || now === null ? "—" : relativeTime(m.updatedAt!, now)}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Panel central — Mapa */}
      <Card className="flex-1 clip-chamfer">
        <CardHeader>
          <CardTitle className="pip-panel-header">▶ MAPA TÁCTICO</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden p-0">
          <MapPanel members={mapMembers} center={MAP_CENTER} zoom={MAP_ZOOM} />
        </CardContent>
      </Card>
    </>
  )
}
