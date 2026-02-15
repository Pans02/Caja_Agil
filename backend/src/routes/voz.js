const express = require('express');
const router = express.Router();
const vozController = require('../controllers/vozController');
const { verificarToken, verificarRol } = require('../middleware/autenticacion');

// Procesar voz para agregar productos (cajero y admin)
router.post('/producto', verificarToken, verificarRol(['cajero', 'administrador']), vozController.procesarVozProducto);

// Procesar voz para seleccionar pago (cajero y admin)
router.post('/pago', verificarToken, verificarRol(['cajero', 'administrador']), vozController.procesarVozPago);

// Procesar comando general (cajero y admin)
router.post('/comando', verificarToken, verificarRol(['cajero', 'administrador']), vozController.procesarVozGeneral);

module.exports = router;