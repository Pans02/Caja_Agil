const express = require('express');
const router = express.Router();
const autenticacionController = require('../controllers/autenticacionController');
const { verificarToken, verificarRol } = require('../middleware/autenticacion');

// Login (público)
router.post('/login', autenticacionController.login);

// Registrar nuevo usuario (solo administrador)
router.post('/registrar', verificarToken, verificarRol(['administrador']), autenticacionController.registrar);

// Verificar token válido (para frontend)
router.get('/verificar', verificarToken, autenticacionController.verificarToken);

module.exports = router;