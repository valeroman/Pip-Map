"use client"

import { APIProvider, AdvancedMarker, Map } from "@vis.gl/react-google-maps"

export type MapMemberStatus = "ACTIVO" | "INACTIVO" | "ALERTA" | "PELIGRO"

export type MapMember = {
  id: number
  name: string
  status: MapMemberStatus
  lat: number
  lng: number
}

const MARKER_COLOR: Record<MapMemberStatus, string> = {
  ACTIVO: "var(--primary)",
  INACTIVO: "var(--muted-foreground)",
  ALERTA: "var(--warning)",
  PELIGRO: "var(--destructive)",
}

export function MapPanel({
  members,
  center,
  zoom,
}: {
  members: MapMember[]
  center: { lat: number; lng: number }
  zoom: number
}) {
  return (
    <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ""}>
      <Map
        className="relative h-full w-full"
        mapId="DEMO_MAP_ID"
        defaultCenter={center}
        defaultZoom={zoom}
        disableDefaultUI
        gestureHandling="greedy"
      >
        <div className="pip-map-tint" aria-hidden="true" />
        {members.map(m => (
          <AdvancedMarker key={m.id} position={{ lat: m.lat, lng: m.lng }} title={m.name}>
            <span
              className="pip-map-marker"
              style={{ background: MARKER_COLOR[m.status], boxShadow: `0 0 8px ${MARKER_COLOR[m.status]}` }}
            />
          </AdvancedMarker>
        ))}
      </Map>
    </APIProvider>
  )
}
