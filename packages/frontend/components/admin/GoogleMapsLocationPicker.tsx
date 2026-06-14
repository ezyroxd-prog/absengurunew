"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin, Search, Navigation, AlertCircle } from "lucide-react";
import { isCoordinateInsideLampung, AL_KARIM_PRESETS, LAMPUNG_BOUNDS, LAMPUNG_CENTER } from "../../utils/locationValidation";

interface LocationValue {
  location_name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
}

interface GoogleMapsLocationPickerProps {
  value: LocationValue;
  onChange: (val: LocationValue) => void;
}

export default function GoogleMapsLocationPicker({ value, onChange }: GoogleMapsLocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const circleRef = useRef<any>(null);
  const autocompleteRef = useRef<any>(null);

  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState(value.location_name || "");
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;

  // Sync searchQuery with value.location_name
  useEffect(() => {
    if (value.location_name) {
      setSearchQuery(value.location_name);
    }
  }, [value.location_name]);

  // Load Google Maps Script
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!apiKey) {
      setLoadError("Google Maps API key belum dikonfigurasi.");
      return;
    }

    const scriptId = "google-maps-script";
    let script = document.getElementById(scriptId) as HTMLScriptElement;

    const initializeLoader = () => {
      if ((window as any).google) {
        setIsLoaded(true);
      } else {
        setLoadError("Google Maps gagal dimuat.");
      }
    };

    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
      script.async = true;
      script.defer = true;
      script.onload = initializeLoader;
      script.onerror = () => {
        setLoadError("Google Maps gagal dimuat. Periksa koneksi internet Anda atau konfigurasi API Key.");
      };
      document.head.appendChild(script);
    } else {
      // Script script already exists in document
      if ((window as any).google) {
        setIsLoaded(true);
      } else {
        // Wait for it to load
        script.addEventListener("load", initializeLoader);
      }
    }

    return () => {
      if (script) {
        script.removeEventListener("load", initializeLoader);
      }
    };
  }, [apiKey]);

  // Initializing Google Map
  useEffect(() => {
    if (!isLoaded || !mapContainerRef.current) return;
    const google = (window as any).google;
    if (!google) return;

    const initialLat = value.latitude || -5.398327;
    const initialLng = value.longitude || 105.191661;
    const hasInitialCoords = !!value.latitude && !!value.longitude;

    // Validate coordinates
    const isValid = isCoordinateInsideLampung(initialLat, initialLng);
    if (!isValid && hasInitialCoords) {
      setValidationError("Lokasi terpilih berada di luar wilayah Lampung!");
    } else {
      setValidationError(null);
    }

    // Broad bounding box to ensure map can view TK Al-Karim preset (Tangerang)
    // while keeping Lampung focused by default
    const mapOptions = {
      center: { lat: initialLat, lng: initialLng },
      zoom: hasInitialCoords ? 15 : 12,
      restriction: {
        latLngBounds: {
          south: -7.0,
          west: 102.0,
          north: -3.0,
          east: 108.0
        },
        strictBounds: false
      },
      mapTypeControl: true,
      streetViewControl: false,
      fullscreenControl: true
    };

    const map = new google.maps.Map(mapContainerRef.current, mapOptions);
    mapRef.current = map;

    // Create Draggable Marker
    const marker = new google.maps.Marker({
      position: { lat: initialLat, lng: initialLng },
      map: map,
      draggable: true,
      title: value.location_name || "Lokasi Kegiatan"
    });
    markerRef.current = marker;

    // Create Circle Radius overlay
    const circle = new google.maps.Circle({
      map: map,
      center: { lat: initialLat, lng: initialLng },
      radius: value.radius_meters || 100,
      fillColor: "#D4AF37", // Gold accent
      fillOpacity: 0.15,
      strokeColor: "#D4AF37",
      strokeOpacity: 0.8,
      strokeWeight: 2
    });
    circleRef.current = circle;

    // Autocomplete Places API Setup
    if (searchInputRef.current) {
      const autocompleteOptions = {
        componentRestrictions: { country: "id" },
        bounds: new google.maps.LatLngBounds(
          { lat: LAMPUNG_BOUNDS.south, lng: LAMPUNG_BOUNDS.west },
          { lat: LAMPUNG_BOUNDS.north, lng: LAMPUNG_BOUNDS.east }
        ),
        strictBounds: true,
        fields: ["geometry", "formatted_address", "name"]
      };

      const autocomplete = new google.maps.places.Autocomplete(
        searchInputRef.current,
        autocompleteOptions
      );
      autocompleteRef.current = autocomplete;

      // Event listener when autocomplete place is selected
      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace();
        if (!place.geometry || !place.geometry.location) return;

        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();
        const name = place.name || place.formatted_address || searchInputRef.current?.value || "";

        // Check if inside Lampung
        if (!isCoordinateInsideLampung(lat, lng)) {
          setValidationError("Lokasi harus berada di wilayah Lampung.");
          alert("Lokasi harus berada di wilayah Lampung.");
          return;
        }

        setValidationError(null);
        setSearchQuery(name);

        onChange({
          ...value,
          location_name: name,
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6))
        });

        // Reposition Map & Marker
        map.setCenter({ lat, lng });
        map.setZoom(15);
        marker.setPosition({ lat, lng });
        circle.setCenter({ lat, lng });
      });
    }

    // Marker drag end listener
    marker.addListener("dragend", () => {
      const pos = marker.getPosition();
      const lat = pos.lat();
      const lng = pos.lng();

      if (!isCoordinateInsideLampung(lat, lng)) {
        setValidationError("Lokasi harus berada di wilayah Lampung.");
        // Revert marker to previous coordinate to enforce Lampung validation
        marker.setPosition({ lat: value.latitude, lng: value.longitude });
        alert("Lokasi harus berada di wilayah Lampung.");
        return;
      }

      setValidationError(null);
      circle.setCenter({ lat, lng });

      onChange({
        ...value,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6))
      });
    });

    // Map click listener
    map.addListener("click", (e: any) => {
      const lat = e.latLng.lat();
      const lng = e.latLng.lng();

      if (!isCoordinateInsideLampung(lat, lng)) {
        setValidationError("Lokasi harus berada di wilayah Lampung.");
        alert("Lokasi harus berada di wilayah Lampung.");
        return;
      }

      setValidationError(null);
      marker.setPosition({ lat, lng });
      circle.setCenter({ lat, lng });

      onChange({
        ...value,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6))
      });
    });

  }, [isLoaded]);

  // Synchronize Circle Radius size
  useEffect(() => {
    if (circleRef.current) {
      circleRef.current.setRadius(value.radius_meters || 100);
    }
  }, [value.radius_meters]);

  // Trigger when coordinates updated manually or presets clicked
  const updateMapPosition = (lat: number, lng: number, name: string) => {
    if (!mapRef.current || !markerRef.current || !circleRef.current) return;
    mapRef.current.setCenter({ lat, lng });
    mapRef.current.setZoom(16);
    markerRef.current.setPosition({ lat, lng });
    circleRef.current.setCenter({ lat, lng });
    setSearchQuery(name);
    setValidationError(null);
  };

  // Preset Selection
  const handlePresetSelect = (preset: typeof AL_KARIM_PRESETS[0]) => {
    onChange({
      location_name: preset.name,
      latitude: preset.latitude,
      longitude: preset.longitude,
      radius_meters: 100
    });
    updateMapPosition(preset.latitude, preset.longitude, preset.name);
  };

  // Geolocation Handler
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

        if (!isCoordinateInsideLampung(lat, lng)) {
          setGpsError("Lokasi Anda berada di luar Lampung dan tidak dapat digunakan.");
          alert("Lokasi Anda berada di luar Lampung dan tidak dapat digunakan.");
          return;
        }

        const name = "Lokasi Saya";
        onChange({
          ...value,
          location_name: name,
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6))
        });
        updateMapPosition(lat, lng, name);
      },
      (err) => {
        console.error("Geolocation error:", err);
        setGpsError("Izin lokasi ditolak. Silakan pilih lokasi dari peta.");
      }
    );
  };

  // Prevent parent form submission on hitting enter inside Google Places search input
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // If loading error occurs or api key is missing, show manual fallback inputs
  if (loadError) {
    return (
      <div className="space-y-4 font-sans border border-rose-200 bg-rose-50/50 p-4 rounded-2xl">
        <div className="flex items-start gap-2 text-xs text-rose-700 font-semibold">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Google Maps Gagal Dimuat</p>
            <p>{loadError}</p>
            <p className="text-[10px] text-rose-550 font-normal">Gunakan preset lokasi atau ketik koordinat secara manual di bagian bawah.</p>
          </div>
        </div>

        {/* Fallback Preset buttons */}
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-[10px] font-bold text-slate-450 uppercase mr-1">Presets:</span>
          {AL_KARIM_PRESETS.map((p) => (
            <button
              type="button"
              key={p.name}
              onClick={() => {
                onChange({
                  location_name: p.name,
                  latitude: p.latitude,
                  longitude: p.longitude,
                  radius_meters: 100
                });
                setSearchQuery(p.name);
              }}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg border cursor-pointer transition-all active:scale-95 ${
                value.location_name === p.name
                  ? "bg-gold-accent/15 border-gold-accent text-gold-accent-dark"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {p.name.replace(" Al-Karim", "")}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 font-sans">
      {/* Header Info */}
      <div>
        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
          Pilih Lokasi Kegiatan
        </label>
        <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
          Cari alamat, klik peta, atau geser pin di Lampung untuk menentukan koordinat kegiatan resmi.
        </p>
      </div>

      {/* Search Input bar */}
      <div className="relative flex gap-2">
        <div className="relative flex-1">
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Cari lokasi di Lampung..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            className="w-full p-2.5 pl-8.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-navy/20"
          />
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3.5" />
        </div>
      </div>

      {/* Preset Quick Buttons */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-[10px] font-bold text-slate-450 uppercase mr-1">Presets:</span>
        {AL_KARIM_PRESETS.map((p) => (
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

      {/* GPS Error Alerts */}
      {gpsError && (
        <div className="p-2.5 bg-amber-50 border border-amber-100 rounded-xl text-[10px] text-amber-700 flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* Coordinates Validation Error */}
      {validationError && (
        <div className="p-2.5 bg-rose-50 border border-rose-100 rounded-xl text-[10px] text-rose-700 flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span className="font-bold">{validationError}</span>
        </div>
      )}

      {/* Google Maps Container */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-inner bg-slate-50">
        {!isLoaded && (
          <div className="h-[300px] md:h-[360px] flex flex-col items-center justify-center gap-2">
            <div className="w-8 h-8 border-4 border-slate-200 border-t-primary-navy rounded-full animate-spin" />
            <span className="text-xs text-slate-400 font-bold">Memuat Peta Google Maps...</span>
          </div>
        )}
        <div
          ref={mapContainerRef}
          className="h-[300px] md:h-[360px] w-full"
          style={{ display: isLoaded ? "block" : "none" }}
        />
      </div>

      {/* Coordinate Preview Panel */}
      <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-100 rounded-xl p-3 text-[10px] font-mono text-slate-450 font-bold uppercase">
        <div>Latitude: <span className="text-slate-700 font-semibold">{value.latitude || "-"}</span></div>
        <div>Longitude: <span className="text-slate-700 font-semibold">{value.longitude || "-"}</span></div>
      </div>
    </div>
  );
}
