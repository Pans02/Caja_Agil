import React, { useEffect, useState, useMemo } from "react";
import client from "../api/client";
import { Search, ChevronDown, ChevronUp } from "lucide-react";

export default function Productos() {
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroStock, setFiltroStock] = useState("todos");
  const [paginaActual, setPaginaActual] = useState(1);
  const [expandido, setExpandido] = useState({});
  
  const productosPorPagina = 9;

  useEffect(() => {
    fetchProductos();
  }, []);

  async function fetchProductos() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await client.get("/productos");
      const lista = Array.isArray(data) ? data : data.productos || [];
      setProductos(lista);
    } catch (err) {
      setError(err?.response?.data?.error || err?.response?.data?.message || "Error al cargar productos");
    } finally {
      setLoading(false);
    }
  }

  // Filtrar productos por búsqueda y stock
  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      const coincideBusqueda = p.nombre_producto.toLowerCase().includes(busqueda.toLowerCase());
      
      let coincideStock = true;
      if (filtroStock === "bajo") {
        coincideStock = p.cantidad_stock <= p.cantidad_alerta_baja;
      } else if (filtroStock === "agotado") {
        coincideStock = p.cantidad_stock === 0;
      } else if (filtroStock === "disponible") {
        coincideStock = p.cantidad_stock > 0;
      }
      
      return coincideBusqueda && coincideStock;
    });
  }, [productos, busqueda, filtroStock]);

  // Paginación
  const totalPaginas = Math.ceil(productosFiltrados.length / productosPorPagina);
  const productosPagina = productosFiltrados.slice(
    (paginaActual - 1) * productosPorPagina,
    paginaActual * productosPorPagina
  );

  const toggleExpandido = (id) => {
    setExpandido((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
        <div className="text-amber-900 text-lg">⏳ Cargando productos...</div>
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

  if (productos.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
        <div className="text-amber-900 text-lg">📦 No hay productos registrados.</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl font-bold text-amber-900 mb-8">📦 Catálogo de Productos</h1>

        {/* Buscador y Filtros */}
        <div className="bg-white rounded-lg shadow-md p-4 mb-6 border-2 border-amber-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Buscador */}
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-amber-900 mb-2">🔍 Buscar producto</label>
              <div className="relative">
                <Search className="absolute left-3 top-3 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Escribe el nombre del producto..."
                  value={busqueda}
                  onChange={(e) => {
                    setBusqueda(e.target.value);
                    setPaginaActual(1);
                  }}
                  className="w-full pl-10 pr-4 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

          </div>

          {/* Resumen */}
          {productosFiltrados.length > 0 && (
            <div className="mt-4 text-sm text-gray-600">
              Mostrando <span className="font-bold text-amber-900">{productosPagina.length}</span> de{" "}
              <span className="font-bold text-amber-900">{productosFiltrados.length}</span> productos
            </div>
          )}
        </div>

        {/* Grid de Productos */}
        {productosPagina.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {productosPagina.map((p) => {
                const tieneVariantes = Array.isArray(p.variantes) && p.variantes.length > 0;
                const isExpandido = expandido[p.id_producto];

                return (
                  <div
                    key={p.id_producto}
                    className="bg-white rounded-lg shadow-md border-2 border-amber-200 hover:shadow-lg transition overflow-hidden flex flex-col"
                  >
                    {/* Header del producto */}
                    <div className="p-4 border-b border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50">
                      <h3 className="text-lg font-bold text-amber-900 mb-1">{p.nombre_producto}</h3>
                      {p.sku && <p className="text-xs text-gray-500">SKU: {p.sku}</p>}
                    </div>

                    {/* Contenido */}
                    <div className="p-4 flex-1">
                      {!tieneVariantes ? (
                        // Producto sin variantes
                        <div className="space-y-3">
                          <div className="flex justify-between items-center">
                            <div>
                              <p className="text-xs text-gray-500">Precio Venta</p>
                              <p className="text-2xl font-bold text-green-600">${p.precio_venta}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-gray-500">Stock</p>
                              <p
                                className={`text-2xl font-bold ${
                                  p.cantidad_stock > 5 ? "text-blue-600" : p.cantidad_stock > 0 ? "text-orange-600" : "text-red-600"
                                }`}
                              >
                                {p.cantidad_stock}
                              </p>
                            </div>
                          </div>

                          {p.cantidad_stock <= p.cantidad_alerta_baja && p.cantidad_stock > 0 && (
                            <div className="text-xs bg-orange-100 text-orange-800 p-2 rounded">
                              ⚠️ Stock bajo (mín: {p.cantidad_alerta_baja})
                            </div>
                          )}

                          {p.cantidad_stock === 0 && (
                            <div className="text-xs bg-red-100 text-red-800 p-2 rounded">
                              ❌ Producto agotado
                            </div>
                          )}
                        </div>
                      ) : (
                        // Producto con variantes
                        <div className="space-y-3">
                          <button
                            onClick={() => toggleExpandido(p.id_producto)}
                            className="w-full flex justify-between items-center bg-amber-50 hover:bg-amber-100 p-2 rounded transition text-sm font-semibold text-amber-900"
                          >
                            <span>📦 {p.variantes.length} versiones</span>
                            {isExpandido ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                          </button>

                          {isExpandido && (
                            <div className="space-y-2 max-h-48 overflow-y-auto">
                              {p.variantes.map((v) => {
                                const cantidadFormateada = v.cantidad_valor % 1 === 0 ? v.cantidad_valor : v.cantidad_valor.toFixed(2);
                                const nombreCompleto = `${cantidadFormateada}${v.unidad_medida}`;

                                return (
                                  <div key={v.id_variante} className="text-xs bg-gray-50 p-2 rounded border border-gray-200">
                                    <p className="font-semibold text-gray-800">{nombreCompleto}</p>
                                    <div className="flex justify-between mt-1">
                                      <span className="text-green-600 font-bold">${v.precio_venta}</span>
                                      <span className={v.stock_variante > 5 ? "text-blue-600" : v.stock_variante > 0 ? "text-orange-600" : "text-red-600"}>
                                        {v.stock_variante} un.
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Paginación */}
            {totalPaginas > 1 && (
              <div className="mt-8 flex justify-center items-center gap-2">
                <button
                  onClick={() => setPaginaActual(Math.max(1, paginaActual - 1))}
                  disabled={paginaActual === 1}
                  className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:bg-gray-400 transition"
                >
                  ← Anterior
                </button>

                <div className="flex gap-2">
                  {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((num) => (
                    <button
                      key={num}
                      onClick={() => setPaginaActual(num)}
                      className={`px-3 py-2 rounded-lg font-semibold transition ${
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
                  className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:bg-gray-400 transition"
                >
                  Siguiente →
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center text-amber-900 text-lg mt-8">
            No se encontraron productos con los filtros seleccionados.
          </div>
        )}
      </div>
    </div>
  );
}