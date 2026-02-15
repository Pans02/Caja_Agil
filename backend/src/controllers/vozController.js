const {
  procesarComandoVoz,
  procesarComandoPago,
  procesarComandoGeneral
} = require('../utils/reconocimientoVoz');

// Procesar texto de voz para agregar productos
const procesarVozProducto = async (req, res) => {
  try {
    const { texto } = req.body;

    if (!texto) {
      return res.status(400).json({ error: 'Texto requerido' });
    }

    const resultado = await procesarComandoVoz(texto);
    res.json(resultado);
  } catch (err) {
    console.error('Error en procesarVozProducto:', err);
    res.status(500).json({ error: 'Error al procesar voz' });
  }
};

// Procesar texto de voz para seleccionar método de pago
const procesarVozPago = async (req, res) => {
  try {
    const { texto } = req.body;

    if (!texto) {
      return res.status(400).json({ error: 'Texto requerido' });
    }

    const resultado = await procesarComandoPago(texto);
    res.json(resultado);
  } catch (err) {
    console.error('Error en procesarVozPago:', err);
    res.status(500).json({ error: 'Error al procesar voz' });
  }
};

// Procesar comando general de voz
const procesarVozGeneral = async (req, res) => {
  try {
    const { texto } = req.body;

    if (!texto) {
      return res.status(400).json({ error: 'Texto requerido' });
    }

    const resultado = await procesarComandoGeneral(texto);
    res.json(resultado);
  } catch (err) {
    console.error('Error en procesarVozGeneral:', err);
    res.status(500).json({ error: 'Error al procesar voz' });
  }
};

module.exports = {
  procesarVozProducto,
  procesarVozPago,
  procesarVozGeneral
};