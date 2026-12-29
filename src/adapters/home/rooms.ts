import roomsJson from '../../../data/rooms.json'
import type { Floor, Room, RoomsFile } from './types'

const file = roomsJson as unknown as RoomsFile

export const levels = file.levels
export const rooms: Room[] = file.rooms
export const roomById: Record<string, Room> = Object.fromEntries(rooms.map((r) => [r.id, r]))

export const interiorRooms = rooms.filter((r) => r.floor !== 'exterior')
export const lot = (file as unknown as { lot: { minX: number; maxX: number; minY: number; maxY: number; retainingWallY: number; fenceFromY: number } }).lot

/** Axis-aligned plan bounds of a room in house metres. */
export function roomBounds(r: Room): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const [x, y] of r.footprint) {
    minX = Math.min(minX, r.origin[0] + x)
    maxX = Math.max(maxX, r.origin[0] + x)
    minY = Math.min(minY, r.origin[1] + y)
    maxY = Math.max(maxY, r.origin[1] + y)
  }
  return { minX, minY, maxX, maxY }
}

export function roomCenter(r: Room): [number, number] {
  const b = roomBounds(r)
  return [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2]
}

export function houseBounds(floor?: Floor) {
  const set = floor ? rooms.filter((r) => r.floor === floor) : rooms
  const bs = set.map(roomBounds)
  return {
    minX: Math.min(...bs.map((b) => b.minX)),
    minY: Math.min(...bs.map((b) => b.minY)),
    maxX: Math.max(...bs.map((b) => b.maxX)),
    maxY: Math.max(...bs.map((b) => b.maxY)),
  }
}

export const deviceById: Record<string, { room: Room; device: Room['devices'][number] }> = Object.fromEntries(
  rooms.flatMap((room) => room.devices.map((device) => [device.id, { room, device }])),
)
export const deviceByEntity: Record<string, { room: Room; device: Room['devices'][number] }> = Object.fromEntries(
  rooms.flatMap((room) => room.devices.map((device) => [device.entity, { room, device }])),
)
