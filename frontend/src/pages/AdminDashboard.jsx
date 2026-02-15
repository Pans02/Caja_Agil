import React, { useEffect, useState } from 'react';
import { TrendingUp, DollarSign, ShoppingBag, AlertCircle, RefreshCw, BarChart } from 'lucide-react';
import client from '../api/client';

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    obtenerDashboard();
  }, []);

  const obtenerDashboard = async () => {
    try {
      setCargando(true);
      setError(null);
      const response = await client.get('/reportes/dashboard');
      console.log('Dashboard response:', response.data);
      setDashboard(response.data);
    } catch (error) {
      console.error('Error obteniendo dashboard:', error);
      setError(error.response?.data?.error || error.message || 'Error al cargar datos');
    } finally {
      setCargando(false);
    }
  };

  if (cargando) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Cargando dashboard...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border-l-4 border-red-600 p-4 rounded">
          <div className="flex items-center gap-3">
            <AlertCircle className="text-red-600" size={24} />
            <div>
              <p className="font-semibold text-red-800">Error al cargar Dashboard</p>
              <p className="text-sm text-red-700">{error}</p>
              <button
                onClick={obtenerDashboard}
                className="mt-2 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition flex items-center gap-2"
              >
                <RefreshCw size={18} />
                Reintentar
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="p-6">
        <div className="bg-blue-50 border-l-4 border-blue-600 p-4 rounded">
          <p className="text-blue-800">Sin datos disponibles aún</p>
        </div>
      </div>
    );
  }

  const hoy = dashboard.hoy || { total: 0, ganancia: 0, ventas: 0 };
  const mes = dashboard.mes || { ganancia: 0 };
  const alertas = dashboard.alertas || { productos_stock_bajo: 0 };
  const productosTop = dashboard.productos_top_hoy || [];
  const cajaActual = dashboard.caja_actual || {};

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold text-gray-800">Dashboard Administrativo</h1>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Ventas Hoy</p>
              <p className="text-2xl font-bold text-gray-800">${(hoy.total || 0).toLocaleString()}</p>
            </div>
            <DollarSign className="text-blue-600" size={32} />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Ganancia Hoy</p>
              <p className="text-2xl font-bold text-green-600">${(hoy.ganancia || 0).toLocaleString()}</p>
            </div>
            <TrendingUp className="text-green-600" size={32} />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Transacciones</p>
              <p className="text-2xl font-bold text-gray-800">{hoy.ventas || 0}</p>
            </div>
            <ShoppingBag className="text-purple-600" size={32} />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Ganancia Mes</p>
              <p className="text-2xl font-bold text-blue-600">${(mes.ganancia || 0).toLocaleString()}</p>
            </div>
            <BarChart className="text-blue-600" size={32} />
          </div>
        </div>
      </div>

      {/* Alertas */}
      {alertas.productos_stock_bajo > 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-600 p-4 rounded">
          <div className="flex items-center gap-3">
            <AlertCircle className="text-yellow-600" size={24} />
            <div>
              <p className="font-semibold text-yellow-800">{alertas.productos_stock_bajo} productos con stock bajo</p>
              <p className="text-sm text-yellow-700">Revisa el inventario para reabastecer</p>
            </div>
          </div>
        </div>
      )}

      {/* Productos Top */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Top 5 Productos Vendidos</h2>
          {productosTop.length > 0 ? (
            <div className="space-y-3">
              {productosTop.map((prod, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                  <div>
                    <p className="font-semibold text-gray-800">{prod.nombre_producto}</p>
                    <p className="text-sm text-gray-600">{prod.cantidad || 0} unidades</p>
                  </div>
                  <p className="text-lg font-bold text-green-600">${(prod.monto || 0).toLocaleString()}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-4">Sin ventas registradas</p>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Caja Actual</h2>
          {cajaActual.id_caja ? (
            <div className="bg-blue-50 p-4 rounded-lg space-y-2">
              <p className="text-sm text-gray-600">Cajero</p>
              <p className="text-xl font-bold text-gray-800">{cajaActual.nombre_cajero}</p>
              <p className="text-xs text-gray-600">Abierta desde: {new Date(cajaActual.fecha_apertura).toLocaleString()}</p>
            </div>
          ) : (
            <p className="text-gray-600 text-center py-6">Sin caja abierta</p>
          )}
        </div>
      </div>
    </div>
  );
}