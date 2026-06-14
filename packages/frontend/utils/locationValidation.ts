export const LAMPUNG_BOUNDS = {
  south: -6.10,
  west: 103.60,
  north: -3.70,
  east: 106.40
};

export const LAMPUNG_CENTER = {
  lat: -5.3971,
  lng: 105.2668
};

// Preset locations coordinates for Al-Karim units.
// These coordinates are considered always valid, bypass bounds checking.
export const AL_KARIM_PRESETS = [
  {
    name: "TK Al-Karim",
    latitude: -6.189415796580506,
    longitude: 106.66954906759591
  },
  {
    name: "SD Al-Karim",
    latitude: -5.397390509849783,
    longitude: 105.1937669096419
  },
  {
    name: "SMP Al-Karim",
    latitude: -5.39832747662437,
    longitude: 105.19166139654126
  },
  {
    name: "SMA Al-Karim",
    latitude: -5.39832747662437,
    longitude: 105.19166139654126
  }
];

/**
 * Checks if a given coordinate is within Lampung boundaries or belongs to Al-Karim preset locations.
 */
export function isCoordinateInsideLampung(lat: number, lng: number): boolean {
  if (isNaN(lat) || isNaN(lng)) return false;

  // Check if it matches any Al-Karim preset coordinates
  const isPreset = AL_KARIM_PRESETS.some(preset => {
    return (
      Math.abs(preset.latitude - lat) < 0.0001 &&
      Math.abs(preset.longitude - lng) < 0.0001
    );
  });

  if (isPreset) return true;

  // Verify coordinates are inside Lampung bounds
  return (
    lat >= LAMPUNG_BOUNDS.south &&
    lat <= LAMPUNG_BOUNDS.north &&
    lng >= LAMPUNG_BOUNDS.west &&
    lng <= LAMPUNG_BOUNDS.east
  );
}
