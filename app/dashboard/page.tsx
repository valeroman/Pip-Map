import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MapPanel } from "@/components/dashboard/MapPanel"
import { LogoutButton } from "@/components/dashboard/LogoutButton"
import { ScrollArea } from "@/components/ui/scroll-area"
import { createClient } from "@/lib/supabase/server"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

// ── Datos mock — mapa táctico y log de eventos (fuera de scope: 05-ubicacion-en-vivo) ──
type MemberStatus = "ACTIVO" | "INACTIVO" | "ALERTA" | "PELIGRO"

const MOCK_MAP_MEMBERS: {
  id: number
  name: string
  status: "ACTIVO" | "INACTIVO"
  lastSeen: string
  lat: number
  lng: number
  trail: [number, number][]
}[] = [
  { id: 1, name: "VAULT DWELLER #001", status: "ACTIVO",   lastSeen: "00:02:14", lat: 19.4326, lng: -99.1332, trail: [] },
  { id: 2, name: "VAULT DWELLER #042", status: "INACTIVO", lastSeen: "01:14:00", lat: 19.428,  lng: -99.141,  trail: [] },
  { id: 3, name: "VAULT DWELLER #013", status: "INACTIVO", lastSeen: "00:00:31", lat: 19.435,  lng: -99.129,  trail: [] },
  { id: 4, name: "RAIDER PETE",        status: "ACTIVO",   lastSeen: "00:00:05", lat: 19.44,   lng: -99.125,  trail: [] },
  { id: 5, name: "VAULT DWELLER #007", status: "ACTIVO",   lastSeen: "00:08:42", lat: 19.431,  lng: -99.137,  trail: [] },
]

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

const MAP_CENTER = { lat: 19.4334, lng: -99.1331 }
const MAP_ZOOM = 14

// ── Status badge (mismo vocabulario que app/page.tsx) ───────────────────────
const STATUS_PRIORITY: MemberStatus[] = ["PELIGRO", "ALERTA", "INACTIVO", "ACTIVO"]
const STATUS_META: Record<MemberStatus, { cls: string; label: string }> = {
  ACTIVO:   { cls: "pip-badge-activo",   label: "ACTIVO"   },
  INACTIVO: { cls: "pip-badge-inactivo", label: "INACTIVO" },
  ALERTA:   { cls: "pip-badge-alerta",   label: "ALERTA"   },
  PELIGRO:  { cls: "pip-badge-peligro",  label: "PELIGRO"  },
}

function PipBadge({ status }: { status: MemberStatus }) {
  const m = STATUS_META[status]
  return (
    <span className={`pip-badge ${m.cls}`}>
      <span className="pip-badge-dot" />
      {m.label}
    </span>
  )
}

const SEVERITY_META: Record<EventSeverity, { variant: "default" | "destructive"; cls: string }> = {
  PELIGRO:  { variant: "destructive", cls: ""                                       },
  ALERTA:   { variant: "default",     cls: "border-warning text-warning"            },
  INFO:     { variant: "default",     cls: ""                                       },
  INACTIVO: { variant: "default",     cls: "border-muted-foreground text-muted-foreground" },
}

function overallStatus(): MemberStatus {
  return STATUS_PRIORITY.find(s => MOCK_MAP_MEMBERS.some(m => m.status === s)) ?? "ACTIVO"
}

// ── Miembros reales del grupo ─────────────────────────────────────────────────
type GroupMember = { userId: string; name: string; isOwner: boolean }

async function getGroupMembers(): Promise<GroupMember[]> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return []

  const { data: membership, error: membershipError } = await supabase
    .from("group_members")
    .select("group_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle()

  if (membershipError) console.error("[dashboard] group_members (self):", membershipError.message)
  if (!membership) return []

  const groupId = membership.group_id

  const { data: group, error: groupError } = await supabase
    .from("groups")
    .select("id, owner_id, name")
    .eq("id", groupId)
    .single()

  if (groupError) console.error("[dashboard] groups:", groupError.message)

  const { data: members, error: membersError } = await supabase
    .from("group_members")
    .select("user_id, joined_at, profiles(display_name)")
    .eq("group_id", groupId)

  if (membersError) console.error("[dashboard] group_members (list):", membersError.message)

  return (members ?? []).map((m) => {
    const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles
    return {
      userId: m.user_id,
      name: profile?.display_name ?? "SIN NOMBRE",
      isOwner: group?.owner_id === m.user_id,
    }
  })
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default async function DashboardPage() {
  const members = await getGroupMembers()

  return (
    <div className="min-h-screen flex flex-col">

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <header className="border-b border-border px-6 py-3 flex items-center justify-between">
        <span className="pip-display crt-glow" style={{ fontSize: "1.6rem", letterSpacing: ".2em" }}>
          CENTRO DE MONITOREO
        </span>
        <div className="flex items-center gap-4">
          <PipBadge status={overallStatus()} />
          <LogoutButton />
        </div>
      </header>

      {/* ── BODY — 3 COLUMNAS ─────────────────────────────────────────────── */}
      <div className="flex flex-1 gap-4 p-4 min-h-0">

        {/* Panel izquierdo — Miembros */}
        <Card className="w-96 shrink-0 clip-chamfer">
          <CardHeader>
            <CardTitle className="pip-panel-header">▶ UNIDADES RASTREADAS</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden">
            <ScrollArea className="h-full pr-2">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead className="h-auto whitespace-normal px-1 py-1.5 text-[10px] leading-tight">UNIDAD</TableHead>
                    <TableHead className="h-auto w-[104px] whitespace-normal px-1 py-1.5 text-[10px] leading-tight">ESTADO</TableHead>
                    <TableHead className="h-auto w-[70px] whitespace-normal px-1 py-1.5 text-[10px] leading-tight">ÚLTIMA SEÑAL</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map(m => (
                    <TableRow key={m.userId}>
                      <TableCell className="whitespace-normal break-words px-1 py-1.5 text-[11px] leading-tight">
                        {m.name}
                        {m.isOwner && (
                          <Badge className="ml-1.5 px-1.5 py-0 text-[9px] align-middle">OWNER</Badge>
                        )}
                      </TableCell>
                      <TableCell className="px-1 py-1.5 text-[11px] text-muted-foreground">SIN DATOS</TableCell>
                      <TableCell className="px-1 py-1.5 text-[11px] text-muted-foreground">SIN DATOS</TableCell>
                    </TableRow>
                  ))}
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
            <MapPanel members={MOCK_MAP_MEMBERS} center={MAP_CENTER} zoom={MAP_ZOOM} />
          </CardContent>
        </Card>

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
