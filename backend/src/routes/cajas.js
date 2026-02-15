const express = require('express');
const router = express.Router();
const cajasController = require('../controllers/cajasController');
const { verificarToken, verificarRol } = require('../middleware/autenticacion');

// Abrir caja (cajero y administrador)
router.post('/abrir', verificarToken, verificarRol(['cajero', 'administrador']), cajasController.abrirCaja);

// Obtener caja actual abierta
router.get('/actual', verificarToken, cajasController.obtenerCajaActual);

// Listar todas las cajas (admin)
router.get('/', verificarToken, verificarRol(['administrador']), cajasController.listarCajas);

// Obtener caja por ID (admin)
router.get('/:id_caja', verificarToken, verificarRol(['administrador']), cajasController.obtenerCaja);

// Cerrar caja (cajero y administrador)
router.put('/:id_caja/cerrar', verificarToken, verificarRol(['cajero', 'administrador']), cajasController.cerrarCaja);

// Eliminar caja (solo administrador)
router.delete('/:id_caja', verificarToken, verificarRol(['administrador']), cajasController.eliminarCaja);

module.exports = router;