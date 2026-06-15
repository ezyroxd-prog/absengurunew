import { SCHOOL_CONFIG } from '../config/school';

export const DIVISION_LOCATIONS = {
  tk: {
    label: "TK",
    name: "TK Sekolah Alam Al-Karim",
    latitude: -6.189415796580506,
    longitude: 106.66954906759591,
    radiusMeters: 100
  },
  sd: {
    label: "SD",
    name: "SD Sekolah Alam Al-Karim",
    latitude: -5.397390509849783,
    longitude: 105.1937669096419,
    radiusMeters: 100
  },
  smp: {
    label: "SMP",
    name: "SMP Sekolah Alam Al-Karim",
    latitude: -5.39832747662437,
    longitude: 105.19166139654126,
    radiusMeters: 100
  },
  sma: {
    label: "SMA",
    name: "SMA Sekolah Alam Al-Karim",
    latitude: -5.39832747662437,
    longitude: 105.19166139654126,
    radiusMeters: 100
  }
};

/**
 * Calculates the distance between two GPS coordinates using the Haversine formula (in meters).
 */
export function calculateDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000; // Radius of the Earth in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lng2 - lng1) * Math.PI) / 180;
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c; // Distance in meters
  return distance;
}

export function getHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number = SCHOOL_CONFIG.latitude,
  lon2: number = SCHOOL_CONFIG.longitude
): number {
  return calculateDistanceMeters(lat1, lon1, lat2, lon2);
}

export interface Coordinates {
  latitude: number;
  longitude: number;
  accuracy: number;
}

/**
 * Resolves current browser geolocation coordinate.
 */
export function getCurrentCoordinates(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation tidak didukung oleh browser Anda."));
      return;
    }

    const optionsHigh = {
      enableHighAccuracy: true,
      timeout: 5000, // Shorter timeout for high accuracy
      maximumAge: 30000, // Accept cached location up to 30s old
    };

    const optionsLow = {
      enableHighAccuracy: false,
      timeout: 10000, // Longer timeout for low accuracy
      maximumAge: 300000, // Accept cached location up to 5 mins old
    };

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      (error) => {
        console.warn("High accuracy geolocation failed or timed out, trying fallback...", error);
        navigator.geolocation.getCurrentPosition(
          (position) => {
            resolve({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
            });
          },
          (errorLow) => {
            let msg = "Gagal mengambil lokasi.";
            if (errorLow.code === errorLow.PERMISSION_DENIED) {
              msg = "Izin akses lokasi ditolak. Silakan aktifkan GPS dan berikan izin lokasi.";
            } else if (errorLow.code === errorLow.POSITION_UNAVAILABLE) {
              msg = "Informasi lokasi tidak tersedia.";
            } else if (errorLow.code === errorLow.TIMEOUT) {
              msg = "Waktu pengambilan lokasi habis.";
            }
            reject(new Error(msg));
          },
          optionsLow
        );
      },
      optionsHigh
    );
  });
}

/**
 * Retrieves the division location coordinate configuration based on division.
 */
export function getDivisionLocation(division: string): {
  label: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
} {
  const clean = (division || "sd").toLowerCase() as keyof typeof DIVISION_LOCATIONS;
  return DIVISION_LOCATIONS[clean] || DIVISION_LOCATIONS.sd;
}

/**
 * Validatable validation function for teacher division location checks.
 */
export function validateTeacherDivisionLocation(
  userDivision: string,
  currentLat: number,
  currentLng: number
): {
  isWithinArea: boolean;
  distanceMeters: number;
  allowedRadius: number;
  divisionLabel: string;
  locationName: string;
  targetLatitude: number;
  targetLongitude: number;
} {
  const config = getDivisionLocation(userDivision);
  const distance = calculateDistanceMeters(currentLat, currentLng, config.latitude, config.longitude);
  const isWithinArea = distance <= config.radiusMeters;
  return {
    isWithinArea,
    distanceMeters: distance,
    allowedRadius: config.radiusMeters,
    divisionLabel: config.label,
    locationName: config.name,
    targetLatitude: config.latitude,
    targetLongitude: config.longitude
  };
}

/**
 * Checks if a coordinate is within the allowed school geofence.
 */
export function isCoordinateWithinArea(lat: number, lng: number): {
  within: boolean;
  distance: number;
} {
  const distance = getHaversineDistance(lat, lng);
  const within = distance <= SCHOOL_CONFIG.radiusMeters;
  return { within, distance };
}
