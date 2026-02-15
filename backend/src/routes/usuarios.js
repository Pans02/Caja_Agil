const express = require('express');
const router = express.Router();
const usuariosController = require('../controllers/usuariosController');
const { verificarToken, verificarRol } = require('../middleware/autenticacion');

// Todas las rutas requieren ser administrador

// Listar usuarios
router.get('/', verificarToken, verificarRol(['administrador']), usuariosController.listarUsuarios);

// Obtener usuario por ID
router.get('/:id_usuario', verificarToken, verificarRol(['administrador']), usuariosController.obtenerUsuario);

// Crear usuario
router.post('/', verificarToken, verificarRol(['administrador']), usuariosController.crearUsuario);

// Actualizar usuario
router.put('/:id_usuario', verificarToken, verificarRol(['administrador']), usuariosController.actualizarUsuario);

// Eliminar (desactivar) usuario
router.delete('/:id_usuario', verificarToken, verificarRol(['administrador']), usuariosController.eliminarUsuario);

// Listar roles disponibles
router.get('/roles/listar', verificarToken, verificarRol(['administrador']), usuariosController.listarRoles);

module.exports = router;