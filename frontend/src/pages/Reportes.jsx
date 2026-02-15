import React, { useEffect, useState } from "react";
import client from "../api/client";

export default function Reportes() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDashboard();
  }, []);

  async function fetchDashboard() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await client.get("/reportes/dashboard");
      setDashboard(data || {});
    } catch (err) {
      setError(err?.response?.data?.error || err?.response?.data?.message || "Error al cargar reportes");
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <div>Cargando reportes...</div>;
  if (error) return <div className="text-red-600">Error: {error}</div>;

  const hoy = dashboard?.hoy || {};
  const mes = dashboard?.mes || {};

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Reportes</h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-white rounded shadow">
          <div className="text-sm text-gray-500">Ventas hoy</div>
          <div className="text-2xl font-bold">{hoy.total ?? 0}</div>
          <div className="text-sm text-gray-600">Ganancia: {hoy.ganancia ?? 0}</div>
        </div>

        <div className="p-4 bg-white rounded shadow">
          <div className="text-sm text-gray-500">Ventas mes</div>
          <div className="text-2xl font-bold">{mes.total ?? 0}</div>
          <div className="text-sm text-gray-600">Ganancia: {mes.ganancia ?? 0}</div>
        </div>

        <div className="p-4 bg-white rounded shadow">
          <div className="text-sm text-gray-500">Cajas abiertas</div>
          <div className="text-2xl font-bold">{dashboard?.cajasAbiertas ?? 0}</div>
        </div>
      </div>

      <div className="mt-6">
        <h3 className="font-semibold mb-2">Top productos (hoy)</h3>
        {Array.isArray(dashboard.productos_top_hoy) && dashboard.productos_top_hoy.length > 0 ? (
          <ul className="space-y-2">
            {dashboard.productos_top_hoy.map((p, i) => (
              <li key={i} className="p-3 bg-white rounded shadow-sm">
                <div className="font-medium">{p.nombre_producto}</div>
                <div className="text-sm text-gray-600">Vendidos: {p.cantidad}</div>
              </li>
            ))}
          </ul>
        ) : (
          <div>No hay datos de productos vendidos hoy.</div>
        )}
      </div>
    </div>
  );
}