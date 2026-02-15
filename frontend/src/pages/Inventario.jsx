import React, { useEffect, useState, useMemo } from "react";
import client from "../api/client";
import { Plus, Edit2, Trash2, X, Search, ChevronDown, ChevronUp } from "lucide-react";

export default function Inventario() {
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroStock, setFiltroStock] = useState("todos");
  const [paginaActual, setPaginaActual] = useState(1);
  const [expandido, setExpandido] = useState({});
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalTipo, setModalTipo] = useState(null);
  const [modalProducto, setModalProducto] = useState(null);
  const [varianteSeleccionada, setVarianteSeleccionada] = useState(null);
  const [procesando, setProcesando] = useState(false);
  const [cantidad, setCantidad] = useState("");

  const [formProducto, setFormProducto] = useState({
    nombre_producto: '',
    sku: '',
    unidad_base: 'L',
    cantidad_alerta_baja: 10
  });

  const [formVariante, setFormVariante] = useState({
    cantidad_valor: '',
    unidad_medida: 'L',
    precio_compra: '',
    precio_venta: '',
    stock_variante: 0,
    unidades_por_caja: 0
  });

  const productosPorPagina = 5;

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
      setError(err?.response?.data?.error || "Error al cargar inventario");
    } finally {
      setLoading(false);
    }
  }

  // Filtrar productos
  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      const coincideBusqueda = p.nombre_producto.toLowerCase().includes(busqueda.toLowerCase());
      
      let coincideStock = true;
      if (filtroStock === "bajo") {
        const tieneStockBajo = p.variantes?.some(v => v.stock_variante < 10) || p.cantidad_stock < 10;
        coincideStock = tieneStockBajo;
      } else if (filtroStock === "agotado") {
        const tieneAgotado = p.variantes?.some(v => v.stock_variante === 0) || p.cantidad_stock === 0;
        coincideStock = tieneAgotado;
      }
      
      return coincideBusqueda && coincideStock;
    });
  }, [productos, busqueda, filtroStock]);

  const totalPaginas = Math.ceil(productosFiltrados.length / productosPorPagina);
  const productosPagina = productosFiltrados.slice(
    (paginaActual - 1) * productosPorPagina,
    paginaActual * productosPorPagina
  );

  function abrirModal(tipo, producto = null, variante = null) {
    setModalTipo(tipo);
    setModalProducto(producto);
    setVarianteSeleccionada(variante);
    setCantidad("");

    if (tipo === 'crear-producto') {
      setFormProducto({ nombre_producto: '', sku: '', unidad_base: 'L', cantidad_alerta_baja: 10 });
    } else if (tipo === 'crear-variante') {
      setFormVariante({
        cantidad_valor: '',
        unidad_medida: producto?.unidad_base || 'L',
        precio_compra: '',
        precio_venta: '',
        stock_variante: 0,
        unidades_por_caja: 0
      });
    } else if (tipo === 'editar-variante' && variante) {
      setFormVariante({
        cantidad_valor: variante.cantidad_valor,
        unidad_medida: variante.unidad_medida,
        precio_compra: variante.precio_compra,
        precio_venta: variante.precio_venta,
        stock_variante: variante.stock_variante,
        unidades_por_caja: variante.unidades_por_caja || 0
      });
    }
    
    setModalAbierto(true);
  }

  async function procesarAccion() {
    if (!modalTipo) return;

    try {
      setProcesando(true);

      if (modalTipo === 'crear-producto') {
        if (!formProducto.nombre_producto) {
          alert('Complete el nombre del producto');
          return;
        }

        await client.post('/productos', {
          nombre_producto: formProducto.nombre_producto,
          sku: formProducto.sku || null,
          unidad_base: formProducto.unidad_base,
          usa_variantes: 1,
          precio_compra: 0,
          precio_venta: 0,
          cantidad_stock: 0,
          cantidad_alerta_baja: parseInt(formProducto.cantidad_alerta_baja) || 10
        });
        alert('✅ Producto creado');
      } else if (modalTipo === 'crear-variante') {
        if (!formVariante.cantidad_valor || !formVariante.precio_venta) {
          alert('Complete cantidad y precio de venta');
          return;
        }

        await client.post(`/productos/${modalProducto.id_producto}/variantes`, {
          etiqueta: `${formVariante.cantidad_valor}${formVariante.unidad_medida}`,
          cantidad_valor: parseFloat(formVariante.cantidad_valor),
          unidad_medida: formVariante.unidad_medida,
          precio_compra: parseFloat(formVariante.precio_compra) || 0,
          precio_venta: parseFloat(formVariante.precio_venta),
          stock_variante: parseInt(formVariante.stock_variante) || 0,
          unidades_por_caja: parseInt(formVariante.unidades_por_caja) || 0
        });
        alert('✅ Variante creada');
      } else if (modalTipo === 'editar-variante') {
        await client.put(`/productos/${modalProducto.id_producto}/variantes/${varianteSeleccionada.id_variante}`, {
          cantidad_valor: parseFloat(formVariante.cantidad_valor),
          unidad_medida: formVariante.unidad_medida,
          precio_compra: parseFloat(formVariante.precio_compra),
          precio_venta: parseFloat(formVariante.precio_venta),
          unidades_por_caja: parseInt(formVariante.unidades_por_caja) || 0
        });
        alert('✅ Variante actualizada');
      } else if (modalTipo === 'stock-variante') {
        if (!cantidad) {
          alert('Ingrese cantidad a ajustar');
          return;
        }
        await client.patch(
          `/productos/${modalProducto.id_producto}/variantes/${varianteSeleccionada.id_variante}/stock`,
          { cantidad: parseInt(cantidad) }
        );
        alert(`✅ Stock ajustado`);
      }

      await fetchProductos();
      setModalAbierto(false);
    } catch (err) {
      alert(err?.response?.data?.error || "Error al procesar");
    } finally {
      setProcesando(false);
    }
  }

  function getEstadoStock(stock) {
    if (stock === 0) return { color: 'bg-red-100', texto: '❌ Agotado', badge: 'text-red-700' };
    if (stock < 10) return { color: 'bg-yellow-100', texto: '⚠️ Bajo', badge: 'text-yellow-700' };
    return { color: 'bg-green-100', texto: '✅ Normal', badge: 'text-green-700' };
  }

  const toggleExpandido = (id) => {
    setExpandido(prev => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading) return <div className="p-6 text-amber-900 text-lg">⏳ Cargando...</div>;
  if (error) return <div className="p-6 text-red-600 text-lg">❌ Error: {error}</div>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-4 md:p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <h1 className="text-3xl md:text-4xl font-bold text-amber-900">📦 Inventario</h1>
          <button
            onClick={() => abrirModal('crear-producto')}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold"
          >
            <Plus size={18} />
            Nuevo Producto
          </button>
        </div>

        {/* Buscador y Filtros */}
        <div className="bg-white rounded-lg shadow-md p-4 mb-6 border-2 border-amber-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-amber-900 mb-2">🔍 Buscar</label>
              <div className="relative">
                <Search className="absolute left-3 top-3 text-gray-400" size={18} />
                <input
                  type="text"
                  placeholder="Nombre del producto..."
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
        </div>

        {/* Tabla de Inventario */}
        {productosPagina.length > 0 ? (
          <>
            <div className="bg-white rounded-lg shadow-md border-2 border-amber-200 overflow-hidden">
              {/* Tabla Header */}
              <div className="hidden md:grid grid-cols-12 bg-gradient-to-r from-amber-100 to-orange-100 p-4 font-bold text-amber-900 border-b-2 border-amber-200 gap-2 text-sm sticky top-0">
                <div className="col-span-1"></div>
                <div className="col-span-3">Producto</div>
                <div className="col-span-2">Precio V.</div>
                <div className="col-span-2">Stock</div>
                <div className="col-span-2">Estado</div>
                <div className="col-span-2">Acciones</div>
              </div>

              {/* Tabla Rows */}
              {productosPagina.map((p) => {
                const tieneVariantes = Array.isArray(p.variantes) && p.variantes.length > 0;
                const isExpandido = expandido[p.id_producto];
                const estado = getEstadoStock(tieneVariantes ? Math.max(...p.variantes.map(v => v.stock_variante)) : p.cantidad_stock);

                return (
                  <div key={p.id_producto} className="border-b border-amber-100">
                    {/* Fila Principal - Desktop */}
                    <div className="hidden md:grid grid-cols-12 p-4 hover:bg-amber-50 transition items-center gap-2 text-sm">
                      <div className="col-span-1">
                        <button
                          onClick={() => toggleExpandido(p.id_producto)}
                          className="text-amber-600 hover:text-amber-900"
                        >
                          {isExpandido ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                        </button>
                      </div>
                      <div className="col-span-3">
                        <p className="font-bold text-amber-900">{p.nombre_producto}</p>
                        {p.sku && <p className="text-xs text-gray-500">{p.sku}</p>}
                      </div>
                      <div className="col-span-2">
                        {tieneVariantes ? (
                          <p className="text-xs text-gray-600">
                            ${Math.min(...p.variantes.map(v => v.precio_venta))} - ${Math.max(...p.variantes.map(v => v.precio_venta))}
                          </p>
                        ) : (
                          <p className="font-semibold text-green-600">${p.precio_venta}</p>
                        )}
                      </div>
                      <div className="col-span-2">
                        <p className="text-center font-bold">{tieneVariantes ? p.variantes.reduce((a, v) => a + v.stock_variante, 0) : p.cantidad_stock}</p>
                      </div>
                      <div className={`col-span-2 px-2 py-1 rounded text-center text-xs font-semibold ${estado.color}`}>
                        {estado.texto}
                      </div>
                      <div className="col-span-2 flex gap-2">
                        {tieneVariantes && (
                          <button
                            onClick={() => abrirModal('crear-variante', p)}
                            className="px-2 py-1 bg-purple-600 text-white text-xs rounded hover:bg-purple-700"
                          >
                            + Variante
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Fila Principal - Mobile */}
                    <div className="md:hidden p-4 hover:bg-amber-50 transition">
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex-1">
                          <p className="font-bold text-amber-900">{p.nombre_producto}</p>
                          {p.sku && <p className="text-xs text-gray-500">{p.sku}</p>}
                          <div className={`inline-block mt-2 px-2 py-1 rounded text-xs font-semibold ${estado.color}`}>
                            {estado.texto}
                          </div>
                        </div>
                        <button
                          onClick={() => toggleExpandido(p.id_producto)}
                          className="text-amber-600"
                        >
                          {isExpandido ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                        </button>
                      </div>
                    </div>

                    {/* Filas Expandidas - Variantes */}
                    {isExpandido && tieneVariantes && (
                      <div className="bg-amber-50 border-t border-amber-200">
                        {p.variantes.map((v) => {
                          const cantFormateada = v.cantidad_valor % 1 === 0 ? v.cantidad_valor : v.cantidad_valor.toFixed(2);
                          const varEstado = getEstadoStock(v.stock_variante);

                          return (
                            <div key={v.id_variante} className="p-4 border-b border-amber-200 text-sm hover:bg-orange-50 transition">
                              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
                                <div>
                                  <p className="font-medium text-amber-900">{cantFormateada}{v.unidad_medida}</p>
                                </div>
                                <div className="text-center">
                                  <p className="text-xs text-gray-600">Venta</p>
                                  <p className="font-bold text-green-600">${v.precio_venta}</p>
                                </div>
                                <div className="text-center">
                                  <p className="text-xs text-gray-600">Stock</p>
                                  <p className="font-bold">{v.stock_variante}</p>
                                </div>
                                <div className={`text-center px-2 py-1 rounded text-xs font-semibold ${varEstado.color}`}>
                                  {varEstado.texto}
                                </div>
                                <div className="flex gap-1 flex-wrap">
                                  <button
                                    onClick={() => abrirModal('stock-variante', p, v)}
                                    className="px-2 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700"
                                  >
                                    Stock
                                  </button>
                                  <button
                                    onClick={() => abrirModal('editar-variante', p, v)}
                                    className="px-2 py-1 bg-amber-600 text-white text-xs rounded hover:bg-amber-700"
                                  >
                                    Editar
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
                  className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:bg-gray-400 transition"
                >
                  ← Anterior
                </button>

                <div className="flex gap-1">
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
          <div className="text-center text-amber-900 text-lg mt-8 bg-white p-8 rounded-lg">
            No hay productos para mostrar
          </div>
        )}

        {/* MODAL */}
        {modalAbierto && (
          <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-md w-full max-h-96 overflow-y-auto">
              <div className="sticky top-0 flex justify-between items-center p-4 bg-amber-100 border-b-2 border-amber-200">
                <h3 className="text-lg font-bold text-amber-900">
                  {modalTipo === 'crear-producto' && '➕ Nuevo Producto'}
                  {modalTipo === 'crear-variante' && '➕ Nueva Variante'}
                  {modalTipo === 'editar-variante' && '✏️ Editar Variante'}
                  {modalTipo === 'stock-variante' && '📊 Ajustar Stock'}
                </h3>
                <button onClick={() => setModalAbierto(false)} className="text-amber-900 hover:text-red-600">
                  <X size={24} />
                </button>
              </div>

              <div className="p-4 space-y-3">
                {modalTipo === 'crear-producto' && (
                  <>
                    <input
                      type="text"
                      placeholder="Nombre del producto"
                      value={formProducto.nombre_producto}
                      onChange={(e) => setFormProducto({ ...formProducto, nombre_producto: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    <input
                      type="text"
                      placeholder="SKU (opcional)"
                      value={formProducto.sku}
                      onChange={(e) => setFormProducto({ ...formProducto, sku: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    <select
                      value={formProducto.unidad_base}
                      onChange={(e) => setFormProducto({ ...formProducto, unidad_base: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    >
                      <option value="L">Litro (L)</option>
                      <option value="ML">Mililitro (ML)</option>
                      <option value="Kg">Kilogramo (Kg)</option>
                      <option value="g">Gramo (g)</option>
                      <option value="Un">Unidad (Un)</option>
                    </select>
                  </>
                )}

                {modalTipo === 'crear-variante' && (
                  <>
                    <input
                      type="number"
                      placeholder="Cantidad"
                      step="0.01"
                      value={formVariante.cantidad_valor}
                      onChange={(e) => setFormVariante({ ...formVariante, cantidad_valor: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    <select
                      value={formVariante.unidad_medida}
                      onChange={(e) => setFormVariante({ ...formVariante, unidad_medida: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg"
                    >
                      <option value="L">L</option>
                      <option value="ML">ML</option>
                      <option value="Kg">Kg</option>
                      <option value="g">g</option>
                      <option value="Un">Un</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Precio Compra"
                      step="0.01"
                      value={formVariante.precio_compra}
                      onChange={(e) => setFormVariante({ ...formVariante, precio_compra: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    <input
                      type="number"
                      placeholder="Precio Venta *"
                      step="0.01"
                      value={formVariante.precio_venta}
                      onChange={(e) => setFormVariante({ ...formVariante, precio_venta: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    <input
                      type="number"
                      placeholder="Stock Inicial"
                      value={formVariante.stock_variante}
                      onChange={(e) => setFormVariante({ ...formVariante, stock_variante: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    <input
                      type="number"
                      placeholder="Unidades por Caja"
                      value={formVariante.unidades_por_caja}
                      onChange={(e) => setFormVariante({ ...formVariante, unidades_por_caja: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                  </>
                )}

                {modalTipo === 'editar-variante' && (
                  <>
                    <p className="text-sm font-semibold text-amber-900">Cantidad: {formVariante.cantidad_valor}{formVariante.unidad_medida}</p>
                    <input
                      type="number"
                      placeholder="Precio Compra"
                      step="0.01"
                      value={formVariante.precio_compra}
                      onChange={(e) => setFormVariante({ ...formVariante, precio_compra: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    <input
                      type="number"
                      placeholder="Precio Venta"
                      step="0.01"
                      value={formVariante.precio_venta}
                      onChange={(e) => setFormVariante({ ...formVariante, precio_venta: e.target.value })}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                  </>
                )}

                {modalTipo === 'stock-variante' && (
                  <>
                    <p className="text-sm font-semibold text-amber-900">
                      Ajustar stock de: {varianteSeleccionada?.cantidad_valor}{varianteSeleccionada?.unidad_medida}
                    </p>
                    <p className="text-sm text-gray-600">Stock actual: {varianteSeleccionada?.stock_variante}</p>
                    <input
                      type="number"
                      placeholder="Cantidad a añadir/restar"
                      value={cantidad}
                      onChange={(e) => setCantidad(e.target.value)}
                      className="w-full px-3 py-2 border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                  </>
                )}
              </div>

              <div className="flex gap-2 p-4 border-t-2 border-amber-200">
                <button
                  onClick={() => setModalAbierto(false)}
                  className="flex-1 px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500"
                >
                  Cancelar
                </button>
                <button
                  onClick={procesarAccion}
                  disabled={procesando}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
                >
                  {procesando ? "Procesando..." : "Guardar"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}