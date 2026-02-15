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

// Abrir caja
const abrirCaja = async (req, res) => {
  try {
    const { nombre_cajero, monto_inicial } = req.body;
    const id_usuario = req.usuario.id_usuario;

    if (!nombre_cajero) {
      return res.status(400).json({ error: 'Nombre del cajero requerido' });
    }

    const dbAsync = promisifyDb(db);

    // Verificar si hay caja abierta del mismo usuario
    const cajaAbierta = await dbAsync.get(
      `SELECT id_caja FROM cajas WHERE id_usuario = ? AND estado_caja = 'abierta'`,
      [id_usuario]
    );

    if (cajaAbierta) {
      return res.status(400).json({ error: 'Ya hay una caja abierta para este usuario' });
    }

    const resultado = await dbAsync.run(
      `INSERT INTO cajas (fecha_apertura, id_usuario, nombre_cajero, estado_caja, monto_inicial)
       VALUES (CURRENT_TIMESTAMP, ?, ?, 'abierta', ?)`,
      [id_usuario, nombre_cajero, monto_inicial || 0]
    );

    res.status(201).json({
      exito: true,
      mensaje: 'Caja abierta correctamente',
      id_caja: resultado.lastID
    });
  } catch (err) {
    console.error('Error abriendo caja:', err);
    res.status(500).json({ error: 'Error al abrir caja' });
  }
};

// Cerrar caja
const cerrarCaja = async (req, res) => {
  try {
    const { id_caja } = req.params;
    const dbAsync = promisifyDb(db);

    // Obtener caja
    const caja = await dbAsync.get(
      `SELECT * FROM cajas WHERE id_caja = ?`,
      [id_caja]
    );

    if (!caja) {
      return res.status(404).json({ error: 'Caja no encontrada' });
    }

    if (caja.estado_caja === 'cerrada') {
      return res.status(400).json({ error: 'La caja ya está cerrada' });
    }

    // Calcular totales de ventas de esta caja
    const totales = await dbAsync.get(
      `SELECT 
        COUNT(*) as cantidad_ventas,
        COALESCE(SUM(monto_total), 0) as total_venta,
        COALESCE(SUM(monto_ganancia), 0) as ganancia
       FROM ventas
       WHERE id_caja = ?`,
      [id_caja]
    );

    // Actualizar caja
    await dbAsync.run(
      `UPDATE cajas 
       SET estado_caja = 'cerrada', 
           fecha_cierre = CURRENT_TIMESTAMP,
           total_ventas = ?,
           total_ganancia = ?
       WHERE id_caja = ?`,
      [totales.total_venta || 0, totales.ganancia || 0, id_caja]
    );

    res.json({
      exito: true,
      mensaje: 'Caja cerrada correctamente',
      totales: {
        cantidad_ventas: totales.cantidad_ventas || 0,
        total_venta: totales.total_venta || 0,
        ganancia: totales.ganancia || 0
      }
    });
  } catch (err) {
    console.error('Error cerrando caja:', err);
    res.status(500).json({ error: 'Error al cerrar caja' });
  }
};

// Obtener caja actual abierta del usuario
const obtenerCajaActual = async (req, res) => {
  try {
    const id_usuario = req.usuario.id_usuario;
    const dbAsync = promisifyDb(db);

    const caja = await dbAsync.get(
      `SELECT * FROM cajas WHERE id_usuario = ? AND estado_caja = 'abierta'`,
      [id_usuario]
    );

    if (!caja) {
      return res.status(404).json({ error: 'No hay caja abierta' });
    }

    res.json({
      exito: true,
      caja
    });
  } catch (err) {
    console.error('Error obteniendo caja actual:', err);
    res.status(500).json({ error: 'Error al obtener caja' });
  }
};

// Listar cajas
const listarCajas = async (req, res) => {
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
    console.error('Error listando cajas:', err);
    res.status(500).json({ error: 'Error al listar cajas' });
  }
};

// Obtener caja por ID
const obtenerCaja = async (req, res) => {
  try {
    const { id_caja } = req.params;
    const dbAsync = promisifyDb(db);

    const caja = await dbAsync.get(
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
       WHERE c.id_caja = ?`,
      [id_caja]
    );

    if (!caja) {
      return res.status(404).json({ error: 'Caja no encontrada' });
    }

    // Obtener detalles de ventas de esta caja
    const ventas = await dbAsync.all(
      `SELECT 
        v.id_venta,
        v.fecha_venta,
        v.metodo_pago,
        v.monto_total,
        v.monto_ganancia
       FROM ventas v
       WHERE v.id_caja = ?
       ORDER BY v.fecha_venta DESC`,
      [id_caja]
    );

    res.json({
      exito: true,
      caja: {
        ...caja,
        ventas
      }
    });
  } catch (err) {
    console.error('Error obteniendo caja:', err);
    res.status(500).json({ error: 'Error al obtener caja' });
  }
};

// Eliminar caja (solo si está cerrada)
const eliminarCaja = async (req, res) => {
  try {
    const { id_caja } = req.params;
    const dbAsync = promisifyDb(db);

    const caja = await dbAsync.get(
      `SELECT estado_caja FROM cajas WHERE id_caja = ?`,
      [id_caja]
    );

    if (!caja) {
      return res.status(404).json({ error: 'Caja no encontrada' });
    }

    if (caja.estado_caja === 'abierta') {
      return res.status(400).json({ error: 'No se puede eliminar una caja abierta' });
    }

    await dbAsync.run(
      `DELETE FROM cajas WHERE id_caja = ?`,
      [id_caja]
    );

    res.json({
      exito: true,
      mensaje: 'Caja eliminada correctamente'
    });
  } catch (err) {
    console.error('Error eliminando caja:', err);
    res.status(500).json({ error: 'Error al eliminar caja' });
  }
};

module.exports = {
  abrirCaja,
  cerrarCaja,
  obtenerCajaActual,
  listarCajas,
  obtenerCaja,
  eliminarCaja
};