const db = require('./db');
const bcrypt = require('bcryptjs');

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

async function insertarDatos() {
  const dbAsync = promisifyDb(db);

  try {
    console.log('🌱 Iniciando seed de datos...');

    // Verificar si ya existen usuarios
    const usuariosExistentes = await dbAsync.all('SELECT COUNT(*) as count FROM usuarios');
    
    if (usuariosExistentes[0].count > 0) {
      console.log('✅ Ya hay usuarios en la base de datos. Saltando seed.');
      return;
    }

    // ==================== INSERTAR USUARIOS ====================
    
    const salt = await bcrypt.genSalt(10);
    
    // Administrador
    const contrasenaAdmin = await bcrypt.hash('admin123', salt);
    await dbAsync.run(
      `INSERT INTO usuarios (usuario, contrasena, id_rol, nombre, activo)
       VALUES (?, ?, (SELECT id_rol FROM roles WHERE nombre_rol = 'administrador'), ?, 1)`,
      ['admin', contrasenaAdmin, 'Administrador']
    );
    console.log('✅ Usuario administrador: admin / admin123');

    // Cajero
    const contrasenaCajero = await bcrypt.hash('cajero123', salt);
    await dbAsync.run(
      `INSERT INTO usuarios (usuario, contrasena, id_rol, nombre, activo)
       VALUES (?, ?, (SELECT id_rol FROM roles WHERE nombre_rol = 'cajero'), ?, 1)`,
      ['cajero1', contrasenaCajero, 'Carlos Pérez']
    );
    console.log('✅ Usuario cajero: cajero1 / cajero123');

    // Bodeguero
    const contrasenaBodyeguero = await bcrypt.hash('bodeguero123', salt);
    await dbAsync.run(
      `INSERT INTO usuarios (usuario, contrasena, id_rol, nombre, activo)
       VALUES (?, ?, (SELECT id_rol FROM roles WHERE nombre_rol = 'bodeguero'), ?, 1)`,
      ['bodeguero1', contrasenaBodyeguero, 'Juan López']
    );
    console.log('✅ Usuario bodeguero: bodeguero1 / bodeguero123');

    // ==================== INSERTAR PRODUCTOS BASE ====================
    
    const productos = [
      { nombre: 'Coca Cola', unidad: 'ml' },
      { nombre: 'Agua Mineral', unidad: 'ml' },
      { nombre: 'Jugo Natural', unidad: 'ml' },
      { nombre: 'Leche', unidad: 'ml' },
      { nombre: 'Queso Fresco', unidad: 'g' },
      { nombre: 'Pan Amasado', unidad: 'g' },
      { nombre: 'Huevos', unidad: 'unidad' },
      { nombre: 'Arroz', unidad: 'g' },
      { nombre: 'Fideos', unidad: 'g' },
      { nombre: 'Azucar', unidad: 'g' },
      { nombre: 'Harina', unidad: 'g' },
      { nombre: 'Aceite', unidad: 'ml' }
    ];

    const productoIds = {};

    for (const prod of productos) {
      const resultado = await dbAsync.run(
        `INSERT INTO productos (nombre_producto, unidad_base, usa_variantes, precio_compra, precio_venta, cantidad_stock, cantidad_alerta_baja)
         VALUES (?, ?, 1, 0, 0, 0, 5)`,
        [prod.nombre, prod.unidad]
      );
      productoIds[prod.nombre] = resultado.lastID;
    }
    console.log(`✅ ${productos.length} productos base creados`);

    // ==================== INSERTAR VARIANTES CON CAJAS ====================
    // Estructura: {producto, etiqueta, valor, unidad, compra, venta, unidadesPorCaja, cajasBodega, cajasSala}
    // Stock total = (cajasBodega + cajasSala) * unidadesPorCaja
    
    const variantes = [
      // Coca Cola - Lata 600ml (10 latas por caja)
      { producto: 'Coca Cola', etiqueta: 'Lata 600ml', valor: 600, unidad: 'ml', compra: 700, venta: 1200, unidadesPorCaja: 10, cajasBodega: 4, cajasSala: 2 },
      // Coca Cola - 1L (8 botellas por caja)
      { producto: 'Coca Cola', etiqueta: '1L', valor: 1000, unidad: 'ml', compra: 900, venta: 1600, unidadesPorCaja: 8, cajasBodega: 3, cajasSala: 1 },
      // Coca Cola - 2L (6 botellas por caja)
      { producto: 'Coca Cola', etiqueta: '2L', valor: 2000, unidad: 'ml', compra: 1200, venta: 2200, unidadesPorCaja: 6, cajasBodega: 3, cajasSala: 1 },

      // Agua Mineral - 500ml (24 botellas por caja)
      { producto: 'Agua Mineral', etiqueta: '500ml', valor: 500, unidad: 'ml', compra: 200, venta: 500, unidadesPorCaja: 24, cajasBodega: 2, cajasSala: 2 },
      // Agua Mineral - 1.5L (12 botellas por caja)
      { producto: 'Agua Mineral', etiqueta: '1.5L', valor: 1500, unidad: 'ml', compra: 350, venta: 900, unidadesPorCaja: 12, cajasBodega: 3, cajasSala: 1 },

      // Jugo Natural - 500ml (12 botellas por caja)
      { producto: 'Jugo Natural', etiqueta: '500ml', valor: 500, unidad: 'ml', compra: 800, venta: 1600, unidadesPorCaja: 12, cajasBodega: 2, cajasSala: 1 },
      // Jugo Natural - 1L (8 botellas por caja)
      { producto: 'Jugo Natural', etiqueta: '1L', valor: 1000, unidad: 'ml', compra: 1200, venta: 2600, unidadesPorCaja: 8, cajasBodega: 2, cajasSala: 1 },

      // Leche - 500ml (12 botellas por caja)
      { producto: 'Leche', etiqueta: '500ml', valor: 500, unidad: 'ml', compra: 400, venta: 900, unidadesPorCaja: 12, cajasBodega: 2, cajasSala: 1 },
      // Leche - 1L (8 botellas por caja)
      { producto: 'Leche', etiqueta: '1L', valor: 1000, unidad: 'ml', compra: 700, venta: 1300, unidadesPorCaja: 8, cajasBodega: 3, cajasSala: 1 },

      // Queso Fresco - 250g (10 unidades por caja)
      { producto: 'Queso Fresco', etiqueta: '250g', valor: 250, unidad: 'g', compra: 1500, venta: 3000, unidadesPorCaja: 10, cajasBodega: 2, cajasSala: 1 },
      // Queso Fresco - 500g (5 unidades por caja)
      { producto: 'Queso Fresco', etiqueta: '500g', valor: 500, unidad: 'g', compra: 2800, venta: 5200, unidadesPorCaja: 5, cajasBodega: 2, cajasSala: 1 },

      // Pan Amasado - 500g (8 unidades por caja)
      { producto: 'Pan Amasado', etiqueta: '500g', valor: 500, unidad: 'g', compra: 700, venta: 1400, unidadesPorCaja: 8, cajasBodega: 3, cajasSala: 2 },
      // Pan Amasado - 1kg (5 unidades por caja)
      { producto: 'Pan Amasado', etiqueta: '1kg', valor: 1000, unidad: 'g', compra: 1200, venta: 2600, unidadesPorCaja: 5, cajasBodega: 2, cajasSala: 1 },

      // Huevos - 6 unidades (10 hueveras por caja)
      { producto: 'Huevos', etiqueta: '6 unidades', valor: 6, unidad: 'unidad', compra: 1200, venta: 2600, unidadesPorCaja: 10, cajasBodega: 3, cajasSala: 1 },
      // Huevos - 12 unidades (8 hueveras por caja)
      { producto: 'Huevos', etiqueta: '12 unidades', valor: 12, unidad: 'unidad', compra: 2200, venta: 4800, unidadesPorCaja: 8, cajasBodega: 2, cajasSala: 1 },

      // Arroz - 500g (10 bolsas por caja)
      { producto: 'Arroz', etiqueta: '500g', valor: 500, unidad: 'g', compra: 700, venta: 1300, unidadesPorCaja: 10, cajasBodega: 2, cajasSala: 1 },
      // Arroz - 1kg (8 bolsas por caja)
      { producto: 'Arroz', etiqueta: '1kg', valor: 1000, unidad: 'g', compra: 1200, venta: 2200, unidadesPorCaja: 8, cajasBodega: 2, cajasSala: 1 },

      // Fideos - 400g (10 paquetes por caja)
      { producto: 'Fideos', etiqueta: '400g', valor: 400, unidad: 'g', compra: 600, venta: 1100, unidadesPorCaja: 10, cajasBodega: 3, cajasSala: 1 },
      // Fideos - 1kg (5 paquetes por caja)
      { producto: 'Fideos', etiqueta: '1kg', valor: 1000, unidad: 'g', compra: 1200, venta: 2300, unidadesPorCaja: 5, cajasBodega: 2, cajasSala: 1 },

      // Azucar - 1kg (10 bolsas por caja)
      { producto: 'Azucar', etiqueta: '1kg', valor: 1000, unidad: 'g', compra: 900, venta: 1800, unidadesPorCaja: 10, cajasBodega: 2, cajasSala: 1 },

      // Harina - 1kg (10 bolsas por caja)
      { producto: 'Harina', etiqueta: '1kg', valor: 1000, unidad: 'g', compra: 800, venta: 1600, unidadesPorCaja: 10, cajasBodega: 2, cajasSala: 1 },

      // Aceite - 500ml (12 botellas por caja)
      { producto: 'Aceite', etiqueta: '500ml', valor: 500, unidad: 'ml', compra: 900, venta: 1700, unidadesPorCaja: 12, cajasBodega: 2, cajasSala: 1 },
      // Aceite - 1L (8 botellas por caja)
      { producto: 'Aceite', etiqueta: '1L', valor: 1000, unidad: 'ml', compra: 1500, venta: 2800, unidadesPorCaja: 8, cajasBodega: 1, cajasSala: 1 }
    ];

    let variantesCreadas = 0;
    for (const v of variantes) {
      const idProducto = productoIds[v.producto];
      if (idProducto) {
        // Calcular stock total: (bodega + sala) * unidades_por_caja
        const stockTotal = (v.cajasBodega + v.cajasSala) * v.unidadesPorCaja;
        
        await dbAsync.run(
          `INSERT INTO variantes_productos 
           (id_producto, etiqueta, cantidad_valor, unidad_medida, precio_compra, precio_venta, 
            stock_variante, unidades_por_caja, cajas_bodega, cajas_sala, unidades_sueltas)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
          [idProducto, v.etiqueta, v.valor, v.unidad, v.compra, v.venta, stockTotal, v.unidadesPorCaja, v.cajasBodega, v.cajasSala]
        );
        variantesCreadas++;
      }
    }
    console.log(`✅ ${variantesCreadas} variantes creadas con cajas y stock calculado`);

    // ==================== INSERTAR CAJA DE EJEMPLO ====================
    
    const ahora = new Date().toISOString();
    await dbAsync.run(
      `INSERT INTO cajas (fecha_apertura, id_usuario, nombre_cajero, estado_caja)
       VALUES (?, (SELECT id_usuario FROM usuarios WHERE usuario = 'cajero1'), 'Carlos Pérez', 'abierta')`,
      [ahora]
    );
    console.log('✅ Caja de ejemplo creada');

    console.log('\n🎉 ¡Seed completado exitosamente!');
    console.log('\n📋 Credenciales de prueba:');
    console.log('   Admin: admin / admin123');
    console.log('   Cajero: cajero1 / cajero123');
    console.log('   Bodeguero: bodeguero1 / bodeguero123');
    
    console.log('\n📊 Stock calculado como: (cajas_bodega + cajas_sala) × unidades_por_caja');
    console.log('   Ejemplo: Coca Cola Lata 600ml = (4 + 2) × 10 = 60 unidades');
    
    process.exit(0);

  } catch (err) {
    console.error('❌ Error en seed:', err.message);
    process.exit(1);
  }
}

// Ejecutar seed después de que la BD esté lista
setTimeout(() => {
  insertarDatos();
}, 1500);