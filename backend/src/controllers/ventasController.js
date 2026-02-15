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

// Crear venta con decremento automático de cajas_sala
const crearVenta = async (req, res) => {
  try {
    const { id_caja, detalles, metodo_pago } = req.body;

    if (!id_caja || !detalles || detalles.length === 0) {
      return res.status(400).json({ error: 'Caja y detalles requeridos' });
    }

    const dbAsync = promisifyDb(db);

    // Validar que la caja existe y está abierta
    const caja = await dbAsync.get(
      `SELECT id_caja FROM cajas WHERE id_caja = ? AND estado_caja = 'abierta'`,
      [id_caja]
    );

    if (!caja) {
      return res.status(400).json({ error: 'La caja no está abierta' });
    }

    let montoTotalVenta = 0;
    let montoTotalCosto = 0;
    let montoGanancia = 0;
    const detallesValidados = [];

    // Validar y preparar detalles
    for (const detalle of detalles) {
      const { id_producto, id_variante, cantidad_vendida } = detalle;

      let producto;
      let precio;
      let precioCompra;
      let stock;
      let nombre;

      if (id_variante) {
        // Si viene variante, buscar en variantes_productos
        producto = await dbAsync.get(
          `SELECT v.id_variante, v.etiqueta, v.cantidad_valor, v.unidad_medida, v.precio_compra, v.precio_venta, 
                  v.stock_variante, v.unidades_por_caja, v.cajas_bodega, v.cajas_sala,
                  p.id_producto, p.nombre_producto
           FROM variantes_productos v
           JOIN productos p ON v.id_producto = p.id_producto
           WHERE v.id_variante = ?`,
          [id_variante]
        );

        if (!producto) {
          return res.status(404).json({ error: `Variante ${id_variante} no encontrada` });
        }

        precio = producto.precio_venta;
        precioCompra = producto.precio_compra;
        stock = producto.stock_variante;
        nombre = `${producto.nombre_producto} ${producto.etiqueta}`;
      } else {
        // Si no viene variante, buscar en productos
        producto = await dbAsync.get(
          `SELECT id_producto, precio_venta, precio_compra, cantidad_stock, nombre_producto
           FROM productos WHERE id_producto = ?`,
          [id_producto]
        );

        if (!producto) {
          return res.status(404).json({ error: `Producto ${id_producto} no encontrado` });
        }

        precio = producto.precio_venta;
        precioCompra = producto.precio_compra;
        stock = producto.cantidad_stock;
        nombre = producto.nombre_producto;
      }

      // Validar stock
      if (stock < cantidad_vendida) {
        return res.status(400).json({
          error: `Stock insuficiente para ${nombre}. Disponible: ${stock}`
        });
      }

      const subtotalVenta = precio * cantidad_vendida;
      const subtotalCosto = precioCompra * cantidad_vendida;
      const gananciaLinea = subtotalVenta - subtotalCosto;

      detallesValidados.push({
        id_producto: producto.id_producto,
        id_variante: id_variante || null,
        nombre,
        cantidad_vendida,
        precio_unitario_venta: precio,
        precio_unitario_costo: precioCompra,
        subtotal_venta: subtotalVenta,
        subtotal_costo: subtotalCosto,
        ganancia_linea: gananciaLinea,
        unidades_por_caja: producto.unidades_por_caja,
        cajas_sala: producto.cajas_sala
      });

      montoTotalVenta += subtotalVenta;
      montoTotalCosto += subtotalCosto;
      montoGanancia += gananciaLinea;
    }

    // Iniciar transacción
    await new Promise((resolve, reject) => {
      db.run('BEGIN TRANSACTION', (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    try {
      // Insertar venta
      const resultadoVenta = await dbAsync.run(
        `INSERT INTO ventas (id_caja, fecha_venta, monto_total, monto_ganancia, metodo_pago)
         VALUES (?, CURRENT_TIMESTAMP, ?, ?, ?)`,
        [id_caja, montoTotalVenta, montoGanancia, metodo_pago || 'efectivo']
      );

      const id_venta = resultadoVenta.lastID;

      // Insertar detalles y actualizar stock
      for (const detalle of detallesValidados) {
        await dbAsync.run(
          `INSERT INTO detalle_ventas (id_venta, id_producto, id_variante, cantidad_vendida, precio_unitario, precio_compra, subtotal)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id_venta, detalle.id_producto, detalle.id_variante, detalle.cantidad_vendida, 
           detalle.precio_unitario_venta, detalle.precio_unitario_costo, detalle.subtotal_venta]
        );

        // Actualizar stock según si es variante o producto base
        if (detalle.id_variante) {
          // Decrementar stock_variante
          await dbAsync.run(
            `UPDATE variantes_productos SET stock_variante = stock_variante - ? WHERE id_variante = ?`,
            [detalle.cantidad_vendida, detalle.id_variante]
          );

          // Decrementar cajas_sala automáticamente
          const unidadesPorCaja = detalle.unidades_por_caja || 1;
          const cajasADecrementar = Math.floor(detalle.cantidad_vendida / unidadesPorCaja);
          
          if (cajasADecrementar > 0) {
            await dbAsync.run(
              `UPDATE variantes_productos SET cajas_sala = cajas_sala - ? WHERE id_variante = ?`,
              [cajasADecrementar, detalle.id_variante]
            );
          }
        } else {
          // Decrementar cantidad_stock en productos
          await dbAsync.run(
            `UPDATE productos SET cantidad_stock = cantidad_stock - ? WHERE id_producto = ?`,
            [detalle.cantidad_vendida, detalle.id_producto]
          );
        }
      }

      // Actualizar caja con totales
      await dbAsync.run(
        `UPDATE cajas SET total_ventas = total_ventas + ?, total_ganancia = total_ganancia + ? WHERE id_caja = ?`,
        [montoTotalVenta, montoGanancia, id_caja]
      );

      // Confirmar transacción
      await new Promise((resolve, reject) => {
        db.run('COMMIT', (err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      res.status(201).json({
        exito: true,
        mensaje: 'Venta registrada correctamente',
        id_venta,
        resumen: {
          monto_total: montoTotalVenta,
          monto_ganancia: montoGanancia
        }
      });
    } catch (err) {
      await new Promise((resolve) => {
        db.run('ROLLBACK', () => resolve());
      });
      throw err;
    }
  } catch (err) {
    console.error('Error creando venta:', err);
    res.status(500).json({ error: 'Error al registrar venta' });
  }
};

// Listar ventas
const listarVentas = async (req, res) => {
  try {
    const { id_caja } = req.query;
    const dbAsync = promisifyDb(db);

    let query = `SELECT * FROM ventas`;
    let params = [];

    if (id_caja) {
      query += ` WHERE id_caja = ?`;
      params.push(id_caja);
    }

    query += ` ORDER BY fecha_venta DESC`;

    const ventas = await dbAsync.all(query, params);

    res.json({
      exito: true,
      cantidad: ventas.length,
      ventas
    });
  } catch (err) {
    console.error('Error listando ventas:', err);
    res.status(500).json({ error: 'Error al listar ventas' });
  }
};

// Obtener venta por ID con detalles
const obtenerVenta = async (req, res) => {
  try {
    const { id_venta } = req.params;
    const dbAsync = promisifyDb(db);

    const venta = await dbAsync.get(
      `SELECT * FROM ventas WHERE id_venta = ?`,
      [id_venta]
    );

    if (!venta) {
      return res.status(404).json({ error: 'Venta no encontrada' });
    }

    const detalles = await dbAsync.all(
      `SELECT dv.*, p.nombre_producto FROM detalle_ventas dv
       JOIN productos p ON dv.id_producto = p.id_producto
       WHERE dv.id_venta = ?`,
      [id_venta]
    );

    res.json({
      exito: true,
      venta: {
        ...venta,
        detalles
      }
    });
  } catch (err) {
    console.error('Error obteniendo venta:', err);
    res.status(500).json({ error: 'Error al obtener venta' });
  }
};

module.exports = {
  crearVenta,
  listarVentas,
  obtenerVenta
};