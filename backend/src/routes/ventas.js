const express = require('express');
const router = express.Router();
const ventasController = require('../controllers/ventasController');
const { verificarToken, verificarRol } = require('../middleware/autenticacion');

// Crear venta (cajero y administrador)
router.post('/', verificarToken, verificarRol(['cajero', 'administrador']), ventasController.crearVenta);

// Listar ventas
router.get('/', verificarToken, ventasController.listarVentas);

// Obtener venta por ID
router.get('/:id_venta', verificarToken, ventasController.obtenerVenta);

module.exports = router;