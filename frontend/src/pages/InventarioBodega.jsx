import React, { useEffect, useState, useMemo, useCallback } from "react";
import client from "../api/client";
import { X, Search, ChevronDown, ChevronUp, RefreshCw, Trash2 } from "lucide-react";

export default function InventarioBodega() {
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [paginaActual, setPaginaActual] = useState(1);
  const [expandido, setExpandido] = useState({});
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalTipo, setModalTipo] = useState(null);
  const [modalProducto, setModalProducto] = useState(null);
  const [varianteSeleccionada, setVarianteSeleccionada] = useState(null);
  const [procesando, setProcesando] = useState(false);
  const [ultimaActualizacion, setUltimaActualizacion] = useState(null);

  const [formVariante, setFormVariante] = useState({
    cajasEnBodega: 0,
    cajasEnSala: 0
  });

  const productosPorPagina = 5;

  const fetchProductos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await client.get("/productos");
      const lista = Array.isArray(data) ? data : (data.productos || []);
      
      lista.forEach(p => {
        if (!p.variantes) p.variantes = [];
      });
      
      setProductos(lista);
      setUltimaActualizacion(new Date().toLocaleTimeString());
    } catch (err) {
      console.error('Error:', err);
      setError(err?.response?.data?.error || "Error al cargar inventario");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProductos();
    const intervalo = setInterval(fetchProductos, 30000);
    return () => clearInterval(intervalo);
  }, [fetchProductos]);

  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      return p.nombre_producto.toLowerCase().includes(busqueda.toLowerCase()) ||
             (p.sku && p.sku.toLowerCase().includes(busqueda.toLowerCase()));
    });
  }, [productos, busqueda]);

  const totalPaginas = Math.ceil(productosFiltrados.length / productosPorPagina);
  const productosPagina = productosFiltrados.slice(
    (paginaActual - 1) * productosPorPagina,
    paginaActual * productosPorPagina
  );

  function abrirModal(tipo, producto = null, variante = null) {
    setModalTipo(tipo);
    setModalProducto(producto);
    setVarianteSeleccionada(variante);

    if (tipo === 'editar-stock' && variante) {
      setFormVariante({
        cajasEnBodega: variante.cajas_bodega || 0,
        cajasEnSala: variante.cajas_sala || 0
      });
    }
    
    setModalAbierto(true);
  }

  async function procesarAccion() {
    if (!modalTipo) return;

    try {
      setProcesando(true);

      if (modalTipo === 'editar-stock') {
        const unidadesPorCaja = varianteSeleccionada.unidades_por_caja || 1;
        const nuevoStock = (formVariante.cajasEnBodega + formVariante.cajasEnSala) * unidadesPorCaja;

        await client.patch(
          `/productos/${modalProducto.id_producto}/variantes/${varianteSeleccionada.id_variante}/stock`,
          { 
            stock_variante: nuevoStock,
            cajas_bodega: formVariante.cajasEnBodega,
            cajas_sala: formVariante.cajasEnSala
          }
        );
        alert('✅ Stock actualizado');

      } else if (modalTipo === 'eliminar-variante') {
        await client.delete(
          `/productos/${modalProducto.id_producto}/variantes/${varianteSeleccionada.id_variante}`
        );
        alert('✅ Versión eliminada');
      }

      await fetchProductos();
      setModalAbierto(false);
    } catch (err) {
      console.error('Error:', err);
      alert(err?.response?.data?.error || "Error al procesar");
    } finally {
      setProcesando(false);
    }
  }

  function calcularStockTotal(variante) {
    // Stock total = (cajas_bodega + cajas_sala) × unidades_por_caja
    const bodega = variante.cajas_bodega || 0;
    const sala = variante.cajas_sala || 0;
    const unidades = variante.unidades_por_caja || 1;
    return (bodega + sala) * unidades;
  }

  function getEstadoStock(variante) {
    const total = calcularStockTotal(variante);
    const unidadesPorCaja = variante.unidades_por_caja || 1;
    
    // Rojo: menos de 2 cajas
    if (total < unidadesPorCaja * 2) {
      return { color: 'bg-red-100', texto: 'BAJO', textColor: 'text-red-700', icon: '🔴' };
    }
    // Amarillo: 2 a 5 cajas
    if (total < unidadesPorCaja * 5) {
      return { color: 'bg-yellow-100', texto: 'MEDIO', textColor: 'text-yellow-700', icon: '🟡' };
    }
    // Verde: más de 5 cajas
    return { color: 'bg-green-100', texto: 'ALTO', textColor: 'text-green-700', icon: '🟢' };
  }

  const toggleExpandido = (id) => {
    setExpandido(prev => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading) return (
    <div className="p-6 text-amber-900 text-lg">
      <div className="flex items-center gap-2">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-amber-600"></div>
        ⏳ Cargando inventario...
      </div>
    </div>
  );

  if (error) return (
    <div className="p-6 text-red-600 text-lg bg-red-50 rounded-lg border-2 border-red-200">
      <p className="font-semibold">❌ Error: {error}</p>
      <button onClick={() => fetchProductos()} className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition">
        Reintentar
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-4 md:p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-amber-900">📦 Inventario - Bodega</h1>
            <p className="text-xs text-gray-600 mt-1">Act: {ultimaActualizacion || '-'}</p>
          </div>
          <button
            onClick={() => fetchProductos()}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm font-semibold"
          >
            <RefreshCw size={16} />
            Actualizar
          </button>
        </div>

        {/* Buscador */}
        <div className="bg-white rounded-lg shadow-md p-4 mb-6 border-2 border-amber-200">
          <label className="block text-sm font-semibold text-amber-900 mb-2">🔍 Buscar</label>
          <div className="relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="Nombre o SKU..."
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setPaginaActual(1);
              }}
              className="w-full pl-10 pr-4 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Tabla de Inventario */}
        {productosPagina.length > 0 ? (
          <>
            <div className="bg-white rounded-lg shadow-md border-2 border-amber-200 overflow-hidden">
              {/* Tabla Header */}
              <div className="hidden md:grid grid-cols-10 bg-gradient-to-r from-amber-100 to-orange-100 p-4 font-bold text-amber-900 border-b-2 border-amber-200 gap-2 text-sm sticky top-0">
                <div className="col-span-1"></div>
                <div className="col-span-3">Producto</div>
                <div className="col-span-2">Precio</div>
                <div className="col-span-2">Stock</div>
                <div className="col-span-2">Estado</div>
              </div>

              {/* Tabla Rows */}
              {productosPagina.map((p) => {
                const tieneVariantes = Array.isArray(p.variantes) && p.variantes.length > 0;
                const isExpandido = expandido[p.id_producto];
                const stockTotal = tieneVariantes 
                  ? p.variantes.reduce((a, v) => a + calcularStockTotal(v), 0)
                  : 0;

                return (
                  <div key={p.id_producto} className="border-b border-amber-100">
                    {/* Fila Principal - Desktop */}
                    <div className="hidden md:grid grid-cols-10 p-4 hover:bg-amber-50 transition items-center gap-2 text-sm">
                      <div className="col-span-1">
                        {tieneVariantes && (
                          <button
                            onClick={() => toggleExpandido(p.id_producto)}
                            className="text-amber-600 hover:text-amber-900"
                          >
                            {isExpandido ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                          </button>
                        )}
                      </div>
                      <div className="col-span-3">
                        <p className="font-bold text-amber-900">{p.nombre_producto}</p>
                        {p.sku && <p className="text-xs text-gray-500">{p.sku}</p>}
                      </div>
                      <div className="col-span-2">
                        {tieneVariantes ? (
                          <p className="text-xs text-gray-600">
                            ${Math.min(...p.variantes.map(v => v.precio_venta || 0))}-${Math.max(...p.variantes.map(v => v.precio_venta || 0))}
                          </p>
                        ) : <p className="text-xs text-gray-400">-</p>}
                      </div>
                      <div className="col-span-2 text-center">
                        <p className="font-bold">{stockTotal} un.</p>
                      </div>
                      <div className="col-span-2">
                        {tieneVariantes && (
                          <span className="text-xs text-gray-500">
                            {p.variantes.length} versión{p.variantes.length > 1 ? 'es' : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Fila Principal - Mobile */}
                    <div className="md:hidden p-4 hover:bg-amber-50 transition">
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex-1">
                          <p className="font-bold text-amber-900">{p.nombre_producto}</p>
                          {p.sku && <p className="text-xs text-gray-500">{p.sku}</p>}
                          {tieneVariantes && (
                            <p className="text-sm font-bold mt-1">Stock: {stockTotal} un.</p>
                          )}
                        </div>
                        {tieneVariantes && (
                          <button
                            onClick={() => toggleExpandido(p.id_producto)}
                            className="text-amber-600"
                          >
                            {isExpandido ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Filas Expandidas - Versiones */}
                    {isExpandido && tieneVariantes && (
                      <div className="bg-amber-50 border-t border-amber-200">
                        {p.variantes.map((v) => {
                          const cantFormateada = v.cantidad_valor % 1 === 0 ? v.cantidad_valor : v.cantidad_valor.toFixed(2);
                          const bodega = v.cajas_bodega || 0;
                          const sala = v.cajas_sala || 0;
                          const stockTotal = calcularStockTotal(v);
                          const estadoStock = getEstadoStock(v);

                          return (
                            <div key={v.id_variante} className="p-4 border-b border-amber-200 text-sm hover:bg-orange-50 transition">
                              <div className="grid grid-cols-1 md:grid-cols-7 gap-3 items-center">
                                {/* Tamaño */}
                                <div>
                                  <p className="font-medium text-amber-900">{cantFormateada}{v.unidad_medida}</p>
                                </div>

                                {/* Precio (solo lectura) */}
                                <div className="text-center">
                                  <p className="text-xs text-gray-600">Precio</p>
                                  <p className="font-bold text-gray-800">${v.precio_venta || 0}</p>
                                </div>

                                {/* Stock Total en UNIDADES */}
                                <div className="text-center">
                                  <p className="text-xs text-gray-600">Stock Total</p>
                                  <p className="font-bold text-lg">{stockTotal} un.</p>
                                </div>

                                {/* Bodega/Sala Cajas */}
                                <div className="text-center">
                                  <p className="text-xs text-gray-600">Bodega/Sala</p>
                                  <p className="font-bold">{bodega}/{sala}</p>
                                  <p className="text-xs text-gray-500">cajas</p>
                                </div>

                                {/* Por caja */}
                                <div className="text-center">
                                  <p className="text-xs text-gray-600">Por Caja</p>
                                  <p className="font-bold">{v.unidades_por_caja}</p>
                                </div>

                                {/* Estado */}
                                <div className={`text-center px-2 py-1 rounded font-semibold text-xs ${estadoStock.color} ${estadoStock.textColor}`}>
                                  {estadoStock.icon} {estadoStock.texto}
                                </div>

                                {/* Acciones */}
                                <div className="flex gap-1">
                                  <button
                                    onClick={() => abrirModal('editar-stock', p, v)}
                                    className="flex-1 px-2 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 font-medium"
                                  >
                                    Editar
                                  </button>
                                  <button
                                    onClick={() => abrirModal('eliminar-variante', p, v)}
                                    className="px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Paginación */}
            {totalPaginas > 1 && (
              <div className="mt-6 flex justify-center items-center gap-2">
                <button
                  onClick={() => setPaginaActual(Math.max(1, paginaActual - 1))}
                  disabled={paginaActual === 1}
                  className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:bg-gray-400 transition text-sm"
                >
                  Anterior
                </button>

                <div className="flex gap-1">
                  {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((num) => (
                    <button
                      key={num}
                      onClick={() => setPaginaActual(num)}
                      className={`px-3 py-2 rounded-lg font-semibold text-sm transition ${
                        paginaActual === num
                          ? "bg-amber-600 text-white"
                          : "bg-white text-amber-900 border-2 border-amber-200 hover:bg-amber-50"
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setPaginaActual(Math.min(totalPaginas, paginaActual + 1))}
                  disabled={paginaActual === totalPaginas}
                  className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:bg-gray-400 transition text-sm"
                >
                  Siguiente
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center text-amber-900 text-lg mt-8 bg-white p-8 rounded-lg border-2 border-amber-200">
            No hay productos para mostrar
          </div>
        )}

        {/* MODAL - EDITAR STOCK */}
        {modalAbierto && modalTipo === 'editar-stock' && (
          <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-md w-full">
              <div className="flex justify-between items-center p-4 bg-amber-100 border-b-2 border-amber-200">
                <h3 className="text-lg font-bold text-amber-900">Editar Stock</h3>
                <button onClick={() => setModalAbierto(false)} className="text-amber-900 hover:text-red-600">
                  <X size={24} />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="text-center">
                  <p className="text-sm text-gray-600">{modalProducto?.nombre_producto}</p>
                  <p className="text-2xl font-bold text-blue-600 mt-1">{varianteSeleccionada?.cantidad_valor}{varianteSeleccionada?.unidad_medida}</p>
                </div>

                <div className="bg-gray-100 p-3 rounded text-center">
                  <p className="text-sm text-gray-600">Stock actual</p>
                  <p className="text-3xl font-bold text-gray-800">{calcularStockTotal(varianteSeleccionada)} unidades</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-semibold text-amber-900 block mb-1">Bodega (cajas)</label>
                    <input 
                      type="number" 
                      value={formVariante.cajasEnBodega} 
                      onChange={(e) => setFormVariante({ ...formVariante, cajasEnBodega: parseInt(e.target.value) || 0 })} 
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500 font-bold text-lg text-center" 
                      min="0" 
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-amber-900 block mb-1">Sala (cajas)</label>
                    <input 
                      type="number" 
                      value={formVariante.cajasEnSala} 
                      onChange={(e) => setFormVariante({ ...formVariante, cajasEnSala: parseInt(e.target.value) || 0 })} 
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500 font-bold text-lg text-center" 
                      min="0" 
                    />
                  </div>
                </div>

                <div className="bg-green-50 p-4 rounded-lg border-2 border-green-300 text-center">
                  <p className="text-xs text-gray-600 font-semibold mb-1">NUEVO STOCK TOTAL</p>
                  <p className="text-4xl font-bold text-green-600">
                    {(formVariante.cajasEnSala + formVariante.cajasEnBodega) * (varianteSeleccionada?.unidades_por_caja || 1)} unidades
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    ({formVariante.cajasEnBodega} + {formVariante.cajasEnSala}) × {varianteSeleccionada?.unidades_por_caja}
                  </p>
                </div>
              </div>

              <div className="flex gap-2 p-4 border-t-2 border-amber-200 bg-gray-50">
                <button onClick={() => setModalAbierto(false)} className="flex-1 px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 font-medium text-sm">
                  Cancelar
                </button>
                <button onClick={procesarAccion} disabled={procesando} className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 font-medium text-sm">
                  {procesando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL - ELIMINAR VERSIÓN */}
        {modalAbierto && modalTipo === 'eliminar-variante' && (
          <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-sm w-full">
              <div className="p-6">
                <p className="text-lg font-semibold text-gray-800 mb-4">
                  ¿Estás seguro de que deseas eliminar esta versión?
                </p>
                <p className="text-sm text-red-600 mb-6">Esta acción no se puede deshacer.</p>
              </div>

              <div className="flex gap-2 p-4 border-t-2 border-gray-200 bg-gray-50">
                <button onClick={() => setModalAbierto(false)} className="flex-1 px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 font-medium text-sm">
                  Cancelar
                </button>
                <button onClick={procesarAccion} disabled={procesando} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:bg-gray-400 font-medium text-sm">
                  {procesando ? "Eliminando..." : "Eliminar"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}