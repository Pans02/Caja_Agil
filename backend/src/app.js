const express = require('express');
const cors = require('cors');
require('dotenv').config();
require('../data/db');

const app = express();

// Middlewares
app.use(express.json());
app.use(cors());

// Rutas
const autenticacionRoutes = require('./routes/autenticacion');
const productosRoutes = require('./routes/productos');
const cajasRoutes = require('./routes/cajas');
const ventasRoutes = require('./routes/ventas');
const vozRoutes = require('./routes/voz');
const reportesRoutes = require('./routes/reportes');
const usuariosRoutes = require('./routes/usuarios'); // NUEVO

app.use('/api/auth', autenticacionRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/cajas', cajasRoutes);
app.use('/api/ventas', ventasRoutes);
app.use('/api/voz', vozRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/usuarios', usuariosRoutes); // NUEVO

// Ruta de prueba
app.get('/api/health', (req, res) => {
  res.json({ status: '✅ Backend activo' });
});

module.exports = app;