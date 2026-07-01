"use client"

import dynamic from "next/dynamic"

export type MapMemberStatus = "ACTIVO" | "INACTIVO" | "ALERTA" | "PELIGRO"

export type MapMember = {
  id: number
  name: string
  status: MapMemberStatus
  lat: number
  lng: number
}

// Leaflet toca `window`/`document` al importarse, así que el mapa real
// (MapPanelInner) solo puede cargarse en el cliente.
const MapPanelInner = dynamic(() => import("./MapPanelInner"), { ssr: false })

export function MapPanel({
  members,
  center,
  zoom,
}: {
  members: MapMember[]
  center: { lat: number; lng: number }
  zoom: number
}) {
  return <MapPanelInner members={members} center={center} zoom={zoom} />
}
