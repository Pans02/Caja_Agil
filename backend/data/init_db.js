module.exports = function initDb(db) {
  db.serialize(() => {
    db.run('PRAGMA foreign_keys = ON');

    // ==================== TABLA: ROLES ====================
    db.run(`
      CREATE TABLE IF NOT EXISTS roles (
        id_rol INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre_rol TEXT UNIQUE NOT NULL,
        descripcion TEXT
      )
    `, (err) => {
      if (err) console.error('Error creando tabla roles:', err);
      else console.log('✅ Tabla roles lista');
    });

    // ==================== TABLA: USUARIOS ====================
    db.run(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id_usuario INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario TEXT UNIQUE NOT NULL,
        contrasena TEXT NOT NULL,
        id_rol INTEGER NOT NULL,
        nombre TEXT,
        telefono TEXT,
        direccion TEXT,
        activo BOOLEAN DEFAULT 1,
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (id_rol) REFERENCES roles(id_rol)
      )
    `, (err) => {
      if (err) console.error('Error creando tabla usuarios:', err);
      else console.log('✅ Tabla usuarios lista');
    });

    // Migración: Agregar columnas telefono y direccion si no existen
    db.all("PRAGMA table_info(usuarios)", (err, columns) => {
      if (!err && columns) {
        const tienetelefono = columns.some(col => col.name === 'telefono');
        const tieneDireccion = columns.some(col => col.name === 'direccion');
        
        if (!tienetelefono) {
          db.run('ALTER TABLE usuarios ADD COLUMN telefono TEXT', (err) => {
            if (!err) console.log('✅ Columna telefono agregada a usuarios');
          });
        }
        
        if (!tieneDireccion) {
          db.run('ALTER TABLE usuarios ADD COLUMN direccion TEXT', (err) => {
            if (!err) console.log('✅ Columna direccion agregada a usuarios');
          });
        }
      }
    });

    // ==================== TABLA: PRODUCTOS ====================
    db.run(`
      CREATE TABLE IF NOT EXISTS productos (
        id_producto INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre_producto TEXT NOT NULL,
        sku TEXT UNIQUE,
        unidad_base TEXT NOT NULL,
        usa_variantes INTEGER NOT NULL DEFAULT 1,
        precio_compra INTEGER DEFAULT 0,
        precio_venta INTEGER DEFAULT 0,
        cantidad_stock INTEGER NOT NULL DEFAULT 0,
        cantidad_alerta_baja INTEGER DEFAULT 0,
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        fecha_actualizacion DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `, (err) => {
      if (err) console.error('Error creando tabla productos:', err);
      else console.log('✅ Tabla productos lista');
    });

    // ==================== TABLA: VARIANTES DE PRODUCTOS ====================
    db.run(`
      CREATE TABLE IF NOT EXISTS variantes_productos (
        id_variante INTEGER PRIMARY KEY AUTOINCREMENT,
        id_producto INTEGER NOT NULL,
        etiqueta TEXT NOT NULL,
        cantidad_valor REAL NOT NULL,
        unidad_medida TEXT NOT NULL,
        precio_compra INTEGER NOT NULL,
        precio_venta INTEGER NOT NULL,
        stock_variante INTEGER NOT NULL DEFAULT 0,
        unidades_por_caja INTEGER DEFAULT 1,
        cajas_bodega INTEGER DEFAULT 0,
        cajas_sala INTEGER DEFAULT 0,
        unidades_sueltas INTEGER DEFAULT 0,
        FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
      )
    `, (err) => {
      if (err) console.error('Error creando tabla variantes:', err);
      else console.log('✅ Tabla variantes lista');
    });

    // Migración: Agregar columnas cajas_bodega, cajas_sala, unidades_sueltas si no existen
    db.all("PRAGMA table_info(variantes_productos)", (err, columns) => {
      if (!err && columns) {
        const tieneBoxdega = columns.some(col => col.name === 'cajas_bodega');
        const tieneSala = columns.some(col => col.name === 'cajas_sala');
        const tieneSueltas = columns.some(col => col.name === 'unidades_sueltas');
        
        if (!tieneBoxdega) {
          db.run('ALTER TABLE variantes_productos ADD COLUMN cajas_bodega INTEGER DEFAULT 0', (err) => {
            if (!err) console.log('✅ Columna cajas_bodega agregada a variantes_productos');
          });
        }
        
        if (!tieneSala) {
          db.run('ALTER TABLE variantes_productos ADD COLUMN cajas_sala INTEGER DEFAULT 0', (err) => {
            if (!err) console.log('✅ Columna cajas_sala agregada a variantes_productos');
          });
        }
        
        if (!tieneSueltas) {
          db.run('ALTER TABLE variantes_productos ADD COLUMN unidades_sueltas INTEGER DEFAULT 0', (err) => {
            if (!err) console.log('✅ Columna unidades_sueltas agregada a variantes_productos');
          });
        }
      }
    });

    // Índices
    db.run('CREATE INDEX IF NOT EXISTS idx_variantes_producto ON variantes_productos(id_producto)');
    db.run('CREATE INDEX IF NOT EXISTS idx_variantes_medida ON variantes_productos(id_producto, unidad_medida, cantidad_valor)');

    // ==================== TABLA: CAJAS ====================
    db.run(`
      CREATE TABLE IF NOT EXISTS cajas (
        id_caja INTEGER PRIMARY KEY AUTOINCREMENT,
        fecha_apertura DATETIME DEFAULT CURRENT_TIMESTAMP,
        fecha_cierre DATETIME,
        id_usuario INTEGER NOT NULL,
        nombre_cajero TEXT NOT NULL,
        estado_caja TEXT DEFAULT 'abierta',
        monto_inicial DECIMAL(10, 2) DEFAULT 0,
        total_ventas DECIMAL(10, 2) DEFAULT 0,
        total_ganancia DECIMAL(10, 2) DEFAULT 0,
        FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
      )
    `, (err) => {
      if (err) console.error('Error creando tabla cajas:', err);
      else console.log('✅ Tabla cajas lista');
    });

    // ==================== TABLA: VENTAS ====================
    db.run(`
      CREATE TABLE IF NOT EXISTS ventas (
        id_venta INTEGER PRIMARY KEY AUTOINCREMENT,
        id_caja INTEGER NOT NULL,
        fecha_venta DATETIME DEFAULT CURRENT_TIMESTAMP,
        metodo_pago TEXT NOT NULL,
        monto_total DECIMAL(10, 2) NOT NULL,
        monto_ganancia DECIMAL(10, 2) NOT NULL,
        FOREIGN KEY (id_caja) REFERENCES cajas(id_caja)
      )
    `, (err) => {
      if (err) console.error('Error creando tabla ventas:', err);
      else console.log('✅ Tabla ventas lista');
    });

    // ==================== TABLA: DETALLE DE VENTAS ====================
    db.run(`
      CREATE TABLE IF NOT EXISTS detalle_ventas (
        id_detalle INTEGER PRIMARY KEY AUTOINCREMENT,
        id_venta INTEGER NOT NULL,
        id_producto INTEGER NOT NULL,
        id_variante INTEGER,
        cantidad_vendida INTEGER NOT NULL,
        precio_unitario DECIMAL(10, 2) NOT NULL,
        precio_compra DECIMAL(10, 2) NOT NULL,
        subtotal DECIMAL(10, 2) NOT NULL,
        FOREIGN KEY (id_venta) REFERENCES ventas(id_venta),
        FOREIGN KEY (id_producto) REFERENCES productos(id_producto),
        FOREIGN KEY (id_variante) REFERENCES variantes_productos(id_variante)
      )
    `, (err) => {
      if (err) console.error('Error creando tabla detalle_ventas:', err);
      else console.log('✅ Tabla detalle_ventas lista');
    });

    // ==================== INSERTAR ROLES SI NO EXISTEN ====================
    db.run('INSERT OR IGNORE INTO roles (id_rol, nombre_rol, descripcion) VALUES (1, "administrador", "Acceso total al sistema")', (err) => {
      if (!err) console.log('✅ Rol administrador');
    });

    db.run('INSERT OR IGNORE INTO roles (id_rol, nombre_rol, descripcion) VALUES (2, "cajero", "Acceso a punto de venta")', (err) => {
      if (!err) console.log('✅ Rol cajero');
    });

    db.run('INSERT OR IGNORE INTO roles (id_rol, nombre_rol, descripcion) VALUES (3, "bodeguero", "Acceso a inventario")', (err) => {
      if (!err) console.log('✅ Rol bodeguero');
    });
  });
};