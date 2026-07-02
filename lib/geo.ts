export type Point = { lat: number; lng: number }

const EARTH_RADIUS_METERS = 6371000

// Paso del random walk en grados — a esta escala (~0.0001-0.0002°, 10-25m)
// el movimiento es visible en el mapa sin salir del radio del grupo entre ticks.
const MAX_DELTA_DEG = 0.0002

export function randomDelta(): number {
  return (Math.random() * 2 - 1) * MAX_DELTA_DEG
}

export function bearing(a: Point, b: Point): number {
  const lat1 = (a.lat * Math.PI) / 180
  const lat2 = (b.lat * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180

  const y = Math.sin(dLng) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)

  const deg = (Math.atan2(y, x) * 180) / Math.PI
  return (deg + 360) % 360
}

export function distanceMeters(a: Point, b: Point): number {
  const lat1 = (a.lat * Math.PI) / 180
  const lat2 = (b.lat * Math.PI) / 180
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180

  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(h))
}
