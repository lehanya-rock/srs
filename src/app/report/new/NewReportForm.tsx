"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Subcategory {
  id: number;
  parentCategory: string;
  subcategoryName: string;
}

interface NewReportFormProps {
  subcategories: Subcategory[];
  user: {
    id: string;
    name: string | null;
    email: string | null;
  };
}

interface Item {
  subcategoryId: number;
  subcategoryName: string;
  specificDescription: string;
  requestedQuantity: number;
}

export default function NewReportForm({ subcategories, user }: NewReportFormProps) {
  const router = useRouter();
  const [category, setCategory] = useState("supplies");
  const [description, setDescription] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  
  // GPS states
  const [longitude, setLongitude] = useState<string>("");
  const [latitude, setLatitude] = useState<string>("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState("");

  // Items states
  const [items, setItems] = useState<Item[]>([]);
  const [selectedSubcatId, setSelectedSubcatId] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemQuantity, setItemQuantity] = useState(1);

  // Submission states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Filter subcategories based on chosen category
  const filteredSubcats = subcategories.filter(
    (sub) => sub.parentCategory === category
  );

  // Set default selected subcategory when category changes
  useEffect(() => {
    if (filteredSubcats.length > 0) {
      setSelectedSubcatId(String(filteredSubcats[0].id));
    } else {
      setSelectedSubcatId("");
    }
  }, [category]);

  // Capture GPS using browser geolocation
  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus("⚠️ Geolocalización no soportada por tu navegador.");
      return;
    }

    setGpsLoading(true);
    setGpsStatus("Obteniendo ubicación...");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(6);
        const lon = position.coords.longitude.toFixed(6);
        setLatitude(lat);
        setLongitude(lon);
        setGpsLoading(false);
        setGpsStatus(`🟢 Ubicación obtenida con éxito.`);
      },
      (err) => {
        console.error("Geolocation error:", err);
        setGpsLoading(false);
        setGpsStatus("⚠️ Error al obtener ubicación. Ingrésala manualmente.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubcatId) return;

    const subcat = subcategories.find((s) => s.id === parseInt(selectedSubcatId));
    if (!subcat) return;

    // Check if subcategory already added
    if (items.some((i) => i.subcategoryId === subcat.id)) {
      setError("Esta subcategoría ya ha sido agregada. Edítala o elimínala.");
      return;
    }

    const newItem: Item = {
      subcategoryId: subcat.id,
      subcategoryName: subcat.subcategoryName,
      specificDescription: itemDescription,
      requestedQuantity: Math.max(1, itemQuantity),
    };

    setItems((prev) => [...prev, newItem]);
    setItemDescription("");
    setItemQuantity(1);
    setError("");
  };

  const handleRemoveItem = (subcatId: number) => {
    setItems((prev) => prev.filter((item) => item.subcategoryId !== subcatId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!latitude || !longitude) {
      setError("Debes indicar las coordenadas GPS de la ubicación.");
      return;
    }

    if (items.length === 0) {
      setError("Debes agregar al menos un ítem o necesidad específica.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          description,
          contactPhone,
          longitude: parseFloat(longitude),
          latitude: parseFloat(latitude),
          items: items.map((i) => ({
            subcategoryId: i.subcategoryId,
            specificDescription: i.specificDescription,
            requestedQuantity: i.requestedQuantity,
          })),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Error al enviar el reporte.");
      }

      setSuccess("¡Reporte de emergencia registrado exitosamente!");
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1500);
    } catch (err: any) {
      setError(err.message || "Error al conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans relative">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-indigo-950/20 via-slate-950 to-slate-950 pointer-events-none" />

      {/* Header */}
      <header className="relative border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md px-6 py-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-lg tracking-wider text-white shadow-lg shadow-indigo-500/25"
          >
            SRS
          </Link>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
              Crear Reporte
            </h1>
            <p className="text-xs text-slate-400">Registrar Nueva Emergencia o Necesidad</p>
          </div>
        </div>

        <Link
          href="/"
          className="px-3.5 py-1.5 border border-slate-800 hover:border-slate-700 bg-slate-900/40 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition-all"
        >
          Cancelar
        </Link>
      </header>

      {/* Form Container */}
      <main className="relative flex-1 max-w-4xl w-full mx-auto p-6 md:p-8 grid grid-cols-1 lg:grid-cols-5 gap-8 z-10">
        
        {/* Main form details */}
        <div className="lg:col-span-3 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6 bg-slate-900/40 border border-slate-800 p-6 rounded-2xl shadow-xl">
            {error && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm rounded-xl p-4 flex items-start gap-2">
                <span className="text-base">⚠️</span>
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm rounded-xl p-4 flex items-start gap-2">
                <span className="text-base">✨</span>
                <span>{success}</span>
              </div>
            )}

            {/* Category Select */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Categoría Principal
              </label>
              <select
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-slate-100 text-sm transition-all outline-none cursor-pointer"
              >
                <option value="supplies">📦 Suministros y Logística</option>
                <option value="rescue">🚨 Rescate y Emergencia</option>
                <option value="staff">🦺 Personal y Voluntariado</option>
              </select>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Descripción General
              </label>
              <textarea
                name="description"
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe a grandes rasgos la situación o necesidad en este punto..."
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-slate-100 text-sm transition-all outline-none resize-none"
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Teléfono de Contacto (Opcional)
              </label>
              <input
                type="tel"
                name="contactPhone"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Ej. +58 412 1234567"
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-slate-100 text-sm transition-all outline-none"
              />
            </div>

            {/* Geolocator Block */}
            <div className="border-t border-slate-800 pt-6">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Ubicación del Reporte (GPS WGS84)
              </label>
              
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleGetLocation}
                    disabled={gpsLoading}
                    className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 active:scale-95 rounded-lg text-xs font-semibold text-white transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {gpsLoading ? "Obteniendo..." : "📍 Usar mi GPS Actual"}
                  </button>
                  
                  <span className="text-[11px] font-medium text-slate-400">
                    {gpsStatus || "Coordenadas requeridas"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                      Latitud
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                      placeholder="Ej. 10.4880"
                      className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-lg px-3 py-2 text-slate-200 text-xs transition-all outline-none"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                      Longitud
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                      placeholder="Ej. -66.9030"
                      className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-lg px-3 py-2 text-slate-200 text-xs transition-all outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="border-t border-slate-800 pt-6">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-lg text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-slate-950 transition-all cursor-pointer disabled:opacity-50"
              >
                {loading ? "Registrando Reporte..." : "Registrar Reporte de Emergencia"}
              </button>
            </div>
          </form>
        </div>

        {/* Dynamic Items Manager */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-900/20 border border-slate-800 p-6 rounded-2xl shadow-xl flex flex-col gap-6">
            <div>
              <h2 className="text-lg font-bold text-white">📋 Ítems Requeridos ({items.length})</h2>
              <p className="text-xs text-slate-400 mt-1">
                Agrega los suministros, personal o servicios necesarios para este punto de emergencia.
              </p>
            </div>

            {/* Items list */}
            {items.length > 0 ? (
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {items.map((item) => (
                  <div
                    key={item.subcategoryId}
                    className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between"
                  >
                    <div className="min-w-0 flex-1 pr-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-slate-200 truncate">
                          {item.subcategoryName}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-500/15 text-indigo-400">
                          x{item.requestedQuantity}
                        </span>
                      </div>
                      {item.specificDescription && (
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {item.specificDescription}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.subcategoryId)}
                      className="text-xs text-rose-500 hover:text-rose-400 transition-colors p-1"
                      title="Eliminar ítem"
                    >
                      🗑️
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 border border-dashed border-slate-800 rounded-xl bg-slate-950/20 text-xs text-slate-500">
                Ningún ítem agregado aún. Completa el formulario de abajo para sumar necesidades.
              </div>
            )}

            {/* Add Item Form */}
            <div className="border-t border-slate-800/80 pt-6">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-3">
                Agregar Necesidad
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                    Subcategoría
                  </label>
                  <select
                    value={selectedSubcatId}
                    onChange={(e) => setSelectedSubcatId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-lg px-3 py-2 text-slate-200 text-xs transition-all outline-none cursor-pointer"
                  >
                    {filteredSubcats.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.subcategoryName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                      Detalle Específico
                    </label>
                    <input
                      type="text"
                      value={itemDescription}
                      onChange={(e) => setItemDescription(e.target.value)}
                      placeholder="Ej. Tipo O negativo"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-lg px-3 py-2 text-slate-200 text-xs transition-all outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-500 uppercase tracking-wider mb-1">
                      Cant.
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={itemQuantity}
                      onChange={(e) => setItemQuantity(parseInt(e.target.value) || 1)}
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-lg px-3 py-2 text-slate-200 text-xs transition-all outline-none"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddItem}
                  className="w-full py-2 border border-slate-800 hover:border-slate-700 bg-slate-950 hover:bg-slate-900 rounded-lg text-xs font-semibold text-slate-200 hover:text-white transition-all cursor-pointer"
                >
                  ➕ Sumar Necesidad
                </button>
              </div>
            </div>
          </div>
        </div>

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-600">
        <p>© 2026 SRS - Sistema de Gestión de Donaciones y Rescate Autónomo.</p>
      </footer>
    </div>
  );
}
