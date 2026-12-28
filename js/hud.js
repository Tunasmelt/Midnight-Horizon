// What the HUD says, worked out from the drive. js/ui/ui.js draws it.
const UNITS = {
  kmh: { name: 'km/h', speed: 3.6, far: 1000, from: 1000, farName: 'km', near: 1, nearName: 'm' },
  mph: { name: 'mph', speed: 2.23694, far: 1609.34, from: 1000, farName: 'mi', near: 0.9144, nearName: 'yd' },
};

export function distanceText(metres, unit) {
  const u = UNITS[unit] || UNITS.kmh;
  if (metres < u.from) return `${Math.max(0, Math.round(metres / u.near / 10) * 10)} ${u.nearName}`;
  return `${(metres / u.far).toFixed(1)} ${u.farName}`;
}

/** level: full, minimal or off. Off gives null. */
export function hudReading(drive, level = 'full') {
  if (level === 'off') return null;
  const u = UNITS[drive.unit] || UNITS.kmh;
  const reading = { speed: Math.round(Math.abs(drive.v) * u.speed), unit: u.name };
  if (level === 'minimal') return reading;
  return {
    ...reading,
    gear: drive.v < -0.3 ? 'R' : drive.v < 0.3 && !drive.thr ? 'N' : String(drive.gear),
    rpm: drive.rpm,
    held: drive.set > 5 ? Math.round(drive.set * u.speed) : null,
    station: drive.station || null,
    next: drive.nextPlace || null,
    distance: drive.nextPlace ? distanceText(drive.nextDistance, drive.unit) : null,
  };
}
