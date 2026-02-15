const db = require('../../data/db');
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

// Listar todos los usuarios
const listarUsuarios = async (req, res) => {
  try {
    const dbAsync = promisifyDb(db);
    const usuarios = await dbAsync.all(
      `SELECT u.id_usuario, u.usuario, u.nombre, u.telefono, u.direccion, u.activo, 
              u.fecha_creacion, r.id_rol, r.nombre_rol
       FROM usuarios u
       JOIN roles r ON u.id_rol = r.id_rol
       ORDER BY u.nombre ASC`
    );

    res.json({
      exito: true,
      cantidad: usuarios.length,
      usuarios
    });
  } catch (err) {
    console.error('Error listando usuarios:', err);
    res.status(500).json({ error: 'Error al listar usuarios' });
  }
};

// Obtener usuario por ID
const obtenerUsuario = async (req, res) => {
  try {
    const { id_usuario } = req.params;
    const dbAsync = promisifyDb(db);
    
    const usuario = await dbAsync.get(
      `SELECT u.id_usuario, u.usuario, u.nombre, u.telefono, u.direccion, u.activo, 
              u.fecha_creacion, r.id_rol, r.nombre_rol
       FROM usuarios u
       JOIN roles r ON u.id_rol = r.id_rol
       WHERE u.id_usuario = ?`,
      [id_usuario]
    );

    if (!usuario) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json({ exito: true, usuario });
  } catch (err) {
    console.error('Error obteniendo usuario:', err);
    res.status(500).json({ error: 'Error al obtener usuario' });
  }
};

// Crear usuario
const crearUsuario = async (req, res) => {
  try {
    const { usuario, contrasena, nombre, id_rol, telefono, direccion } = req.body;

    if (!usuario || !contrasena || !nombre || !id_rol) {
      return res.status(400).json({ error: 'Datos incompletos: usuario, contraseña, nombre y rol son requeridos' });
    }

    const dbAsync = promisifyDb(db);

    // Verificar si usuario ya existe
    const existe = await dbAsync.get(
      'SELECT id_usuario FROM usuarios WHERE usuario = ?',
      [usuario]
    );

    if (existe) {
      return res.status(400).json({ error: 'El nombre de usuario ya existe' });
    }

    // Encriptar contraseña
    const salt = await bcrypt.genSalt(10);
    const contrasenaEncriptada = await bcrypt.hash(contrasena, salt);

    // Insertar usuario
    const resultado = await dbAsync.run(
      `INSERT INTO usuarios (usuario, contrasena, id_rol, nombre, telefono, direccion, activo)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [usuario, contrasenaEncriptada, id_rol, nombre, telefono || null, direccion || null]
    );

    res.status(201).json({
      exito: true,
      mensaje: 'Usuario creado correctamente',
      id_usuario: resultado.lastID
    });
  } catch (err) {
    console.error('Error creando usuario:', err);
    res.status(500).json({ error: 'Error al crear usuario' });
  }
};

// Actualizar usuario
const actualizarUsuario = async (req, res) => {
  try {
    const { id_usuario } = req.params;
    const { nombre, id_rol, telefono, direccion, activo, nueva_contrasena } = req.body;

    const dbAsync = promisifyDb(db);

    // Verificar que el usuario existe
    const usuarioExiste = await dbAsync.get(
      'SELECT id_usuario FROM usuarios WHERE id_usuario = ?',
      [id_usuario]
    );

    if (!usuarioExiste) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    // Si se proporciona nueva contraseña, encriptarla
    if (nueva_contrasena) {
      const salt = await bcrypt.genSalt(10);
      const contrasenaEncriptada = await bcrypt.hash(nueva_contrasena, salt);
      
      await dbAsync.run(
        `UPDATE usuarios 
         SET nombre = ?, id_rol = ?, telefono = ?, direccion = ?, activo = ?, contrasena = ?
         WHERE id_usuario = ?`,
        [nombre, id_rol, telefono || null, direccion || null, activo !== undefined ? activo : 1, contrasenaEncriptada, id_usuario]
      );
    } else {
      await dbAsync.run(
        `UPDATE usuarios 
         SET nombre = ?, id_rol = ?, telefono = ?, direccion = ?, activo = ?
         WHERE id_usuario = ?`,
        [nombre, id_rol, telefono || null, direccion || null, activo !== undefined ? activo : 1, id_usuario]
      );
    }

    res.json({
      exito: true,
      mensaje: 'Usuario actualizado correctamente'
    });
  } catch (err) {
    console.error('Error actualizando usuario:', err);
    res.status(500).json({ error: 'Error al actualizar usuario' });
  }
};

// Eliminar usuario (desactivar)
const eliminarUsuario = async (req, res) => {
  try {
    const { id_usuario } = req.params;
    const dbAsync = promisifyDb(db);

    // No permitir eliminar al administrador principal
    if (id_usuario === '1') {
      return res.status(400).json({ error: 'No se puede eliminar al administrador principal' });
    }

    await dbAsync.run(
      'UPDATE usuarios SET activo = 0 WHERE id_usuario = ?',
      [id_usuario]
    );

    res.json({
      exito: true,
      mensaje: 'Usuario desactivado correctamente'
    });
  } catch (err) {
    console.error('Error eliminando usuario:', err);
    res.status(500).json({ error: 'Error al eliminar usuario' });
  }
};

// Listar roles
const listarRoles = async (req, res) => {
  try {
    const dbAsync = promisifyDb(db);
    const roles = await dbAsync.all('SELECT * FROM roles ORDER BY nombre_rol ASC');

    res.json({
      exito: true,
      roles
    });
  } catch (err) {
    console.error('Error listando roles:', err);
    res.status(500).json({ error: 'Error al listar roles' });
  }
};

module.exports = {
  listarUsuarios,
  obtenerUsuario,
  crearUsuario,
  actualizarUsuario,
  eliminarUsuario,
  listarRoles
};