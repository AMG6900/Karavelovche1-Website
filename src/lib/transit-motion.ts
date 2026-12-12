import type { Vehicle } from './transit';

export const VEHICLE_POLL_MS = 8000;

export function vehicleMovement(previous: Vehicle | undefined, current: Vehicle) {
  if (!previous || previous.stale || current.stale || previous.updatedAt == null || current.updatedAt == null) return null;
  const seconds = (current.updatedAt - previous.updatedAt) / 1000;
  if (seconds < 1 || seconds > 45) return null;

  const radians = Math.PI / 180;
  const lat1 = previous.lat * radians;
  const lat2 = current.lat * radians;
  const longitudeDelta = (current.lng - previous.lng) * radians;
  const chord = Math.sin((lat2 - lat1) / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(longitudeDelta / 2) ** 2;
  const meters = 12_742_000 * Math.asin(Math.sqrt(Math.min(1, chord)));
  const speed = meters / seconds * 3.6;
  if (speed > (current.type === 'train' ? 240 : 130)) return null;
  if (meters < 7) return { speed: 0, bearing: null };

  const east = Math.sin(longitudeDelta) * Math.cos(lat2);
  const north = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(longitudeDelta);
  return { speed, bearing: (Math.atan2(east, north) / radians + 360) % 360 };
}

export function updateVehicleMotion(previous: Vehicle[], current: Vehicle[]): Vehicle[] {
  const byId = new Map(previous.map(vehicle => [vehicle.id, vehicle]));
  return current.map(vehicle => {
    const last = byId.get(vehicle.id);
    if (vehicle.stale) return { ...vehicle, speed: null, bearing: null };
    if (last && last.updatedAt === vehicle.updatedAt && !last.stale) {
      return { ...vehicle, speed: last.speed, bearing: last.bearing };
    }
    const movement = vehicleMovement(last, vehicle);
    return { ...vehicle, speed: movement?.speed ?? null, bearing: movement ? movement.bearing : vehicle.bearing };
  });
}
