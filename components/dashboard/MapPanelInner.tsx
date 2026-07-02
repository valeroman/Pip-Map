"use client"

import "leaflet/dist/leaflet.css"
import L from "leaflet"
import { LayersControl, MapContainer, Marker, Polyline, TileLayer, ZoomControl } from "react-leaflet"

import type { MapMember, MapMemberStatus } from "./MapPanel"

const MARKER_COLOR: Record<MapMemberStatus, string> = {
  ACTIVO: "var(--primary)",
  INACTIVO: "var(--muted-foreground)",
}

function markerIcon(status: MapMemberStatus) {
  const color = MARKER_COLOR[status]
  return L.divIcon({
    className: "",
    html: `<span class="pip-map-marker" style="background:${color};box-shadow:0 0 8px ${color}"></span>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  })
}

// Un ícono nuevo en cada render hace que Leaflet recree el elemento DOM del
// marcador (setIcon lo detecta como cambio de ícono), lo que mata cualquier
// transición CSS en curso — el marcador "aparece" ya en la posición nueva en
// vez de deslizarse. Se crea una sola instancia por estado y se reutiliza.
const MARKER_ICONS: Record<MapMemberStatus, L.DivIcon> = {
  ACTIVO: markerIcon("ACTIVO"),
  INACTIVO: markerIcon("INACTIVO"),
}

export default function MapPanelInner({
  members,
  center,
  zoom,
}: {
  members: MapMember[]
  center: { lat: number; lng: number }
  zoom: number
}) {
  return (
    <div className="pip-map-tint relative h-full w-full">
      {/* Filtro SVG "duotono": mapea la luminancia de los tiles a una rampa
          negro → verde-fósforo → blanco, la misma matemática que un
          mix-blend-mode:color con verde (el efecto que usaba Google Maps).
          Se referencia desde CSS con filter: url(#pip-map-duotone), aplicado
          solo a la capa "Táctico" (.pip-map-duotone-tiles) para que Satélite
          y Calles se vean sin tinte. */}
      <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
        <defs>
          <filter id="pip-map-duotone">
            <feColorMatrix
              type="matrix"
              values="0.2126 0.7152 0.0722 0 0
                      0.2126 0.7152 0.0722 0 0
                      0.2126 0.7152 0.0722 0 0
                      0      0      0      1 0"
            />
            <feComponentTransfer>
              <feFuncR type="table" tableValues="0 0.1294 1" />
              <feFuncG type="table" tableValues="0 1 1" />
              <feFuncB type="table" tableValues="0 0.4235 1" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>
      <MapContainer
        className="h-full w-full"
        center={[center.lat, center.lng]}
        zoom={zoom}
        zoomControl={false}
        attributionControl={false}
        scrollWheelZoom
      >
        <ZoomControl position="bottomright" />
        <LayersControl position="topright" collapsed={false}>
          <LayersControl.BaseLayer checked name="TÁCTICO">
            <TileLayer
              className="pip-map-duotone-tiles"
              url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="SATÉLITE">
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution="Tiles &copy; Esri"
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="CALLES">
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            />
          </LayersControl.BaseLayer>
        </LayersControl>
        {members
          .filter(m => m.trail.length >= 2)
          .map(m => (
            <Polyline
              key={`trail-${m.id}`}
              positions={m.trail}
              pathOptions={{ color: MARKER_COLOR[m.status], weight: 4, opacity: 0.6 }}
            />
          ))}
        {members.map(m => (
          <Marker key={m.id} position={[m.lat, m.lng]} icon={MARKER_ICONS[m.status]} title={m.name} />
        ))}
      </MapContainer>
    </div>
  )
}
