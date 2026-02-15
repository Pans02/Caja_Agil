const db = require('../../data/db');

function promisifyDb(db) {
  return {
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

// ==================== SINÓNIMOS DE COMANDOS ====================
const SINONIMOS_AGREGAR = [
  'agregar', 'agrega', 'agréga', 'agrégame',
  'dame', 'damelo', 'dámelo', 'deme',
  'ponme', 'poner', 'pónme',
  'coloca', 'colócame', 'colocame',
  'trae', 'traeme', 'tráeme',
  'vende', 'vender', 'vendeme', 'vándeme',
  'necesito', 'quiero', 'quisiera', 'necesitaría'
];

// Palabras relacionadas a unidades que se deben remover
const PALABRAS_UNIDAD = [
  'litro', 'litros', 'lts', 'lt', 'l',
  'mililitro', 'mililitros', 'ml',
  'gramo', 'gramos', 'gr', 'grs', 'g',
  'kilo', 'kilos', 'kg',
  'unidad', 'unidades', 'un', 'una'
];

// ==================== BÚSQUEDA DE PRODUCTO BASE ====================
async function buscarProductoBase(nombreBuscar) {
  const dbAsync = promisifyDb(db);
  
  const nombreLimpio = nombreBuscar.toLowerCase().trim();
  console.log(`🔍 Buscando producto base: '${nombreLimpio}'`);
  
  // 1. Búsqueda exacta
  let producto = await dbAsync.get(
    `SELECT * FROM productos WHERE LOWER(nombre_producto) = LOWER(?)`,
    [nombreLimpio]
  );
  
  if (producto) {
    console.log(`✅ Producto encontrado (exacto): ${producto.nombre_producto}`);
    return producto;
  }
  
  // 2. Búsqueda con LIKE
  producto = await dbAsync.get(
    `SELECT * FROM productos WHERE LOWER(nombre_producto) LIKE LOWER(?)`,
    [`%${nombreLimpio}%`]
  );
  
  if (producto) {
    console.log(`✅ Producto encontrado (similar): ${producto.nombre_producto}`);
    return producto;
  }
  
  console.log(`❌ Producto NO encontrado: '${nombreLimpio}'`);
  return null;
}

// ==================== LISTAR VARIANTES DISPONIBLES ====================
async function listarVariantesProducto(idProducto) {
  const dbAsync = promisifyDb(db);
  
  const variantes = await dbAsync.all(
    `SELECT 
      id_variante,
      etiqueta,
      cantidad_valor,
      unidad_medida,
      precio_venta,
      stock_variante
    FROM variantes_productos
    WHERE id_producto = ? AND stock_variante > 0
    ORDER BY cantidad_valor ASC`,
    [idProducto]
  );
  
  console.log(`📦 Variantes disponibles: ${variantes.length}`);
  return variantes;
}

// ==================== EXTRAER CANTIDAD DE PALABRAS ====================
function extraerCantidadPalabras(palabra) {
  const p = palabra.toLowerCase().trim();
  
  const cantidades = {
    'cero': 0, 'uno': 1, 'una': 1, 'dos': 2, 'tres': 3, 'cuatro': 4,
    'cinco': 5, 'seis': 6, 'siete': 7, 'ocho': 8, 'nueve': 9,
    'diez': 10, 'once': 11, 'doce': 12, 'trece': 13, 'catorce': 14,
    'quince': 15, 'dieciséis': 16, 'dieciocho': 18, 'diecinueve': 19,
    'veinte': 20, 'veintiuno': 21, 'treinta': 30, 'cuarenta': 40,
    'cincuenta': 50, 'sesenta': 60, 'setenta': 70, 'ochenta': 80, 'noventa': 90
  };
  
  return cantidades[p] !== undefined ? cantidades[p] : null;
}

// ==================== EXTRAER MEDIDA MEJORADO ====================
/**
 * Extrae medida del texto, incluyendo casos sin número
 * Ej: "1 L", "litro", "un litro", "500ml"
 */
function extraerMedidaConPosicion(texto) {
  const textoLimpio = texto.toLowerCase().trim();
  
  // PATRÓN 1: número + unidad (ej: "1 L", "500ml", "1.5 litros")
  const patron1 = /(\d+(?:[.,]\d+)?)\s*(?:de\s+)?[,\s]?\s*(litros?|lts?|ml|mililitros?|gramos?|gr?s?|g|kilos?|kg|unidades?)/i;
  
  const match1 = textoLimpio.match(patron1);
  if (match1) {
    const cantidad = parseFloat(match1[1].replace(',', '.'));
    const unidad = normalizarUnidad(match1[2].toLowerCase());
    console.log(`📏 Medida extraída (con número): ${cantidad}${unidad}`);
    return { cantidad, unidad };
  }
  
  // PATRÓN 2: solo palabra de unidad (ej: "litro", "un litro", "media litro")
  for (const palabra of PALABRAS_UNIDAD) {
    const regex = new RegExp(`\\b${palabra}\\b`, 'i');
    if (regex.test(textoLimpio)) {
      // Verificar si hay "un" o "una" o "media" antes
      const patronConArticulo = new RegExp(`(?:un|una|media)?\\s+${palabra}`, 'i');
      const matchArticulo = textoLimpio.match(patronConArticulo);
      
      let cantidad = 1;
      
      if (matchArticulo) {
        const articulo = matchArticulo[0].split(/\s+/)[0].toLowerCase();
        if (articulo === 'media') {
          cantidad = 0.5;
        } else if (['un', 'una'].includes(articulo)) {
          cantidad = 1;
        }
      }
      
      const unidad = normalizarUnidad(palabra);
      console.log(`📏 Medida extraída (solo unidad): ${cantidad}${unidad}`);
      return { cantidad, unidad };
    }
  }
  
  return null;
}

// ==================== NORMALIZAR UNIDAD ====================
function normalizarUnidad(unidad) {
  const u = unidad.toLowerCase();
  
  if (['litros', 'litro', 'lts', 'lt', 'l'].includes(u)) return 'L';
  if (['mililitros', 'mililitro', 'ml'].includes(u)) return 'ml';
  if (['kilos', 'kilo', 'kg'].includes(u)) return 'kg';
  if (['gramos', 'gramo', 'gr', 'grs', 'g'].includes(u)) return 'g';
  if (['unidades', 'unidad', 'un', 'una'].includes(u)) return 'unidad';
  
  return u;
}

// ==================== REMOVER MEDIDA DEL TEXTO ====================
/**
 * Remueve COMPLETAMENTE cualquier referencia a medida del texto
 */
function removerMedidaDelTexto(texto) {
  let resultado = texto.toLowerCase().trim();
  
  // Remover patrón 1: número + unidad (ej: "1 L", "500ml")
  resultado = resultado.replace(/(\d+(?:[.,]\d+)?)\s*(?:de\s+)?[,\s]?\s*(litros?|lts?|ml|mililitros?|gramos?|gr?s?|g|kilos?|kg|unidades?)/gi, '');
  
  // Remover patrón 2: "de litro", "de 1 L", etc
  resultado = resultado.replace(/\bde\s+(litros?|lts?|ml|mililitros?|gramos?|gr?s?|g|kilos?|kg|unidades?)/gi, '');
  
  // Remover palabras de unidad sueltas (ej: "litro" sin número)
  for (const palabra of PALABRAS_UNIDAD) {
    const regex = new RegExp(`\\b(?:un|una|media)?\\s*${palabra}\\b`, 'gi');
    resultado = resultado.replace(regex, '');
  }
  
  // Remover "de" sueltos que quedaron
  resultado = resultado.replace(/\bde\b/gi, '');
  
  // Normalizar espacios y comas
  resultado = resultado.replace(/[,\s]+/g, ' ').trim();
  
  return resultado;
}

// ==================== LIMPIAR TEXTO ====================
function limpiarTextoComando(texto) {
  let textoLimpio = texto.toLowerCase().trim();
  
  // Remover signos de puntuación al inicio y final
  textoLimpio = textoLimpio.replace(/^[¿¡?!,.\s]+/, '').replace(/[?!.\s]+$/, '');
  
  // Remover sinónimos de agregar al inicio
  for (const sinonimo of SINONIMOS_AGREGAR) {
    const regex = new RegExp(`^${sinonimo}\\s+`, 'i');
    textoLimpio = textoLimpio.replace(regex, '');
  }
  
  // Remover otras palabras innecesarias
  const palabrasRemover = ['por favor', 'gracias', 'disculpe', 'disculpa', 'porfa', 'plis'];
  for (const palabra of palabrasRemover) {
    const regex = new RegExp(`\\b${palabra}\\b`, 'gi');
    textoLimpio = textoLimpio.replace(regex, '');
  }
  
  // Limpiar espacios múltiples
  textoLimpio = textoLimpio.replace(/\s+/g, ' ').trim();
  
  return textoLimpio;
}

// ==================== EXTRAER CANTIDAD INICIAL ====================
function extraerCantidadInicial(texto) {
  let cantidad = 1;
  let textoRestante = texto.toLowerCase().trim();
  
  // Patrón 1: número dígito (ej: "2 coca cola")
  const matchNumero = textoRestante.match(/^(\d+)[\s,.]*(.*)$/);
  if (matchNumero) {
    cantidad = parseInt(matchNumero[1]);
    textoRestante = matchNumero[2].trim();
    console.log(`🔢 Cantidad (dígito): ${cantidad}`);
    return { cantidad, textoRestante };
  }
  
  // Patrón 2: palabra numérica (ej: "dos coca cola")
  const palabras = textoRestante.split(/[\s,]+/);
  if (palabras.length > 0) {
    const cantidadPalabra = extraerCantidadPalabras(palabras[0]);
    if (cantidadPalabra !== null && cantidadPalabra > 0) {
      cantidad = cantidadPalabra;
      textoRestante = textoRestante.replace(/^[\w]+[\s,]*/, '').trim();
      console.log(`🔢 Cantidad (palabra): ${cantidad}`);
      return { cantidad, textoRestante };
    }
  }
  
  return { cantidad: 1, textoRestante };
}

// ==================== BUSCAR VARIANTE POR MEDIDA ====================
async function buscarVariantePorMedida(idProducto, cantidad, unidad) {
  const dbAsync = promisifyDb(db);
  
  console.log(`🔍 Buscando variante exacta: ${cantidad}${unidad}`);
  
  let cantidadBase = cantidad;
  let unidadBase = unidad;
  
  // Conversiones automáticas
  if (unidad === 'ml' && cantidad >= 1000) {
    cantidadBase = cantidad / 1000;
    unidadBase = 'L';
    console.log(`🔄 Convertido a: ${cantidadBase}${unidadBase}`);
  }
  if (unidad === 'L' && cantidad < 1) {
    cantidadBase = cantidad * 1000;
    unidadBase = 'ml';
    console.log(`🔄 Convertido a: ${cantidadBase}${unidadBase}`);
  }
  if (unidad === 'g' && cantidad >= 1000) {
    cantidadBase = cantidad / 1000;
    unidadBase = 'kg';
    console.log(`🔄 Convertido a: ${cantidadBase}${unidadBase}`);
  }
  if (unidad === 'kg' && cantidad < 1) {
    cantidadBase = cantidad * 1000;
    unidadBase = 'g';
    console.log(`🔄 Convertido a: ${cantidadBase}${unidadBase}`);
  }
  
  // Buscar con cantidad base
  let variante = await dbAsync.get(
    `SELECT 
      v.*,
      p.nombre_producto
    FROM variantes_productos v
    JOIN productos p ON v.id_producto = p.id_producto
    WHERE v.id_producto = ? 
      AND v.cantidad_valor = ? 
      AND LOWER(v.unidad_medida) = LOWER(?)
      AND v.stock_variante > 0`,
    [idProducto, cantidadBase, unidadBase]
  );
  
  if (variante) {
    console.log(`✅ Variante encontrada: ${variante.etiqueta}`);
    return variante;
  }
  
  // Si no, buscar con cantidad original
  if (cantidadBase !== cantidad || unidadBase !== unidad) {
    variante = await dbAsync.get(
      `SELECT 
        v.*,
        p.nombre_producto
      FROM variantes_productos v
      JOIN productos p ON v.id_producto = p.id_producto
      WHERE v.id_producto = ? 
        AND v.cantidad_valor = ? 
        AND LOWER(v.unidad_medida) = LOWER(?)
        AND v.stock_variante > 0`,
      [idProducto, cantidad, unidad]
    );
    
    if (variante) {
      console.log(`✅ Variante encontrada: ${variante.etiqueta}`);
      return variante;
    }
  }
  
  console.log(`❌ Variante NO encontrada`);
  return null;
}

// ==================== PROCESAR COMANDO DE VOZ (PRINCIPAL) ====================
async function procesarComandoVoz(textoVoz) {
  console.log('\n' + '='.repeat(60));
  console.log('🎤 COMANDO DE VOZ RECIBIDO:', textoVoz);
  console.log('='.repeat(60));
  
  try {
    // PASO 1: Limpiar texto
    const textoLimpio = limpiarTextoComando(textoVoz);
    console.log('🧹 Texto limpio:', textoLimpio);
    
    // PASO 2: Extraer medida del texto
    const medida = extraerMedidaConPosicion(textoLimpio);
    
    // PASO 3: Remover medida del texto
    const textoSinMedida = removerMedidaDelTexto(textoLimpio);
    console.log('📝 Texto sin medida:', textoSinMedida);
    
    // PASO 4: Extraer cantidad inicial
    const { cantidad: cantidadProductos, textoRestante } = extraerCantidadInicial(textoSinMedida);
    
    // PASO 5: Lo que queda es el nombre del producto
    let nombreProducto = textoRestante
      .replace(/[,.\s]+/g, ' ')  // Normalizar espacios
      .trim();
    
    console.log(`📦 Nombre producto extraído: '${nombreProducto}'`);
    console.log(`🛒 Cantidad pedida: ${cantidadProductos}`);
    if (medida) {
      console.log(`📏 Medida especificada: ${medida.cantidad}${medida.unidad}`);
    }
    
    // PASO 6: Buscar producto base
    const productoBase = await buscarProductoBase(nombreProducto);
    
    if (!productoBase) {
      return {
        exito: false,
        mensaje: `No encontré el producto "${nombreProducto}". ¿Puedes decir el nombre completo?`,
        textoReconocido: textoVoz
      };
    }
    
    console.log(`✅ Producto encontrado: ${productoBase.nombre_producto}`);
    
    // PASO 7: Verificar si usa variantes
    if (!productoBase.usa_variantes) {
      // Producto simple sin variantes
      return {
        exito: true,
        tipo: 'producto_simple',
        producto: {
          id_producto: productoBase.id_producto,
          nombre: productoBase.nombre_producto,
          precio: productoBase.precio_venta,
          stock: productoBase.cantidad_stock
        },
        cantidad: cantidadProductos,
        textoReconocido: textoVoz
      };
    }
    
    // PASO 8: Producto con variantes
    
    // 8a. SI ESPECIFICÓ MEDIDA - buscar variante exacta
    if (medida) {
      const variante = await buscarVariantePorMedida(
        productoBase.id_producto,
        medida.cantidad,
        medida.unidad
      );
      
      if (variante) {
        return {
          exito: true,
          tipo: 'variante_exacta',
          producto: {
            id_producto: productoBase.id_producto,
            id_variante: variante.id_variante,
            nombre: `${productoBase.nombre_producto} ${variante.etiqueta}`,
            precio: variante.precio_venta,
            stock: variante.stock_variante
          },
          cantidad: cantidadProductos,
          textoReconocido: textoVoz
        };
      }
      // Medida especificada pero no encontrada
      const variantes = await listarVariantesProducto(productoBase.id_producto);
      const opciones = variantes.map(v => `${v.cantidad_valor}${v.unidad_medida}`).join(', ');
      return {
        exito: false,
        mensaje: `No tengo "${productoBase.nombre_producto}" de ${medida.cantidad}${medida.unidad}. Tengo: ${opciones}`,
        textoReconocido: textoVoz
      };
    }
    
    // 8b. NO ESPECIFICÓ MEDIDA - obtener variantes disponibles
    const variantes = await listarVariantesProducto(productoBase.id_producto);
    
    if (variantes.length === 0) {
      return {
        exito: false,
        mensaje: `"${productoBase.nombre_producto}" no tiene stock disponible`,
        textoReconocido: textoVoz
      };
    }
    
    if (variantes.length === 1) {
      // Una sola variante - agregar directamente
      const variante = variantes[0];
      console.log(`✅ Una sola variante disponible`);
      return {
        exito: true,
        tipo: 'una_variante',
        producto: {
          id_producto: productoBase.id_producto,
          id_variante: variante.id_variante,
          nombre: `${productoBase.nombre_producto} ${variante.etiqueta}`,
          precio: variante.precio_venta,
          stock: variante.stock_variante
        },
        cantidad: cantidadProductos,
        textoReconocido: textoVoz
      };
    }
    
    // Múltiples variantes - abrir modal para seleccionar
    console.log(`⚠️ Múltiples variantes - necesita selección`);
    return {
      exito: true,
      tipo: 'requiere_seleccion',
      requiere_variante: true,
      producto: {
        id_producto: productoBase.id_producto,
        nombre: productoBase.nombre_producto
      },
      variantes: variantes.map(v => ({
        id_variante: v.id_variante,
        etiqueta: v.etiqueta,
        cantidad_valor: v.cantidad_valor,
        unidad_medida: v.unidad_medida,
        precio: v.precio_venta,
        stock: v.stock_variante
      })),
      cantidad: cantidadProductos,
      textoReconocido: textoVoz
    };
    
  } catch (error) {
    console.error('❌ Error:', error);
    return {
      exito: false,
      tipo: 'error',
      mensaje: 'Error al procesar el comando',
      error: error.message,
      textoReconocido: textoVoz
    };
  }
}

module.exports = {
  procesarComandoVoz,
  buscarProductoBase,
  listarVariantesProducto,
  buscarVariantePorMedida,
  extraerMedidaConPosicion,
  removerMedidaDelTexto,
  extraerCantidadInicial,
  extraerCantidadPalabras,
  limpiarTextoComando,
  normalizarUnidad,
  SINONIMOS_AGREGAR,
  PALABRAS_UNIDAD
};