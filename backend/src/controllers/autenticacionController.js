const db = require('../../data/db');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Promisificar db para transacciones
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
    )
  };
}

// Login
const login = async (req, res) => {
  try {
    const { usuario, contrasena } = req.body;

    if (!usuario || !contrasena) {
      return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
    }

    const dbAsync = promisifyDb(db);
    
    // Buscar usuario
    const usuarioDb = await dbAsync.get(
      `SELECT u.id_usuario, u.usuario, u.contrasena, u.nombre, r.nombre_rol 
       FROM usuarios u
       JOIN roles r ON u.id_rol = r.id_rol
       WHERE u.usuario = ? AND u.activo = 1`,
      [usuario]
    );

    if (!usuarioDb) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }

    // Verificar contraseña
    const contraseniaValida = await bcrypt.compare(contrasena, usuarioDb.contrasena);
    if (!contraseniaValida) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }

    // Generar JWT
    const token = jwt.sign(
      {
        id_usuario: usuarioDb.id_usuario,
        usuario: usuarioDb.usuario,
        nombre: usuarioDb.nombre,
        nombre_rol: usuarioDb.nombre_rol
      },
      process.env.JWT_SECRET || 'tu_clave_secreta',
      { expiresIn: '24h' }
    );

    res.json({
      exito: true,
      token,
      usuario: {
        id_usuario: usuarioDb.id_usuario,
        usuario: usuarioDb.usuario,
        nombre: usuarioDb.nombre,
        rol: usuarioDb.nombre_rol
      }
    });
  } catch (err) {
    console.error('Error en login:', err);
    res.status(500).json({ error: 'Error en servidor' });
  }
};

// Registrar (solo administrador)
const registrar = async (req, res) => {
  try {
    const { usuario, contrasena, nombre, id_rol } = req.body;

    if (!usuario || !contrasena || !nombre || !id_rol) {
      return res.status(400).json({ error: 'Datos incompletos' });
    }

    const dbAsync = promisifyDb(db);

    // Verificar si usuario ya existe
    const existe = await dbAsync.get(
      'SELECT id_usuario FROM usuarios WHERE usuario = ?',
      [usuario]
    );

    if (existe) {
      return res.status(400).json({ error: 'Usuario ya existe' });
    }

    // Encriptar contraseña
    const salt = await bcrypt.genSalt(10);
    const contrasenaEncriptada = await bcrypt.hash(contrasena, salt);

    // Insertar usuario
    const resultado = await dbAsync.run(
      `INSERT INTO usuarios (usuario, contrasena, id_rol, nombre, activo)
       VALUES (?, ?, ?, ?, 1)`,
      [usuario, contrasenaEncriptada, id_rol, nombre]
    );

    res.status(201).json({
      exito: true,
      mensaje: 'Usuario creado correctamente',
      id_usuario: resultado.lastID
    });
  } catch (err) {
    console.error('Error en registro:', err);
    res.status(500).json({ error: 'Error en servidor' });
  }
};

// Verificar token (para frontend)
const verificarToken = (req, res) => {
  res.json({
    exito: true,
    usuario: req.usuario
  });
};

module.exports = {
  login,
  registrar,
  verificarToken
};