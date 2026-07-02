import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LiveTracking, type GroupMemberLocation } from "@/components/dashboard/LiveTracking"
import { LogoutButton } from "@/components/dashboard/LogoutButton"
import { ScrollArea } from "@/components/ui/scroll-area"
import { createClient } from "@/lib/supabase/server"

// ── Datos mock — log de eventos (fuera de scope: 05-ubicacion-en-vivo) ──
type EventSeverity = "PELIGRO" | "ALERTA" | "INFO" | "INACTIVO"

const EVENTS: {
  id: number
  severity: EventSeverity
  message: string
  time: string
}[] = [
  { id: 1, severity: "PELIGRO",  message: "RAIDER PETE detectado en sector 7-G",             time: "00:00:05" },
  { id: 2, severity: "ALERTA",   message: "#013 señal débil — posible interferencia",         time: "00:00:31" },
  { id: 3, severity: "INFO",     message: "#001 regresó al perímetro",                        time: "00:02:14" },
  { id: 4, severity: "INACTIVO", message: "#042 sin señal — última posición guardada",        time: "01:14:00" },
  { id: 5, severity: "INFO",     message: "Grupo inicializado. 5 unidades rastreadas",        time: "02:00:00" },
]

const SEVERITY_META: Record<EventSeverity, { variant: "default" | "destructive"; cls: string }> = {
  PELIGRO:  { variant: "destructive", cls: ""                                       },
  ALERTA:   { variant: "default",     cls: "border-warning text-warning"            },
  INFO:     { variant: "default",     cls: ""                                       },
  INACTIVO: { variant: "default",     cls: "border-muted-foreground text-muted-foreground" },
}

const TRAIL_MAX = 50
const TRAIL_WINDOW_MS = 5 * 60 * 1000

// ── Miembros reales del grupo, con posición actual (live_locations) y
//    trayectoria reciente (location_history, últimos 5 min) ────────────────────
async function getGroupMembersWithLocations(
  supabase: Awaited<ReturnType<typeof createClient>>,
  groupId: string,
): Promise<GroupMemberLocation[]> {
  const { data: group, error: groupError } = await supabase
    .from("groups")
    .select("id, owner_id")
    .eq("id", groupId)
    .single()

  if (groupError) console.error("[dashboard] groups:", groupError.message)

  const { data: members, error: membersError } = await supabase
    .from("group_members")
    .select("user_id, joined_at, profiles(display_name)")
    .eq("group_id", groupId)

  if (membersError) console.error("[dashboard] group_members (list):", membersError.message)

  // No hay FK entre group_members y live_locations en el schema — se consulta
  // aparte y se combina en memoria por user_id.
  const { data: locations, error: locationsError } = await supabase
    .from("live_locations")
    .select("user_id, lat, lng, heading, updated_at")
    .eq("group_id", groupId)

  if (locationsError) console.error("[dashboard] live_locations:", locationsError.message)

  const locationByUser = new Map((locations ?? []).map(l => [l.user_id, l]))

  const trailWindowStart = new Date(Date.now() - TRAIL_WINDOW_MS).toISOString()
  const { data: history, error: historyError } = await supabase
    .from("location_history")
    .select("user_id, lat, lng, created_at")
    .eq("group_id", groupId)
    .gte("created_at", trailWindowStart)
    .order("created_at", { ascending: true })

  if (historyError) console.error("[dashboard] location_history:", historyError.message)

  const trailByUser = new Map<string, [number, number][]>()
  for (const row of history ?? []) {
    const trail = trailByUser.get(row.user_id) ?? []
    trail.push([row.lat, row.lng])
    trailByUser.set(row.user_id, trail)
  }

  return (members ?? []).map((m) => {
    const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles
    const location = locationByUser.get(m.user_id)
    return {
      userId: m.user_id,
      name: profile?.display_name ?? "SIN NOMBRE",
      isOwner: group?.owner_id === m.user_id,
      lat: location?.lat ?? null,
      lng: location?.lng ?? null,
      heading: location?.heading ?? null,
      updatedAt: location?.updated_at ?? null,
      trail: (trailByUser.get(m.user_id) ?? []).slice(-TRAIL_MAX),
    }
  })
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data: membership, error: membershipError } = await supabase
    .from("group_members")
    .select("group_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle()

  if (membershipError) console.error("[dashboard] group_members (self):", membershipError.message)

  const groupId = membership?.group_id ?? null
  const members = groupId ? await getGroupMembersWithLocations(supabase, groupId) : []

  return (
    <div className="min-h-screen flex flex-col">

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <header className="border-b border-border px-6 py-3 flex items-center justify-between">
        <span className="pip-display crt-glow" style={{ fontSize: "1.6rem", letterSpacing: ".2em" }}>
          CENTRO DE MONITOREO
        </span>
        <div className="flex items-center gap-4">
          <LogoutButton />
        </div>
      </header>

      {/* ── BODY — 3 COLUMNAS ─────────────────────────────────────────────── */}
      <div className="flex flex-1 gap-4 p-4 min-h-0">

        {groupId && (
          <LiveTracking initialMembers={members} groupId={groupId} currentUserId={user.id} />
        )}

        {/* Panel derecho — Alertas/Eventos */}
        <Card className="w-80 shrink-0 clip-chamfer">
          <CardHeader>
            <CardTitle className="pip-panel-header">▶ LOG DE EVENTOS</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden">
            <ScrollArea className="h-full pr-2">
              <div className="space-y-2">
                {EVENTS.map(e => {
                  const meta = SEVERITY_META[e.severity]
                  return (
                    <Alert key={e.id} variant={meta.variant} className={meta.cls}>
                      <AlertTitle className="flex items-center justify-between text-[10px] tracking-wider">
                        <span>{e.severity}</span>
                        <span className="text-muted-foreground">{e.time}</span>
                      </AlertTitle>
                      <AlertDescription className="text-xs">{e.message}</AlertDescription>
                    </Alert>
                  )
                })}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

      </div>
    </div>
  )
}
