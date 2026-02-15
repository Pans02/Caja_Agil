import React, { useEffect, useState } from "react";
import client from "../api/client";
import { DollarSign, Calendar, User, X, Plus, Trash2, CheckCircle, XCircle } from "lucide-react";
import { useAuthStore } from "../store/authStore";

export default function Cajas() {
  const [cajas, setCajas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalTipo, setModalTipo] = useState(null); // 'crear' | 'cerrar' | 'detalle'
  const [cajaSeleccionada, setCajaSeleccionada] = useState(null);
  const usuario = useAuthStore((s) => s.usuario);

  // Form para crear caja
  const [formCaja, setFormCaja] = useState({
    nombre_cajero: '',
    monto_inicial: 0
  });

  useEffect(() => {
    fetchCajas();
  }, []);

  async function fetchCajas() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await client.get("/cajas");
      const lista = Array.isArray(data) ? data : data.cajas || [];
      setCajas(lista);
    } catch (err) {
      setError(err?.response?.data?.error || err?.response?.data?.message || "Error al cargar cajas");
    } finally {
      setLoading(false);
    }
  }

  function abrirModal(tipo, caja = null) {
    setModalTipo(tipo);
    setCajaSeleccionada(caja);
    
    if (tipo === 'crear') {
      setFormCaja({
        nombre_cajero: usuario?.nombre || '',
        monto_inicial: 0
      });
    }
    
    setModalAbierto(true);
  }

  async function handleCrearCaja() {
    if (!formCaja.nombre_cajero) {
      alert('Ingrese el nombre del cajero');
      return;
    }

    try {
      setProcessingId('crear');
      await client.post('/cajas/abrir', {
        nombre_cajero: formCaja.nombre_cajero,
        monto_inicial: parseFloat(formCaja.monto_inicial) || 0
      });
      
      alert('✅ Caja abierta exitosamente');
      setModalAbierto(false);
      await fetchCajas();
    } catch (err) {
      alert(err?.response?.data?.error || 'Error al abrir caja');
    } finally {
      setProcessingId(null);
    }
  }

  async function handleCerrar(caja) {
    if (!window.confirm(`¿Cerrar caja de ${caja.nombre_cajero}?`)) return;

    try {
      setProcessingId(caja.id_caja);
      await client.put(`/cajas/${caja.id_caja}/cerrar`);
      alert('✅ Caja cerrada correctamente');
      await fetchCajas();
    } catch (err) {
      alert(err?.response?.data?.error || 'Error al cerrar caja');
    } finally {
      setProcessingId(null);
    }
  }

  async function handleEliminar(id_caja) {
    if (!window.confirm('⚠️ ¿Eliminar esta caja? Esta acción no se puede deshacer.')) return;

    try {
      setProcessingId(id_caja);
      await client.delete(`/cajas/${id_caja}`);
      alert('✅ Caja eliminada correctamente');
      await fetchCajas();
    } catch (err) {
      alert(err?.response?.data?.error || 'Error al eliminar caja');
    } finally {
      setProcessingId(null);
    }
  }

  async function verDetalle(caja) {
    try {
      const { data } = await client.get(`/cajas/${caja.id_caja}`);
      setCajaSeleccionada(data.caja);
      setModalTipo('detalle');
      setModalAbierto(true);
    } catch (err) {
      alert('Error al cargar detalles de la caja');
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
        <div className="text-amber-900 text-lg">⏳ Cargando cajas...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
        <div className="text-red-600 text-lg">❌ Error: {error}</div>
      </div>
    );
  }

  const cajasAbiertas = cajas.filter(c => c.estado_caja === 'abierta');
  const cajasCerradas = cajas.filter(c => c.estado_caja === 'cerrada');

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-4xl font-bold text-amber-900">💰 Gestión de Cajas</h1>
          <button
            onClick={() => abrirModal('crear')}
            className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold shadow-lg"
          >
            <Plus size={20} />
            Abrir Nueva Caja
          </button>
        </div>

        {/* Cajas Abiertas */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-amber-900 mb-4 flex items-center gap-2">
            <CheckCircle className="text-green-600" size={28} />
            Cajas Abiertas ({cajasAbiertas.length})
          </h2>
          
          {cajasAbiertas.length === 0 ? (
            <div className="bg-white rounded-lg shadow-md p-8 text-center border-2 border-amber-200">
              <p className="text-gray-600">No hay cajas abiertas actualmente</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {cajasAbiertas.map((caja) => (
                <div 
                  key={caja.id_caja} 
                  className="bg-white rounded-lg shadow-md border-2 border-green-300 p-6 hover:shadow-lg transition"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                      <span className="font-bold text-green-700 text-sm">ABIERTA</span>
                    </div>
                    <span className="text-gray-500 text-sm">ID: {caja.id_caja}</span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-amber-900">
                      <User size={18} className="text-blue-600" />
                      <div>
                        <p className="text-xs text-gray-600">Cajero</p>
                        <p className="font-bold">{caja.nombre_cajero}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-amber-900">
                      <Calendar size={18} className="text-purple-600" />
                      <div>
                        <p className="text-xs text-gray-600">Apertura</p>
                        <p className="font-semibold text-sm">
                          {new Date(caja.fecha_apertura).toLocaleString('es-CL')}
                        </p>
                      </div>
                    </div>

                    {caja.monto_inicial > 0 && (
                      <div className="flex items-center gap-2 text-amber-900">
                        <DollarSign size={18} className="text-green-600" />
                        <div>
                          <p className="text-xs text-gray-600">Monto Inicial</p>
                          <p className="font-bold text-lg text-green-600">
                            ${caja.monto_inicial?.toLocaleString('es-CL')}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 mt-4 pt-4 border-t border-gray-200">
                    <button
                      onClick={() => verDetalle(caja)}
                      className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm font-semibold"
                    >
                      Ver Detalle
                    </button>
                    <button
                      onClick={() => handleCerrar(caja)}
                      disabled={processingId === caja.id_caja}
                      className="flex-1 px-3 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition text-sm font-semibold disabled:opacity-50"
                    >
                      {processingId === caja.id_caja ? 'Cerrando...' : 'Cerrar'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Cajas Cerradas */}
        <div>
          <h2 className="text-2xl font-bold text-amber-900 mb-4 flex items-center gap-2">
            <XCircle className="text-gray-600" size={28} />
            Cajas Cerradas ({cajasCerradas.length})
          </h2>
          
          {cajasCerradas.length === 0 ? (
            <div className="bg-white rounded-lg shadow-md p-8 text-center border-2 border-amber-200">
              <p className="text-gray-600">No hay cajas cerradas</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {cajasCerradas.slice(0, 10).map((caja) => (
                <div 
                  key={caja.id_caja} 
                  className="bg-white rounded-lg shadow-md border-2 border-gray-300 p-4 hover:shadow-lg transition"
                >
                  <div className="flex justify-between items-start flex-wrap gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <span className="px-3 py-1 bg-gray-200 text-gray-700 rounded-full text-xs font-bold">
                          CERRADA
                        </span>
                        <span className="text-gray-500 text-sm">ID: {caja.id_caja}</span>
                        <span className="font-bold text-amber-900">{caja.nombre_cajero}</span>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600 text-xs">Apertura</p>
                          <p className="font-semibold">
                            {new Date(caja.fecha_apertura).toLocaleDateString('es-CL')}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-600 text-xs">Cierre</p>
                          <p className="font-semibold">
                            {caja.fecha_cierre ? new Date(caja.fecha_cierre).toLocaleDateString('es-CL') : '-'}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-600 text-xs">Ventas</p>
                          <p className="font-bold text-green-600">
                            ${caja.total_ventas?.toLocaleString('es-CL') || 0}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-600 text-xs">Ganancia</p>
                          <p className="font-bold text-blue-600">
                            ${caja.total_ganancia?.toLocaleString('es-CL') || 0}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => verDetalle(caja)}
                        className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm font-semibold"
                      >
                        Detalle
                      </button>
                      <button
                        onClick={() => handleEliminar(caja.id_caja)}
                        disabled={processingId === caja.id_caja}
                        className="px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition text-sm font-semibold disabled:opacity-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {modalAbierto && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-2xl max-w-lg w-full p-6 border-2 border-amber-300">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-amber-900">
                {modalTipo === 'crear' && '📂 Abrir Nueva Caja'}
                {modalTipo === 'detalle' && '📊 Detalle de Caja'}
              </h2>
              <button
                onClick={() => setModalAbierto(false)}
                className="text-gray-600 hover:text-gray-900 transition"
              >
                <X size={24} />
              </button>
            </div>

            {modalTipo === 'crear' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-amber-900 mb-2">
                    Nombre del Cajero *
                  </label>
                  <input
                    type="text"
                    value={formCaja.nombre_cajero}
                    onChange={(e) => setFormCaja({...formCaja, nombre_cajero: e.target.value})}
                    placeholder="Ej: Juan Pérez"
                    className="w-full px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-amber-900 mb-2">
                    Monto Inicial (opcional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formCaja.monto_inicial}
                    onChange={(e) => setFormCaja({...formCaja, monto_inicial: e.target.value})}
                    placeholder="0"
                    className="w-full px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                  />
                  <p className="text-xs text-gray-600 mt-1">
                    Dinero en efectivo con el que inicia la caja
                  </p>
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => setModalAbierto(false)}
                    className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleCrearCaja}
                    disabled={processingId === 'crear'}
                    className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold transition disabled:opacity-50"
                  >
                    {processingId === 'crear' ? '⏳ Abriendo...' : '✅ Abrir Caja'}
                  </button>
                </div>
              </div>
            )}

            {modalTipo === 'detalle' && cajaSeleccionada && (
              <div className="space-y-4">
                <div className="bg-amber-50 p-4 rounded border border-amber-300">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-gray-600">ID Caja</p>
                      <p className="font-bold text-amber-900">{cajaSeleccionada.id_caja}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Estado</p>
                      <p className={`font-bold ${cajaSeleccionada.estado_caja === 'abierta' ? 'text-green-600' : 'text-gray-600'}`}>
                        {cajaSeleccionada.estado_caja?.toUpperCase()}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600">Cajero</p>
                      <p className="font-bold text-amber-900">{cajaSeleccionada.nombre_cajero}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Apertura</p>
                      <p className="font-semibold">
                        {new Date(cajaSeleccionada.fecha_apertura).toLocaleString('es-CL')}
                      </p>
                    </div>
                    {cajaSeleccionada.fecha_cierre && (
                      <div>
                        <p className="text-gray-600">Cierre</p>
                        <p className="font-semibold">
                          {new Date(cajaSeleccionada.fecha_cierre).toLocaleString('es-CL')}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-blue-50 p-4 rounded border border-blue-200">
                    <p className="text-xs text-gray-600">Monto Inicial</p>
                    <p className="text-xl font-bold text-blue-600">
                      ${cajaSeleccionada.monto_inicial?.toLocaleString('es-CL') || 0}
                    </p>
                  </div>
                  <div className="bg-green-50 p-4 rounded border border-green-200">
                    <p className="text-xs text-gray-600">Total Ventas</p>
                    <p className="text-xl font-bold text-green-600">
                      ${cajaSeleccionada.total_ventas?.toLocaleString('es-CL') || 0}
                    </p>
                  </div>
                  <div className="bg-purple-50 p-4 rounded border border-purple-200">
                    <p className="text-xs text-gray-600">Ganancia</p>
                    <p className="text-xl font-bold text-purple-600">
                      ${cajaSeleccionada.total_ganancia?.toLocaleString('es-CL') || 0}
                    </p>
                  </div>
                  <div className="bg-amber-50 p-4 rounded border border-amber-200">
                    <p className="text-xs text-gray-600">Monto Final</p>
                    <p className="text-xl font-bold text-amber-600">
                      ${((cajaSeleccionada.monto_inicial || 0) + (cajaSeleccionada.total_ventas || 0)).toLocaleString('es-CL')}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setModalAbierto(false)}
                  className="w-full px-4 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-semibold transition"
                >
                  Cerrar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}