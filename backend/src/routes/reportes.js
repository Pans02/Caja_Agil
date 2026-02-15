const express = require('express');
const router = express.Router();
const reportesController = require('../controllers/reportesController');
const { verificarToken, verificarRol } = require('../middleware/autenticacion');

// Dashboard (admin)
router.get('/dashboard', verificarToken, verificarRol(['administrador']), reportesController.dashboard);

// Reporte diario (admin)
router.get('/diario', verificarToken, verificarRol(['administrador']), reportesController.reporteDiario);

// Reporte mensual (admin)
router.get('/mensual', verificarToken, verificarRol(['administrador']), reportesController.reporteMensual);

// Reporte cajas (admin)
router.get('/cajas', verificarToken, verificarRol(['administrador']), reportesController.reporteCajas);

// Reporte productos (admin)
router.get('/productos', verificarToken, verificarRol(['administrador']), reportesController.reporteProductos);

// Reporte ganancias (admin)
router.get('/ganancias', verificarToken, verificarRol(['administrador']), reportesController.reporteGanancias);

// Reporte métodos de pago (admin)
router.get('/metodos-pago', verificarToken, verificarRol(['administrador']), reportesController.reporteMetodosPago);

module.exports = router;