const db = require('../../data/db');

function promisifyDb(db) {
  return {
    run: (sql, params = []) => new Promise((res, rej) =>
      db.run(sql, params, function(err) {
        if (err) return rej(err);
        res({ lastID: this.lastID, changes: this.changes });
      })
    ),
    get: (sql, params = []) => new Promise((res, rej) =>
      db.get(sql, params, (err, row) => {
        if (err) return rej(err);
        res(row);
      })
    ),
    all: (sql, params = []) => new Promise((res, rej) =>
      db.all(sql, params, (err, rows) => {
        if (err) return rej(err);
        res(rows);
      })
    )
  };
}

// Listar todos los productos con variantes anidadas
const listarProductos = async (req, res) => {
  try {
    const dbAsync = promisifyDb(db);
    const productos = await dbAsync.all(
      `SELECT id_producto, nombre_producto, sku, unidad_base, usa_variantes, 
              precio_compra, precio_venta, cantidad_stock, cantidad_alerta_baja, fecha_actualizacion
       FROM productos
       ORDER BY nombre_producto ASC`
    );

    // Para cada producto, obtener sus variantes
    const productosConVariantes = await Promise.all(
      productos.map(async (prod) => {
        const variantes = await dbAsync.all(
          `SELECT id_variante, etiqueta, cantidad_valor, unidad_medida, precio_compra, precio_venta, 
                  stock_variante, unidades_por_caja, cajas_bodega, cajas_sala, unidades_sueltas
           FROM variantes_productos
           WHERE id_producto = ?
           ORDER BY unidad_medida, cantidad_valor ASC`,
          [prod.id_producto]
        );
        return {
          ...prod,
          variantes: variantes.length > 0 ? variantes : []
        };
      })
    );

    res.json({
      exito: true,
      cantidad: productosConVariantes.length,
      productos: productosConVariantes
    });
  } catch (err) {
    console.error('Error listando productos:', err);
    res.status(500).json({ error: 'Error al listar productos' });
  }
};

// Obtener producto por ID con sus variantes
const obtenerProducto = async (req, res) => {
  try {
    const { id_producto } = req.params;
    const dbAsync = promisifyDb(db);

    const producto = await dbAsync.get(
      `SELECT * FROM productos WHERE id_producto = ?`,
      [id_producto]
    );

    if (!producto) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }

    const variantes = await dbAsync.all(
      `SELECT id_variante, etiqueta, cantidad_valor, unidad_medida, precio_compra, precio_venta, 
              stock_variante, unidades_por_caja, cajas_bodega, cajas_sala, unidades_sueltas
       FROM variantes_productos
       WHERE id_producto = ?
       ORDER BY unidad_medida, cantidad_valor ASC`,
      [id_producto]
    );

    res.json({
      exito: true,
      producto: {
        ...producto,
        variantes: variantes.length > 0 ? variantes : []
      }
    });
  } catch (err) {
    console.error('Error obteniendo producto:', err);
    res.status(500).json({ error: 'Error al obtener producto' });
  }
};

// Crear producto
const crearProducto = async (req, res) => {
  try {
    const { nombre_producto, sku, unidad_base, precio_compra, precio_venta, cantidad_alerta_baja } = req.body;

    if (!nombre_producto || !unidad_base) {
      return res.status(400).json({ error: 'Nombre y unidad base son requeridos' });
    }

    const dbAsync = promisifyDb(db);

    const resultado = await dbAsync.run(
      `INSERT INTO productos (nombre_producto, sku, unidad_base, usa_variantes, precio_compra, precio_venta, cantidad_alerta_baja)
       VALUES (?, ?, ?, 1, ?, ?, ?)`,
      [nombre_producto, sku || null, unidad_base, precio_compra || 0, precio_venta || 0, cantidad_alerta_baja || 5]
    );

    res.status(201).json({
      exito: true,
      mensaje: 'Producto creado correctamente',
      id_producto: resultado.lastID
    });
  } catch (err) {
    console.error('Error creando producto:', err);
    res.status(500).json({ error: 'Error al crear producto' });
  }
};

// Actualizar producto
const actualizarProducto = async (req, res) => {
  try {
    const { id_producto } = req.params;
    const { nombre_producto, sku, unidad_base, precio_compra, precio_venta, cantidad_alerta_baja } = req.body;

    const dbAsync = promisifyDb(db);

    const resultado = await dbAsync.run(
      `UPDATE productos 
       SET nombre_producto = COALESCE(?, nombre_producto),
           sku = COALESCE(?, sku),
           unidad_base = COALESCE(?, unidad_base),
           precio_compra = COALESCE(?, precio_compra),
           precio_venta = COALESCE(?, precio_venta),
           cantidad_alerta_baja = COALESCE(?, cantidad_alerta_baja),
           fecha_actualizacion = CURRENT_TIMESTAMP
       WHERE id_producto = ?`,
      [nombre_producto, sku, unidad_base, precio_compra, precio_venta, cantidad_alerta_baja, id_producto]
    );

    if (resultado.changes === 0) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }

    res.json({ exito: true, mensaje: 'Producto actualizado' });
  } catch (err) {
    console.error('Error actualizando producto:', err);
    res.status(500).json({ error: 'Error al actualizar producto' });
  }
};

// Eliminar producto
const eliminarProducto = async (req, res) => {
  try {
    const { id_producto } = req.params;
    const dbAsync = promisifyDb(db);

    // Verificar que no tenga variantes
    const tieneVariantes = await dbAsync.get(
      `SELECT COUNT(*) as count FROM variantes_productos WHERE id_producto = ?`,
      [id_producto]
    );

    if (tieneVariantes.count > 0) {
      return res.status(400).json({ error: 'Elimina las variantes primero' });
    }

    const resultado = await dbAsync.run(
      `DELETE FROM productos WHERE id_producto = ?`,
      [id_producto]
    );

    if (resultado.changes === 0) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }

    res.json({ exito: true, mensaje: 'Producto eliminado' });
  } catch (err) {
    console.error('Error eliminando producto:', err);
    res.status(500).json({ error: 'Error al eliminar producto' });
  }
};

// ==================== VARIANTES ====================

// Crear variante con cajas_bodega y cajas_sala
const crearVariante = async (req, res) => {
  try {
    const { id_producto } = req.params;
    const { 
      etiqueta, 
      cantidad_valor, 
      unidad_medida, 
      precio_compra, 
      precio_venta, 
      stock_variante,
      unidades_por_caja,
      cajas_bodega,
      cajas_sala
    } = req.body;

    if (!cantidad_valor || !unidad_medida || !precio_venta) {
      return res.status(400).json({ error: 'Campos obligatorios faltantes' });
    }

    const dbAsync = promisifyDb(db);

    // Verificar que el producto existe
    const producto = await dbAsync.get(
      `SELECT id_producto FROM productos WHERE id_producto = ?`,
      [id_producto]
    );

    if (!producto) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }

    // Calcular stock total desde cajas
    const unidadesPorCaja = unidades_por_caja || 1;
    const stockTotal = ((cajas_bodega || 0) + (cajas_sala || 0)) * unidadesPorCaja;

    const resultado = await dbAsync.run(
      `INSERT INTO variantes_productos 
       (id_producto, etiqueta, cantidad_valor, unidad_medida, precio_compra, precio_venta, 
        stock_variante, unidades_por_caja, cajas_bodega, cajas_sala, unidades_sueltas)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        id_producto, 
        etiqueta, 
        cantidad_valor, 
        unidad_medida, 
        precio_compra || 0, 
        precio_venta,
        stockTotal,
        unidadesPorCaja,
        cajas_bodega || 0,
        cajas_sala || 0
      ]
    );

    res.status(201).json({
      exito: true,
      mensaje: 'Variante creada correctamente',
      id_variante: resultado.lastID
    });
  } catch (err) {
    console.error('Error creando variante:', err);
    res.status(500).json({ error: 'Error al crear variante' });
  }
};

// Actualizar stock de variante (PATCH)
const actualizarStock = async (req, res) => {
  try {
    const { id_producto, id_variante } = req.params;
    const { cajas_bodega, cajas_sala } = req.body;

    const dbAsync = promisifyDb(db);

    // Obtener variante actual
    const variante = await dbAsync.get(
      `SELECT unidades_por_caja FROM variantes_productos WHERE id_variante = ? AND id_producto = ?`,
      [id_variante, id_producto]
    );

    if (!variante) {
      return res.status(404).json({ error: 'Variante no encontrada' });
    }

    const unidadesPorCaja = variante.unidades_por_caja || 1;
    const nuevoStock = ((cajas_bodega || 0) + (cajas_sala || 0)) * unidadesPorCaja;

    const resultado = await dbAsync.run(
      `UPDATE variantes_productos 
       SET stock_variante = ?,
           cajas_bodega = COALESCE(?, cajas_bodega),
           cajas_sala = COALESCE(?, cajas_sala)
       WHERE id_variante = ? AND id_producto = ?`,
      [nuevoStock, cajas_bodega, cajas_sala, id_variante, id_producto]
    );

    if (resultado.changes === 0) {
      return res.status(404).json({ error: 'Variante no encontrada' });
    }

    res.json({ exito: true, mensaje: 'Stock actualizado', stock: nuevoStock });
  } catch (err) {
    console.error('Error actualizando stock:', err);
    res.status(500).json({ error: 'Error al actualizar stock' });
  }
};

// Actualizar variante completa (PUT)
const actualizarVariante = async (req, res) => {
  try {
    const { id_producto, id_variante } = req.params;
    const { etiqueta, cantidad_valor, unidad_medida, precio_compra, precio_venta, unidades_por_caja, cajas_bodega, cajas_sala } = req.body;

    const dbAsync = promisifyDb(db);

    // Obtener variante para validar que existe
    const variante = await dbAsync.get(
      `SELECT unidades_por_caja FROM variantes_productos WHERE id_variante = ? AND id_producto = ?`,
      [id_variante, id_producto]
    );

    if (!variante) {
      return res.status(404).json({ error: 'Variante no encontrada' });
    }

    // Calcular nuevo stock si se actualizan cajas
    const unidadesPorCaja = unidades_por_caja || variante.unidades_por_caja || 1;
    const nuevoStock = ((cajas_bodega || 0) + (cajas_sala || 0)) * unidadesPorCaja;

    const resultado = await dbAsync.run(
      `UPDATE variantes_productos 
       SET etiqueta = COALESCE(?, etiqueta),
           cantidad_valor = COALESCE(?, cantidad_valor),
           unidad_medida = COALESCE(?, unidad_medida),
           precio_compra = COALESCE(?, precio_compra),
           precio_venta = COALESCE(?, precio_venta),
           unidades_por_caja = COALESCE(?, unidades_por_caja),
           cajas_bodega = COALESCE(?, cajas_bodega),
           cajas_sala = COALESCE(?, cajas_sala),
           stock_variante = ?
       WHERE id_variante = ? AND id_producto = ?`,
      [etiqueta, cantidad_valor, unidad_medida, precio_compra, precio_venta, unidades_por_caja, cajas_bodega, cajas_sala, nuevoStock, id_variante, id_producto]
    );

    if (resultado.changes === 0) {
      return res.status(404).json({ error: 'Variante no encontrada' });
    }

    res.json({ exito: true, mensaje: 'Variante actualizada', stock: nuevoStock });
  } catch (err) {
    console.error('Error actualizando variante:', err);
    res.status(500).json({ error: 'Error al actualizar variante' });
  }
};

// Eliminar variante
const eliminarVariante = async (req, res) => {
  try {
    const { id_producto, id_variante } = req.params;
    const dbAsync = promisifyDb(db);

    const resultado = await dbAsync.run(
      `DELETE FROM variantes_productos WHERE id_variante = ? AND id_producto = ?`,
      [id_variante, id_producto]
    );

    if (resultado.changes === 0) {
      return res.status(404).json({ error: 'Variante no encontrada' });
    }

    res.json({ exito: true, mensaje: 'Variante eliminada' });
  } catch (err) {
    console.error('Error eliminando variante:', err);
    res.status(500).json({ error: 'Error al eliminar variante' });
  }
};

// Ajustar stock del producto base (cantidad_stock)
const ajustarStock = async (req, res) => {
  try {
    const { id_producto } = req.params;
    const { cantidad_stock } = req.body;

    const dbAsync = promisifyDb(db);

    const resultado = await dbAsync.run(
      `UPDATE productos SET cantidad_stock = ? WHERE id_producto = ?`,
      [cantidad_stock, id_producto]
    );

    if (resultado.changes === 0) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }

    res.json({ exito: true, mensaje: 'Stock del producto actualizado', cantidad_stock });
  } catch (err) {
    console.error('Error ajustando stock:', err);
    res.status(500).json({ error: 'Error al ajustar stock' });
  }
};

// Obtener productos con stock bajo
const productosConStockBajo = async (req, res) => {
  try {
    const dbAsync = promisifyDb(db);

    const productos = await dbAsync.all(
      `SELECT p.id_producto, p.nombre_producto, p.cantidad_stock,
              v.id_variante, v.etiqueta, v.stock_variante, v.cajas_bodega, v.cajas_sala
       FROM productos p
       LEFT JOIN variantes_productos v ON p.id_producto = v.id_producto
       WHERE p.cantidad_stock < 5 OR (v.stock_variante IS NOT NULL AND v.stock_variante < 5)
       ORDER BY p.nombre_producto, v.etiqueta`
    );

    res.json({
      exito: true,
      cantidad: productos.length,
      productos
    });
  } catch (err) {
    console.error('Error obteniendo productos con stock bajo:', err);
    res.status(500).json({ error: 'Error al obtener productos con stock bajo' });
  }
};

module.exports = {
  listarProductos,
  obtenerProducto,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
  ajustarStock,
  crearVariante,
  actualizarStock,
  actualizarVariante,
  productosConStockBajo,
  eliminarVariante
};