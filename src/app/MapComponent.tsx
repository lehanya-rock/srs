"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface Item {
  id: string;
  subcategoryId: number;
  subcategoryName: string;
  specificDescription: string;
  requestedQuantity: number;
  status: string;
  volunteerId: string | null;
  volunteerName: string | null;
}

interface Report {
  id: string;
  userId: string;
  category: string;
  description: string;
  contactPhone: string | null;
  confidence: string;
  status: string;
  createdAt: string;
  longitude: number;
  latitude: number;
  userName: string | null;
  companyName: string | null;
  isCompany: boolean;
  items: Item[];
}

interface MapComponentProps {
  reports: Report[];
  selectedReportId: string | null;
  onAdoptItem: (itemId: string) => void;
  onResolveItem: (itemId: string) => void;
  onReleaseItem: (itemId: string) => void;
  currentUserId?: string | null;
  viewMode: "split" | "map" | "list";
}

export default function MapComponent({
  reports,
  selectedReportId,
  onAdoptItem,
  onResolveItem,
  onReleaseItem,
  currentUserId,
  viewMode,
}: MapComponentProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});

  // Refs for tracking user panning and programmatic movement
  const isProgrammaticRef = useRef(false);
  const userHasPannedRef = useRef(false);
  const hasFitBoundsRef = useRef(false);
  const lastSelectedReportIdRef = useRef<string | null>(null);

  // Recalculate Leaflet dimensions at multiple intervals to handle CSS animations fluidly
  useEffect(() => {
    if (!mapRef.current) return;
    
    const intervals = [20, 100, 250, 450, 700];
    const timers = intervals.map((delay) =>
      setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }, delay)
    );

    return () => timers.forEach(clearTimeout);
  }, [viewMode]);

  // 1. Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Center of map: Venezuela / Caracas default (approx 10.4880, -66.9030) or center of reports
    const defaultCenter: L.LatLngExpression = [10.4880, -66.9030];
    let initialZoom = 12;

    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: initialZoom,
      zoomControl: false,
    });

    // Dark styled tiles using CartoDB Dark Matter
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 20,
      }
    ).addTo(map);

    L.control.zoom({ position: "bottomright" }).addTo(map);

    const handleMoveStart = () => {
      if (isProgrammaticRef.current) {
        isProgrammaticRef.current = false;
      } else {
        userHasPannedRef.current = true;
      }
    };
    map.on("movestart", handleMoveStart);

    mapRef.current = map;

    return () => {
      if (mapRef.current) {
        mapRef.current.off("movestart", handleMoveStart);
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // 2. Update markers when reports list changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear existing markers
    Object.values(markersRef.current).forEach((marker) => marker.remove());
    markersRef.current = {};

    if (reports.length === 0) return;

    // Custom icons according to confidence level
    const icons: Record<string, L.DivIcon> = {
      high: L.divIcon({
        className: "custom-marker-high",
        html: `
          <div class="relative flex items-center justify-center w-8 h-8">
            <div class="absolute w-8 h-8 bg-rose-500 rounded-full animate-ping opacity-60"></div>
            <div class="absolute w-5 h-5 bg-rose-600/30 rounded-full"></div>
            <div class="relative w-3 h-3 bg-rose-500 rounded-full border-2 border-white shadow"></div>
          </div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      }),
      medium: L.divIcon({
        className: "custom-marker-medium",
        html: `
          <div class="relative flex items-center justify-center w-8 h-8">
            <div class="absolute w-6 h-6 bg-amber-500 rounded-full animate-pulse opacity-40"></div>
            <div class="relative w-3 h-3 bg-amber-500 rounded-full border-2 border-white shadow"></div>
          </div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      }),
      low: L.divIcon({
        className: "custom-marker-low",
        html: `
          <div class="relative flex items-center justify-center w-8 h-8">
            <div class="relative w-3 h-3 bg-yellow-400 rounded-full border-2 border-white shadow opacity-85"></div>
          </div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      }),
    };

    reports.forEach((report) => {
      const icon = icons[report.confidence] || icons.low;
      const marker = L.marker([report.latitude, report.longitude], { icon }).addTo(map);

      // Create Custom HTML Popup
      const itemsHtml = report.items
        .map((item) => {
          let badgeHtml = "";
          let actionButtonHtml = "";

          if (item.status === "active") {
            badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">Requerido</span>`;
            if (currentUserId) {
              actionButtonHtml = `<button class="adopt-btn px-2 py-0.5 bg-indigo-500 text-white rounded text-[10px] font-semibold hover:bg-indigo-600 transition-colors cursor-pointer" data-id="${item.id}">Adoptar</button>`;
            } else {
              actionButtonHtml = `<span class="text-[10px] text-slate-500">Ingresa para ayudar</span>`;
            }
          } else if (item.status === "on_the_way") {
            const isMine = item.volunteerId === currentUserId;
            badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">En camino</span>`;
            
            if (isMine) {
              actionButtonHtml = `
                <div class="flex gap-1.5">
                  <button class="resolve-btn px-2 py-0.5 bg-emerald-500 text-white rounded text-[10px] font-semibold hover:bg-emerald-600 transition-colors cursor-pointer" data-id="${item.id}">Entregado</button>
                  <button class="release-btn px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded text-[10px] font-semibold hover:bg-slate-700 transition-colors cursor-pointer" data-id="${item.id}">Liberar</button>
                </div>`;
            } else {
              actionButtonHtml = `<span class="text-[10px] text-slate-400 italic">Por: ${item.volunteerName || "Voluntario"}</span>`;
            }
          } else {
            badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Resuelto</span>`;
          }

          return `
            <div class="flex items-center justify-between gap-3 py-1.5 border-b border-slate-800/80 last:border-b-0">
              <div>
                <span class="font-bold text-xs text-slate-200">${item.subcategoryName}</span>
                <span class="text-[10px] text-slate-500">x${item.requestedQuantity}</span>
                ${item.specificDescription ? `<p class="text-[9px] text-slate-400 mt-0.5">${item.specificDescription}</p>` : ""}
              </div>
              <div>
                ${actionButtonHtml || badgeHtml}
              </div>
            </div>`;
        })
        .join("");

      const categories: Record<string, string> = {
        supplies: "📦 Suministros",
        rescue: "🚨 Rescate",
        staff: "🦺 Personal",
      };

      const popupContent = document.createElement("div");
      popupContent.className = "p-1 text-slate-100 font-sans w-[280px] bg-slate-950 border border-slate-800 rounded-xl";
      popupContent.innerHTML = `
        <div class="mb-3">
          <div class="flex items-center justify-between mb-1.5">
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">${categories[report.category] || report.category}</span>
            <span class="px-2 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider ${
              report.confidence === "high"
                ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                : report.confidence === "medium"
                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                : "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"
            }">Confianza ${report.confidence === "high" ? "Alta" : report.confidence === "medium" ? "Media" : "Baja"}</span>
          </div>
          <p class="text-xs text-slate-200 font-medium leading-relaxed">${report.description}</p>
          <div class="mt-2 flex flex-col gap-0.5 text-[9px] text-slate-500">
            <span>Reportado por: <strong>${report.companyName || report.userName || "Anónimo"}</strong></span>
            ${report.contactPhone ? `<span>Contacto: <strong>${report.contactPhone}</strong></span>` : ""}
          </div>
        </div>
        <div class="border-t border-slate-800/80 pt-2">
          <h4 class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Necesidades específicas</h4>
          <div class="max-h-[150px] overflow-y-auto pr-1">
            ${itemsHtml}
          </div>
        </div>
      `;

      // Set up click handlers on popup DOM structure dynamically
      popupContent.addEventListener("click", (e) => {
        const target = e.target as HTMLElement;
        const itemId = target.getAttribute("data-id");
        if (!itemId) return;

        if (target.classList.contains("adopt-btn")) {
          onAdoptItem(itemId);
          marker.closePopup();
        } else if (target.classList.contains("resolve-btn")) {
          onResolveItem(itemId);
          marker.closePopup();
        } else if (target.classList.contains("release-btn")) {
          onReleaseItem(itemId);
          marker.closePopup();
        }
      });

      marker.bindPopup(popupContent, {
        className: "custom-leaflet-popup",
        maxWidth: 300,
      });

      markersRef.current[report.id] = marker;
    });

    // Handle map camera and popups on updates
    if (selectedReportId) {
      const selectedMarker = markersRef.current[selectedReportId];
      if (selectedMarker) {
        // Re-open the popup on the newly recreated marker
        selectedMarker.openPopup();
        
        // If the user hasn't panned, we can also ensure it stays centered
        if (!userHasPannedRef.current) {
          isProgrammaticRef.current = true;
          map.setView(selectedMarker.getLatLng(), 16);
        }
      }
    } else {
      // Auto fit bounds ONLY if we haven't done it yet
      if (reports.length > 0 && !hasFitBoundsRef.current) {
        const group = L.featureGroup(Object.values(markersRef.current));
        isProgrammaticRef.current = true;
        map.fitBounds(group.getBounds().pad(0.1));
        hasFitBoundsRef.current = true;
      }
    }
  }, [reports, currentUserId, selectedReportId]);

  // 3. Zoom / Center selected report
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedReportId) {
      if (!selectedReportId) {
        userHasPannedRef.current = false;
        lastSelectedReportIdRef.current = null;
      }
      return;
    }

    // Reset userHasPannedRef since a new report was selected by the user
    userHasPannedRef.current = false;
    lastSelectedReportIdRef.current = selectedReportId;

    const marker = markersRef.current[selectedReportId];
    if (marker) {
      isProgrammaticRef.current = true;
      map.setView(marker.getLatLng(), 16);
      marker.openPopup();
    }
  }, [selectedReportId]);

  return <div ref={mapContainerRef} className="w-full h-full rounded-2xl z-0" />;
}
