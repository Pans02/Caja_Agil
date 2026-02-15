const db = require('../../data/db');

function promisifyDb(db) {
  return {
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

// ==================== DASHBOARD ====================
const dashboard = async (req, res) => {
  try {
    const dbAsync = promisifyDb(db);
    
    // Fecha de hoy
    const hoy = new Date().toISOString().split('T')[0];

    // ===== DATOS DE HOY =====
    const ventasHoy = await dbAsync.all(
      `SELECT id_venta, monto_total, monto_ganancia, metodo_pago
       FROM ventas
       WHERE DATE(fecha_venta) = ?
       ORDER BY fecha_venta DESC`,
      [hoy]
    );

    let totalVentasHoy = 0;
    let totalGananciaHoy = 0;
    
    for (const v of ventasHoy) {
      totalVentasHoy += v.monto_total || 0;
      totalGananciaHoy += v.monto_ganancia || 0;
    }

    // ===== DATOS DEL MES =====
    const mesActual = hoy.substring(0, 7); // YYYY-MM
    
    const ventasMes = await dbAsync.all(
      `SELECT monto_total, monto_ganancia
       FROM ventas
       WHERE DATE(fecha_venta) LIKE ?`,
      [mesActual + '%']
    );

    let totalGananciaMes = 0;
    for (const v of ventasMes) {
      totalGananciaMes += v.monto_ganancia || 0;
    }

    // ===== CAJA ACTUAL =====
    const cajaActual = await dbAsync.get(
      `SELECT * FROM cajas 
       WHERE estado_caja = 'abierta'
       ORDER BY fecha_apertura DESC
       LIMIT 1`
    );

    // ===== PRODUCTOS CON STOCK BAJO (INCLUYENDO VARIANTES) =====
    const productosStockBajo = await dbAsync.all(
      `SELECT 
        p.id_producto, 
        p.nombre_producto,
        MAX(v.stock_variante) as stock_max,
        MIN(v.stock_variante) as stock_min,
        COUNT(DISTINCT v.id_variante) as total_variantes,
        p.cantidad_alerta_baja
       FROM productos p
       LEFT JOIN variantes_productos v ON p.id_producto = v.id_producto
       WHERE v.stock_variante < 10 OR (v.stock_variante IS NULL AND p.cantidad_stock < 10)
       GROUP BY p.id_producto
       ORDER BY stock_min ASC
       LIMIT 10`
    );

    // ===== TOP PRODUCTOS VENDIDOS HOY =====
    const productosTopHoy = await dbAsync.all(
      `SELECT 
        p.nombre_producto,
        SUM(dv.cantidad_vendida) as cantidad_vendida,
        SUM(dv.subtotal) as total_vendido,
        COUNT(DISTINCT dv.id_venta) as num_ventas
       FROM detalle_ventas dv
       JOIN productos p ON dv.id_producto = p.id_producto
       JOIN ventas v ON dv.id_venta = v.id_venta
       WHERE DATE(v.fecha_venta) = ?
       GROUP BY dv.id_producto
       ORDER BY cantidad_vendida DESC
       LIMIT 5`,
      [hoy]
    );

    res.json({
      exito: true,
      hoy: {
        total: totalVentasHoy,
        ganancia: totalGananciaHoy,
        ventas: ventasHoy.length
      },
      mes: {
        ganancia: totalGananciaMes
      },
      caja_actual: cajaActual || null,
      alertas: {
        productos_stock_bajo: productosStockBajo.length
      },
      productos_stock_bajo: productosStockBajo,
      productos_top_hoy: productosTopHoy
    });
  } catch (err) {
    console.error('Error en dashboard:', err);
    res.status(500).json({ error: 'Error al generar dashboard' });
  }
};

// ==================== REPORTE DIARIO ====================
const reporteDiario = async (req, res) => {
  try {
    const { fecha } = req.query;
    const dbAsync = promisifyDb(db);

    const fechaFiltro = fecha || new Date().toISOString().split('T')[0];

    const ventas = await dbAsync.all(
      `SELECT id_venta, monto_total, monto_ganancia, metodo_pago, fecha_venta
       FROM ventas
       WHERE DATE(fecha_venta) = ?
       ORDER BY fecha_venta DESC`,
      [fechaFiltro]
    );

    let totalVenta = 0;
    let totalGanancia = 0;

    for (const v of ventas) {
      totalVenta += v.monto_total || 0;
      totalGanancia += v.monto_ganancia || 0;
    }

    res.json({
      exito: true,
      fecha: fechaFiltro,
      resumen: {
        total_venta: totalVenta,
        ganancia_neta: totalGanancia,
        cantidad_ventas: ventas.length
      },
      ventas
    });
  } catch (err) {
    console.error('Error en reporte diario:', err);
    res.status(500).json({ error: 'Error al generar reporte' });
  }
};

// ==================== REPORTE MENSUAL ====================
const reporteMensual = async (req, res) => {
  try {
    const { mes } = req.query;
    const dbAsync = promisifyDb(db);

    const mesFiltro = mes || new Date().toISOString().substring(0, 7);

    const ventas = await dbAsync.all(
      `SELECT monto_total, monto_ganancia, fecha_venta
       FROM ventas
       WHERE DATE(fecha_venta) LIKE ?
       ORDER BY fecha_venta DESC`,
      [mesFiltro + '%']
    );

    let totalVenta = 0;
    let totalGanancia = 0;

    for (const v of ventas) {
      totalVenta += v.monto_total || 0;
      totalGanancia += v.monto_ganancia || 0;
    }

    res.json({
      exito: true,
      mes: mesFiltro,
      resumen: {
        total_venta: totalVenta,
        ganancia_neta: totalGanancia,
        cantidad_ventas: ventas.length
      }
    });
  } catch (err) {
    console.error('Error en reporte mensual:', err);
    res.status(500).json({ error: 'Error al generar reporte' });
  }
};

// ==================== REPORTE DE CAJAS ====================
const reporteCajas = async (req, res) => {
  try {
    const dbAsync = promisifyDb(db);

    const cajas = await dbAsync.all(
      `SELECT 
        c.id_caja,
        c.fecha_apertura,
        c.fecha_cierre,
        c.nombre_cajero,
        c.estado_caja,
        c.monto_inicial,
        c.total_ventas,
        c.total_ganancia,
        u.usuario,
        u.nombre
       FROM cajas c
       JOIN usuarios u ON c.id_usuario = u.id_usuario
       ORDER BY c.fecha_apertura DESC`
    );

    res.json({
      exito: true,
      cantidad: cajas.length,
      cajas
    });
  } catch (err) {
    console.error('Error en reporte cajas:', err);
    res.status(500).json({ error: 'Error al generar reporte' });
  }
};

// ==================== REPORTE DE PRODUCTOS ====================
const reporteProductos = async (req, res) => {
  try {
    const dbAsync = promisifyDb(db);

    const productos = await dbAsync.all(
      `SELECT 
        p.id_producto,
        p.nombre_producto,
        p.cantidad_stock,
        p.precio_venta,
        COUNT(DISTINCT dv.id_venta) as veces_vendido,
        SUM(dv.cantidad_vendida) as total_vendido
       FROM productos p
       LEFT JOIN detalle_ventas dv ON p.id_producto = dv.id_producto
       GROUP BY p.id_producto
       ORDER BY total_vendido DESC`
    );

    res.json({
      exito: true,
      cantidad: productos.length,
      productos
    });
  } catch (err) {
    console.error('Error en reporte productos:', err);
    res.status(500).json({ error: 'Error al generar reporte' });
  }
};

// ==================== REPORTE DE GANANCIAS ====================
const reporteGanancias = async (req, res) => {
  try {
    const dbAsync = promisifyDb(db);

    // Ganancias por día (últimos 30 días)
    const gananciasHoy = await dbAsync.all(
      `SELECT 
        DATE(fecha_venta) as fecha,
        SUM(monto_total) as total_ventas,
        SUM(monto_ganancia) as ganancia
       FROM ventas
       WHERE fecha_venta >= datetime('now', '-30 days')
       GROUP BY DATE(fecha_venta)
       ORDER BY fecha DESC`
    );

    res.json({
      exito: true,
      ganancias_diarias: gananciasHoy
    });
  } catch (err) {
    console.error('Error en reporte ganancias:', err);
    res.status(500).json({ error: 'Error al generar reporte' });
  }
};

// ==================== REPORTE DE MÉTODOS DE PAGO ====================
const reporteMetodosPago = async (req, res) => {
  try {
    const dbAsync = promisifyDb(db);

    const metodos = await dbAsync.all(
      `SELECT 
        metodo_pago,
        COUNT(*) as cantidad,
        SUM(monto_total) as total
       FROM ventas
       GROUP BY metodo_pago
       ORDER BY total DESC`
    );

    res.json({
      exito: true,
      metodos_pago: metodos
    });
  } catch (err) {
    console.error('Error en reporte métodos pago:', err);
    res.status(500).json({ error: 'Error al generar reporte' });
  }
};

module.exports = {
  dashboard,
  reporteDiario,
  reporteMensual,
  reporteCajas,
  reporteProductos,
  reporteGanancias,
  reporteMetodosPago
};