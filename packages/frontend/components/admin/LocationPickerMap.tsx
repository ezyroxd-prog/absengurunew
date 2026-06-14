"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin, Search, Navigation, AlertCircle } from "lucide-react";

interface LocationValue {
  location_name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
}

interface LocationPickerMapProps {
  value: LocationValue;
  onChange: (val: LocationValue) => void;
}

const PRESETS = [
  {
    name: "TK Al-Karim",
    latitude: -6.189415796580506,
    longitude: 106.66954906759591,
    radius: 100,
  },
  {
    name: "SD Al-Karim",
    latitude: -5.397390509849783,
    longitude: 105.1937669096419,
    radius: 100,
  },
  {
    name: "SMP Al-Karim",
    latitude: -5.39832747662437,
    longitude: 105.19166139654126,
    radius: 100,
  },
  {
    name: "SMA Al-Karim",
    latitude: -5.39832747662437,
    longitude: 105.19166139654126,
    radius: 100,
  },
];

export default function LocationPickerMap({ value, onChange }: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const circleRef = useRef<any>(null);

  const [isLeafletLoaded, setIsLeafletLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Dynamic loading of Leaflet scripts & styles
  useEffect(() => {
    if (typeof window === "undefined") return;

    const loadLeaflet = async () => {
      // 1. CSS
      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      // 2. JS
      if (!(window as any).L) {
        const script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        script.async = true;
        script.onload = () => {
          setIsLeafletLoaded(true);
        };
        document.body.appendChild(script);
      } else {
        setIsLeafletLoaded(true);
      }
    };

    loadLeaflet();
  }, []);

  // Initialize Map
  useEffect(() => {
    if (!isLeafletLoaded || !containerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    // Workaround for default Leaflet marker assets in SPA builds
    const DefaultIcon = L.icon({
      iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
      shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41],
    });
    L.Marker.prototype.options.icon = DefaultIcon;

    const initialLat = value.latitude || -5.398327;
    const initialLng = value.longitude || 105.191661;

    // Destroy existing map instance to prevent crashes on container reuse
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    // Bounding box for Indonesia
    const indonesiaBounds = L.latLngBounds(
      L.latLng(-11.0, 94.5), // South-West
      L.latLng(6.5, 141.0)   // North-East
    );

    // Create Map restricted to Indonesia bounds
    const map = L.map(containerRef.current, {
      maxBounds: indonesiaBounds,
      maxBoundsViscosity: 0.8, // Bounce back if panned outside
      minZoom: 5,              // Prevent zooming out to view the entire world
    }).setView([initialLat, initialLng], 15);
    mapInstanceRef.current = map;

    // Add Tile Layer (OpenStreetMap)
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    // Add Draggable Marker
    const marker = L.marker([initialLat, initialLng], { draggable: true }).addTo(map);
    markerRef.current = marker;

    // Add Circle Radius
    const circle = L.circle([initialLat, initialLng], {
      color: "#D4AF37", // Gold
      fillColor: "#D4AF37",
      fillOpacity: 0.15,
      radius: value.radius_meters || 100,
    }).addTo(map);
    circleRef.current = circle;

    // Marker drag end handler
    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      circle.setLatLng(pos);
      onChange({
        ...value,
        latitude: Number(pos.lat.toFixed(6)),
        longitude: Number(pos.lng.toFixed(6)),
      });
    });

    // Map click handler
    map.on("click", (e: any) => {
      const pos = e.latlng;
      marker.setLatLng(pos);
      circle.setLatLng(pos);
      onChange({
        ...value,
        latitude: Number(pos.lat.toFixed(6)),
        longitude: Number(pos.lng.toFixed(6)),
      });
    });

    // Cleanup on unmount
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [isLeafletLoaded]);

  // Synchronize circle size with radius changes
  useEffect(() => {
    if (circleRef.current) {
      circleRef.current.setRadius(value.radius_meters || 100);
    }
  }, [value.radius_meters]);

  // Synchronize map & marker location when external values change (e.g. presets)
  const updateMapPosition = (lat: number, lng: number) => {
    if (!mapInstanceRef.current || !markerRef.current || !circleRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    mapInstanceRef.current.setView([lat, lng], 16);
    markerRef.current.setLatLng([lat, lng]);
    circleRef.current.setLatLng([lat, lng]);
  };

  // Preset Handler
  const handlePresetSelect = (preset: typeof PRESETS[0]) => {
    onChange({
      location_name: preset.name,
      latitude: preset.latitude,
      longitude: preset.longitude,
      radius_meters: preset.radius,
    });
    updateMapPosition(preset.latitude, preset.longitude);
  };

  // Search Address handler via Nominatim OpenStreetMap API
  const handleSearch = async (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setGpsError(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=5&countrycodes=id`
      );
      const data = await res.json();
      setSearchResults(data);
      setShowDropdown(true);
    } catch (err) {
      console.error("Gagal melakukan pencarian:", err);
    } finally {
      setIsSearching(false);
    }
  };

  // Select search result
  const handleSearchResultClick = (result: any) => {
    const lat = parseFloat(result.lat);
    const lon = parseFloat(result.lon);
    const name = result.display_name.split(",")[0] || searchQuery;

    onChange({
      ...value,
      location_name: name,
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lon.toFixed(6)),
    });
    updateMapPosition(lat, lon);
    setShowDropdown(false);
    setSearchQuery(name);
  };

  // GPS / Geolocation Handler
  const handleGetCurrentLocation = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError("Geolocation tidak didukung oleh browser Anda.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        onChange({
          ...value,
          location_name: value.location_name || "Lokasi Saya",
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
        });
        updateMapPosition(lat, lng);
      },
      (err) => {
        console.error("Geolocation error:", err);
        setGpsError("Izin lokasi ditolak. Silakan pilih lokasi dari peta.");
      }
    );
  };

  return (
    <div className="space-y-4 font-sans">
      {/* 1. Header/Titles */}
      <div>
        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
          Pilih Lokasi Kegiatan
        </label>
        <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
          Klik peta, geser pin, atau cari alamat untuk menentukan koordinat kegiatan resmi.
        </p>
      </div>

      {/* 2. Nominatim Search bar */}
      <div className="relative flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Cari lokasi kegiatan..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                handleSearch(e);
              }
            }}
            className="w-full p-2.5 pl-8.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-navy/20"
          />
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3.5" />
        </div>
        <button
          type="button"
          onClick={handleSearch}
          disabled={isSearching}
          className="px-4 py-2.5 bg-primary-navy hover:bg-primary-navy/90 text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer transition-all active:scale-95 disabled:opacity-50"
        >
          {isSearching ? "Mencari..." : "Cari"}
        </button>

        {/* Search Autocomplete Dropdown */}
        {showDropdown && searchResults.length > 0 && (
          <div className="absolute left-0 right-0 mt-12 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto z-[100] animate-[fadeIn_0.15s_ease-out]">
            {searchResults.map((r, i) => (
              <button
                type="button"
                key={i}
                onClick={() => handleSearchResultClick(r)}
                className="w-full text-left p-3 hover:bg-slate-50 border-b border-slate-100 last:border-b-0 text-xs font-semibold text-slate-700 cursor-pointer flex items-start gap-2"
              >
                <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
                <span className="truncate">{r.display_name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3. Preset Quick Buttons */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-[10px] font-bold text-slate-450 uppercase mr-1">Presets:</span>
        {PRESETS.map((p) => (
          <button
            type="button"
            key={p.name}
            onClick={() => handlePresetSelect(p)}
            className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg border cursor-pointer transition-all active:scale-95 ${
              value.location_name === p.name
                ? "bg-gold-accent/15 border-gold-accent text-gold-accent-dark"
                : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {p.name.replace(" Al-Karim", "")}
          </button>
        ))}
        <button
          type="button"
          onClick={handleGetCurrentLocation}
          className="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-[10px] font-bold uppercase rounded-lg cursor-pointer transition-all active:scale-95"
        >
          <Navigation className="w-3 h-3 text-gold-accent" />
          <span>Lokasi Saya</span>
        </button>
      </div>

      {gpsError && (
        <div className="p-2.5 bg-amber-50 border border-amber-100 rounded-xl text-[10px] text-amber-700 flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 text-amber-600" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* 4. Map Container */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-inner bg-slate-50">
        {!isLeafletLoaded && (
          <div className="h-[300px] md:h-[360px] flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-8 h-8 text-primary-navy animate-spin" />
            <span className="text-xs text-slate-400 font-bold">Memuat Peta Lokasi...</span>
          </div>
        )}
        <div
          ref={containerRef}
          className="h-[300px] md:h-[360px] w-full"
          style={{ visibility: isLeafletLoaded ? "visible" : "hidden" }}
        />
      </div>

      {/* 5. Coordinate previews */}
      <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-100 rounded-xl p-3 text-[10px] font-mono text-slate-450 font-bold uppercase">
        <div>Latitude: <span className="text-slate-700 font-semibold">{value.latitude || "-"}</span></div>
        <div>Longitude: <span className="text-slate-700 font-semibold">{value.longitude || "-"}</span></div>
      </div>
    </div>
  );
}

// Inline Loader Mock Helper
function Loader2({ className }: { className?: string }) {
  return (
    <svg
      className={`${className || ""}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}
