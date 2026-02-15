import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Volume2, DollarSign, X, ChevronUp, ChevronDown } from 'lucide-react';
import client from '../api/client';
import { useAuthStore } from '../store/authStore';

export default function Caja() {
  const [cajaAbierta, setCajaAbierta] = useState(null);
  const [productos, setProductos] = useState([]);
  const [carrito, setCarrito] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [reconociendoVoz, setReconociendoVoz] = useState(false);
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [cargando, setCargando] = useState(false);
  const [mensajeVoz, setMensajeVoz] = useState('');
  const [recognitionSupported, setRecognitionSupported] = useState(false);
  
  // Estados para modal de selección de variantes
  const [modalVarianteAbierto, setModalVarianteAbierto] = useState(false);
  const [productoVariantes, setProductoVariantes] = useState(null);
  const [variantesDisponibles, setVariantesDisponibles] = useState([]);
  const [varianteSeleccionada, setVarianteSeleccionada] = useState(null);
  const [cantidadVariante, setCantidadVariante] = useState(1);
  
  const usuario = useAuthStore((s) => s.usuario);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    setRecognitionSupported(!!SpeechRecognition);
  }, []);

  useEffect(() => {
    obtenerCajaActual();
    obtenerProductos();
  }, []);

  const obtenerCajaActual = async () => {
    try {
      const response = await client.get('/cajas/actual');
      setCajaAbierta(response.data.caja);
    } catch (error) {
      console.log('Sin caja abierta');
    }
  };

  const obtenerProductos = async () => {
    try {
      const response = await client.get('/productos');
      const lista = Array.isArray(response.data) ? response.data : response.data.productos || [];
      setProductos(lista);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const abrirCaja = async () => {
    try {
      setCargando(true);
      const nombreCajero = usuario?.nombre || 'Cajero';
      const response = await client.post('/cajas/abrir', {
        nombre_cajero: nombreCajero,
      });
      if (response.data.exito) {
        obtenerCajaActual();
      }
    } catch (error) {
      alert('Error al abrir caja: ' + (error?.response?.data?.error || error.message));
    } finally {
      setCargando(false);
    }
  };

  // ========== AGREGAR AL CARRITO ==========
  const agregarAlCarrito = (producto, cantidad = 1, id_variante = null) => {
    const clave = id_variante ? `v_${id_variante}` : `p_${producto.id_producto}`;
    const existe = carrito.find((item) => {
      const claveItem = item.id_variante ? `v_${item.id_variante}` : `p_${item.id_producto}`;
      return claveItem === clave;
    });

    if (existe) {
      setCarrito(
        carrito.map((item) => {
          const claveItem = item.id_variante ? `v_${item.id_variante}` : `p_${item.id_producto}`;
          return claveItem === clave
            ? { ...item, cantidad: item.cantidad + cantidad }
            : item;
        })
      );
    } else {
      const nuevoItem = {
        id_producto: producto.id_producto,
        nombre_producto: producto.nombre || producto.nombre_producto,
        precio_unitario_venta: producto.precio || producto.precio_venta,
        cantidad,
      };
      if (id_variante) {
        nuevoItem.id_variante = id_variante;
      }
      setCarrito([...carrito, nuevoItem]);
    }
  };

  // ========== ABRIR MODAL DE VARIANTES ==========
  const abrirModalVariantes = (producto, variantes, cantidadInicial = 1) => {
    console.log('📦 Abriendo modal de variantes:', { producto, variantes });
    setProductoVariantes(producto);
    setVariantesDisponibles(variantes);
    setVarianteSeleccionada(variantes.length > 0 ? variantes[0].id_variante : null);
    setCantidadVariante(cantidadInicial);
    setModalVarianteAbierto(true);
  };

  // ========== CONFIRMAR VARIANTE SELECCIONADA ==========
  const confirmarVariante = () => {
    if (!varianteSeleccionada || !productoVariantes) return;

    const variante = variantesDisponibles.find(v => v.id_variante === varianteSeleccionada);
    if (!variante) return;

    const productoConVariante = {
      id_producto: productoVariantes.id_producto,
      nombre: `${productoVariantes.nombre} ${variante.etiqueta}`,
      precio: variante.precio
    };

    agregarAlCarrito(productoConVariante, cantidadVariante, variante.id_variante);
    setMensajeVoz(`✅ Agregado: ${cantidadVariante}x ${productoConVariante.nombre}`);
    
    // Cerrar modal
    setModalVarianteAbierto(false);
    setProductoVariantes(null);
    setVariantesDisponibles([]);
    setVarianteSeleccionada(null);
    setCantidadVariante(1);
  };

  // ========== PROCESAR VOZ - CAPTURA REAL DEL MICRÓFONO ==========
  const procesarVozReal = async () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Tu navegador no soporta reconocimiento de voz (Chrome, Edge recomendado)');
      return;
    }

    setReconociendoVoz(true);
    setMensajeVoz('🎤 Escuchando... Di el producto (ej: "Coca Cola 2L" o "dos Coca Cola")');
    
    const recognition = new SpeechRecognition();
    recognition.lang = 'es-ES';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      console.log('🎤 Micrófono abierto, escuchando...');
    };

    recognition.onresult = async (event) => {
      let textoCapturado = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        textoCapturado += event.results[i][0].transcript + ' ';
      }

      textoCapturado = textoCapturado.trim();
      
      if (!textoCapturado) {
        setMensajeVoz('⚠️ No se escuchó nada. Intenta de nuevo.');
        setReconociendoVoz(false);
        return;
      }

      console.log(`\n🎤 VOZ CAPTURADA: "${textoCapturado}"`);
      setMensajeVoz(`📢 Dijiste: "${textoCapturado}"`);

      // Enviar al backend para procesamiento
      try {
        console.log(`📤 Enviando al backend: "${textoCapturado}"`);
        const response = await client.post('/voz/producto', {
          texto: textoCapturado,
        });

        console.log('📥 Respuesta backend:', response.data);

        if (response.data.exito) {
          // Caso 1: Requiere selección de variante
          if (response.data.requiere_variante) {
            console.log('🔀 Requiere selección de variante');
            abrirModalVariantes(
              response.data.producto,
              response.data.variantes,
              response.data.cantidad || 1
            );
            setMensajeVoz(`📦 Selecciona el tamaño de ${response.data.producto.nombre}`);
          } 
          // Caso 2: Producto/variante específico encontrado
          else if (response.data.producto) {
            const prod = response.data.producto;
            const cantidad = response.data.cantidad || 1;
            const id_variante = prod.id_variante || null;
            
            console.log(`✅ AGREGANDO AL CARRITO: ${cantidad}x ${prod.nombre}`);
            agregarAlCarrito(prod, cantidad, id_variante);
            
            setMensajeVoz(`✅ Agregado: ${cantidad}x ${prod.nombre}`);
          }
        } else {
          setMensajeVoz(`⚠️ ${response.data.mensaje || 'No encontrado'}: "${textoCapturado}"`);
          console.warn('❌ Backend error:', response.data);
        }
      } catch (error) {
        console.error('❌ Error HTTP:', error);
        const mensajeError = error?.response?.data?.mensaje || error?.response?.data?.error || error.message || 'Error desconocido';
        setMensajeVoz(`❌ Error: ${mensajeError}`);
      }
    };

    recognition.onerror = (event) => {
      console.error('🎤 Error de voz:', event.error);
      const mensajes = {
        'no-speech': 'No se escuchó nada. Intenta de nuevo.',
        'audio-capture': 'No hay acceso al micrófono. Verifica los permisos.',
        'network': 'Error de conexión. Intenta de nuevo.'
      };
      setMensajeVoz(`❌ ${mensajes[event.error] || event.error}`);
    };

    recognition.onend = () => {
      console.log('🎤 Micrófono cerrado');
      setReconociendoVoz(false);
      setTimeout(() => setMensajeVoz(''), 5000);
    };

    try {
      recognition.start();
    } catch (error) {
      console.error('❌ Error iniciando voz:', error);
      setMensajeVoz('❌ Error al iniciar micrófono');
      setReconociendoVoz(false);
    }
  };

  const procesarVoz = procesarVozReal;

  // ========== CONFIRMAR VENTA ==========
  const confirmarVenta = async () => {
    if (!cajaAbierta) {
      alert('Abre una caja primero');
      return;
    }

    if (carrito.length === 0) {
      alert('El carrito está vacío');
      return;
    }

    try {
      setCargando(true);
      const detalles = carrito.map((item) => ({
        id_producto: item.id_producto,
        cantidad_vendida: item.cantidad,
        ...(item.id_variante && { id_variante: item.id_variante }),
      }));

      console.log('📦 Enviando venta:', { detalles, id_caja: cajaAbierta.id_caja });

      const response = await client.post('/ventas', {
        id_caja: cajaAbierta.id_caja,
        metodo_pago: metodoPago,
        detalles,
      });

      console.log('✅ Respuesta venta:', response.data);

      if (response.data.exito) {
        alert('✅ Venta registrada correctamente');
        setCarrito([]);
        obtenerProductos();
        obtenerCajaActual();
      }
    } catch (error) {
      console.error('❌ Error venta:', error);
      alert('Error: ' + (error?.response?.data?.error || error.message));
    } finally {
      setCargando(false);
    }
  };

  // ========== UTILIDADES ==========
  const aumentarCantidad = (idx) => {
    setCarrito(carrito.map((item, i) => i === idx ? { ...item, cantidad: item.cantidad + 1 } : item));
  };

  const disminuirCantidad = (idx) => {
    setCarrito(carrito.map((item, i) => i === idx && item.cantidad > 1 ? { ...item, cantidad: item.cantidad - 1 } : item));
  };

  const eliminarDelCarrito = (idx) => {
    setCarrito(carrito.filter((_, i) => i !== idx));
  };

  const total = carrito.reduce((sum, item) => sum + (item.precio_unitario_venta * item.cantidad), 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-4xl font-bold text-amber-900">🛒 Punto de Venta</h1>
        {!cajaAbierta && (
          <button
            onClick={abrirCaja}
            disabled={cargando}
            className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition disabled:opacity-50 font-semibold"
          >
            📂 Abrir Caja
          </button>
        )}
      </div>

      {cajaAbierta && (
        <div className="bg-green-100 border-l-4 border-green-600 p-4 rounded-lg shadow-md">
          <p className="font-semibold text-green-800">✓ Caja Abierta — {cajaAbierta.nombre_cajero}</p>
        </div>
      )}

      {mensajeVoz && (
        <div className={`p-4 rounded-lg shadow-md border-l-4 ${
          mensajeVoz.includes('✅') ? 'bg-green-100 border-green-600' :
          mensajeVoz.includes('❌') ? 'bg-red-100 border-red-600' :
          'bg-blue-100 border-blue-600'
        }`}>
          <p className="text-sm font-semibold">{mensajeVoz}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Productos */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex gap-2 mb-4">
            <input
              type="text"
              placeholder="🔍 Buscar producto..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="flex-1 px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
            />
            <button
              onClick={procesarVoz}
              disabled={reconociendoVoz}
              className={`px-6 py-3 rounded-lg transition font-semibold flex items-center gap-2 ${
                reconociendoVoz ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
              } text-white disabled:opacity-50`}
            >
              <Volume2 size={20} />
              {reconociendoVoz ? 'Escuchando...' : (recognitionSupported ? '🎤 Voz' : '🎙️ Demo')}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-96 overflow-y-auto bg-white p-4 rounded-lg shadow-md">
            {productos.length === 0 ? (
              <div className="col-span-3 text-gray-500 text-center py-8">⏳ Cargando productos...</div>
            ) : (
              productos
                .filter((p) => p.nombre_producto.toLowerCase().includes(busqueda.toLowerCase()))
                .map((producto) => {
                  // Si tiene variantes, mostrar solo el nombre base
                  const tieneVariantes = producto.variantes && producto.variantes.length > 0;
                  
                  return (
                    <button
                      key={producto.id_producto}
                      onClick={() => {
                        if (tieneVariantes) {
                          // Abrir modal de selección de variantes
                          abrirModalVariantes(
                            { id_producto: producto.id_producto, nombre: producto.nombre_producto },
                            producto.variantes.map(v => ({
                              id_variante: v.id_variante,
                              etiqueta: v.etiqueta,
                              precio: v.precio_venta,
                              stock: v.stock_variante
                            })),
                            1
                          );
                        } else {
                          // Agregar directamente si no tiene variantes
                          agregarAlCarrito(producto);
                        }
                      }}
                      className="bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-300 p-3 rounded-lg hover:border-amber-600 hover:shadow-lg transition text-left"
                    >
                      <p className="font-bold text-sm text-amber-900">{producto.nombre_producto}</p>
                      {tieneVariantes ? (
                        <p className="text-xs text-blue-600 font-semibold mt-1">
                          📦 {producto.variantes.length} tamaños
                        </p>
                      ) : (
                        <>
                          <p className="text-lg font-bold text-green-600">${producto.precio_venta}</p>
                          <p className="text-xs text-gray-600">Stock: {producto.cantidad_stock}</p>
                        </>
                      )}
                    </button>
                  );
                })
            )}
          </div>
        </div>

        {/* Carrito */}
        <div className="bg-white rounded-lg shadow-lg p-6 h-fit sticky top-6 border-2 border-amber-300">
          <h2 className="text-2xl font-bold text-amber-900 mb-4">🛒 Carrito</h2>

          <div className="space-y-2 max-h-64 overflow-y-auto mb-4 pb-4 border-b-2 border-amber-200">
            {carrito.length === 0 ? (
              <p className="text-gray-500 text-center py-6">Vacío</p>
            ) : (
              carrito.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between bg-amber-50 p-2 rounded gap-1 border border-amber-200">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-amber-900 truncate">{item.nombre_producto}</p>
                    <p className="text-xs text-gray-600">${item.precio_unitario_venta} × {item.cantidad}</p>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={() => disminuirCantidad(idx)}
                      className="p-1 bg-orange-300 hover:bg-orange-400 rounded text-white"
                    >
                      <ChevronDown size={14} />
                    </button>
                    <span className="text-xs font-bold w-5 text-center">{item.cantidad}</span>
                    <button
                      onClick={() => aumentarCantidad(idx)}
                      className="p-1 bg-orange-300 hover:bg-orange-400 rounded text-white"
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      onClick={() => eliminarDelCarrito(idx)}
                      className="text-red-600 hover:text-red-800 p-1 font-bold"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-sm font-semibold text-amber-900 mb-2">Método de pago</label>
              <select
                value={metodoPago}
                onChange={(e) => setMetodoPago(e.target.value)}
                className="w-full px-3 py-2 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-amber-50"
              >
                <option value="efectivo">💵 Efectivo</option>
                <option value="debito">💳 Débito</option>
                <option value="transferencia">🏦 Transferencia</option>
                <option value="qr">📱 QR</option>
              </select>
            </div>

            <div className="bg-gradient-to-br from-green-100 to-emerald-100 p-4 rounded-lg border-2 border-green-400">
              <p className="text-sm text-green-800">Total a pagar</p>
              <p className="text-3xl font-bold text-green-700">${total.toLocaleString('es-CL')}</p>
            </div>

            <button
              onClick={confirmarVenta}
              disabled={carrito.length === 0 || cargando}
              className="w-full bg-gradient-to-r from-green-600 to-emerald-600 text-white font-bold py-3 rounded-lg hover:from-green-700 hover:to-emerald-700 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
            >
              {cargando ? '⏳ Procesando...' : '✅ Confirmar Venta'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Selección de Variantes */}
      {modalVarianteAbierto && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-6 border-2 border-amber-300">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-amber-900">
                📦 Selecciona el tamaño
              </h2>
              <button
                onClick={() => setModalVarianteAbierto(false)}
                className="text-gray-600 hover:text-gray-900"
              >
                <X size={24} />
              </button>
            </div>

            {productoVariantes && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-amber-900 mb-1">Producto</label>
                  <p className="p-3 bg-amber-50 rounded border border-amber-200 font-semibold text-amber-900">
                    {productoVariantes.nombre}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-amber-900 mb-2">Tamaño / Variante</label>
                  <select
                    value={varianteSeleccionada || ''}
                    onChange={(e) => setVarianteSeleccionada(parseInt(e.target.value))}
                    className="w-full px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white font-semibold"
                  >
                    {variantesDisponibles.map((v) => (
                      <option key={v.id_variante} value={v.id_variante}>
                        {v.etiqueta} - ${v.precio} (Stock: {v.stock})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-amber-900 mb-2">Cantidad</label>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setCantidadVariante(Math.max(1, cantidadVariante - 1))}
                      className="px-4 py-2 bg-orange-300 hover:bg-orange-400 text-white rounded font-bold"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      value={cantidadVariante}
                      onChange={(e) => setCantidadVariante(Math.max(1, parseInt(e.target.value) || 1))}
                      className="flex-1 px-4 py-2 border-2 border-amber-300 rounded text-center font-bold text-lg bg-white"
                      min="1"
                    />
                    <button
                      onClick={() => setCantidadVariante(cantidadVariante + 1)}
                      className="px-4 py-2 bg-orange-300 hover:bg-orange-400 text-white rounded font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => setModalVarianteAbierto(false)}
                    className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={confirmarVariante}
                    disabled={!varianteSeleccionada}
                    className="flex-1 px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition disabled:opacity-50"
                  >
                    ✅ Agregar al Carrito
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}