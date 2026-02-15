const express = require('express');
const router = express.Router();
const productosController = require('../controllers/productosController');
const { verificarToken, verificarRol } = require('../middleware/autenticacion');

// Listar productos con variantes
router.get('/', verificarToken, productosController.listarProductos);

// Obtener producto por ID con variantes
router.get('/:id_producto', verificarToken, productosController.obtenerProducto);

// Crear producto (admin y bodeguero)
router.post('/', verificarToken, verificarRol(['administrador', 'bodeguero']), productosController.crearProducto);

// Actualizar producto (admin y bodeguero)
router.put('/:id_producto', verificarToken, verificarRol(['administrador', 'bodeguero']), productosController.actualizarProducto);

// Eliminar producto (solo administrador)
router.delete('/:id_producto', verificarToken, verificarRol(['administrador']), productosController.eliminarProducto);

// Ajustar stock del producto base (admin y bodeguero)
router.patch('/:id_producto/stock', verificarToken, verificarRol(['administrador', 'bodeguero']), productosController.ajustarStock);

// Crear variante (admin y bodeguero)
router.post('/:id_producto/variantes', verificarToken, verificarRol(['administrador', 'bodeguero']), productosController.crearVariante);

// Ajustar stock de variante (admin y bodeguero)
router.patch('/:id_producto/variantes/:id_variante/stock', verificarToken, verificarRol(['administrador', 'bodeguero']), productosController.actualizarStock);
// Productos con stock bajo
router.get('/alertas/stock-bajo', verificarToken, productosController.productosConStockBajo);

// Actualizar variante completa (admin)
router.put('/:id_producto/variantes/:id_variante', verificarToken, verificarRol(['administrador']), productosController.actualizarVariante);

module.exports = router;