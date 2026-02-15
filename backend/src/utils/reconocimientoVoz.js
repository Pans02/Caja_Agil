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

// ==================== SINÓNIMOS DE COMANDOS (MODISMOS CHILENOS) ====================
const SINONIMOS_AGREGAR = [
  // Verbos formales
  'agregar', 'agrega', 'agréga', 'agrégame', 'agregue',
  'dame', 'damelo', 'dámelo', 'deme',
  'ponme', 'poner', 'pónme', 'pon', 'póngame',
  'coloca', 'colócame', 'colocame', 'colocar',
  'trae', 'traeme', 'tráeme', 'traer',
  'vende', 'vender', 'vendeme', 'véndeme',
  
  // Modismos chilenos (el sistema los reconoce pero NO los dice)
  'pásame', 'pasame', 'pasa', 'pasar',
  'échame', 'echame', 'echa', 'echar',
  'méteme', 'meteme', 'mete', 'meter',
  'alcánzame', 'alcanzame', 'alcanza',
  'regálame', 'regalame', 'regala',
  
  // Expresiones de necesidad
  'necesito', 'necesita', 'necesitaría',
  'quiero', 'quisiera', 'querría',
  'ocupo', 'ocuparía',  // modismo chileno
  'me das', 'me dai',  // modismo chileno
  'me pasai', 'me pasas',  // modismo chileno informal
  'me vendí', 'me vendes',
  
  // Artículos
  'un', 'una', 'uno', 'unos', 'unas'
];

// Palabras relacionadas a unidades
const PALABRAS_UNIDAD = [
  'litro', 'litros', 'lts', 'lt', 'l',
  'mililitro', 'mililitros', 'ml', 'mls',
  'gramo', 'gramos', 'gr', 'grs', 'g',
  'kilo', 'kilos', 'kg', 'kgs',
  'unidad', 'unidades', 'un', 'una',
  'docena', 'docenas'  // 1 docena = 12 unidades
];

// Palabras de envase/contenedor (se reconocen pero se ignoran)
const PALABRAS_CONTENEDOR = [
  'paquete', 'paquetes',
  'botella', 'botellas',
  'caja', 'cajas',
  'lata', 'latas',
  'bolsa', 'bolsas',
  'frasco', 'frascos',
  'envase', 'envases',
  'tarro', 'tarros',
  'bidón', 'bidones',
  'tetra', 'tetras', 'tetrapak',
  'sixpack', 'six pack'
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
    'cero': 0, 'uno': 1, 'una': 1, 'un': 1, 'dos': 2, 'tres': 3, 'cuatro': 4,
    'cinco': 5, 'seis': 6, 'siete': 7, 'ocho': 8, 'nueve': 9,
    'diez': 10, 'once': 11, 'doce': 12, 'trece': 13, 'catorce': 14,
    'quince': 15, 'dieciséis': 16, 'diecisiete': 17, 'dieciocho': 18, 'diecinueve': 19,
    'veinte': 20, 'veintiuno': 21, 'veintidós': 22, 'veintitrés': 23,
    'treinta': 30, 'cuarenta': 40, 'cincuenta': 50, 
    'sesenta': 60, 'setenta': 70, 'ochenta': 80, 'noventa': 90,
    'cien': 100, 'doscientos': 200, 'trescientos': 300,
    'medio': 0.5, 'media': 0.5
  };
  
  return cantidades[p] !== undefined ? cantidades[p] : null;
}

// ==================== NORMALIZAR UNIDAD ====================
function normalizarUnidad(unidad) {
  const u = unidad.toLowerCase();
  
  if (['litros', 'litro', 'lts', 'lt', 'l'].includes(u)) return 'L';
  if (['mililitros', 'mililitro', 'ml', 'mls'].includes(u)) return 'ml';
  if (['kilos', 'kilo', 'kg', 'kgs'].includes(u)) return 'kg';
  if (['gramos', 'gramo', 'gr', 'grs', 'g'].includes(u)) return 'g';
  if (['unidades', 'unidad', 'un', 'una'].includes(u)) return 'unidad';
  if (['docena', 'docenas'].includes(u)) return 'unidad';  // Docena se normaliza a unidad
  
  return u;
}

// ==================== CONVERTIR UNIDADES INTELIGENTEMENTE ====================
function convertirUnidades(cantidad, unidad) {
  const conversiones = [];
  
  conversiones.push({ cantidad, unidad });
  
  // Conversiones gramos ↔ kilos
  if (unidad === 'g') {
    if (cantidad >= 1000 && cantidad % 1000 === 0) {
      conversiones.push({ cantidad: cantidad / 1000, unidad: 'kg' });
    } else if (cantidad >= 1000) {
      conversiones.push({ cantidad: cantidad / 1000, unidad: 'kg' });
    }
  }
  
  if (unidad === 'kg') {
    conversiones.push({ cantidad: cantidad * 1000, unidad: 'g' });
  }
  
  // Conversiones mililitros ↔ litros
  if (unidad === 'ml') {
    if (cantidad >= 1000 && cantidad % 1000 === 0) {
      conversiones.push({ cantidad: cantidad / 1000, unidad: 'L' });
    } else if (cantidad >= 1000) {
      conversiones.push({ cantidad: cantidad / 1000, unidad: 'L' });
    }
  }
  
  if (unidad === 'L') {
    conversiones.push({ cantidad: cantidad * 1000, unidad: 'ml' });
  }
  
  console.log(`🔄 Conversiones posibles:`, conversiones.map(c => `${c.cantidad}${c.unidad}`).join(', '));
  
  return conversiones;
}

// ==================== EXTRAER MEDIDA MEJORADO ====================
function extraerMedidaConPosicion(texto) {
  const textoLimpio = texto.toLowerCase().trim();
  
  // PATRÓN 1: número + unidad (ej: "1 L", "500ml", "1.5 litros", "1000g")
  const patron1 = /(\d+(?:[.,]\d+)?)\s*(?:de\s+)?[,\s]?\s*(litros?|lts?|ml|mls?|mililitros?|gramos?|gr?s?|g|kilos?|kg|kgs?|unidades?|docenas?)/i;
  
  const match1 = textoLimpio.match(patron1);
  if (match1) {
    let cantidad = parseFloat(match1[1].replace(',', '.'));
    let unidad = match1[2].toLowerCase();
    
    // Si es docena, convertir a unidades
    if (['docena', 'docenas'].includes(unidad)) {
      cantidad = cantidad * 12;
      unidad = 'unidad';
    }
    
    unidad = normalizarUnidad(unidad);
    console.log(`📏 Medida extraída (con número): ${cantidad}${unidad}`);
    return { cantidad, unidad };
  }
  
  // PATRÓN 2: expresiones especiales
  const expresionesEspeciales = {
    // Docenas
    'media docena': { cantidad: 6, unidad: 'unidad' },
    'una docena': { cantidad: 12, unidad: 'unidad' },
    'dos docenas': { cantidad: 24, unidad: 'unidad' },
    'tres docenas': { cantidad: 36, unidad: 'unidad' },
    
    // Kilos
    'kilo y medio': { cantidad: 1.5, unidad: 'kg' },
    'medio kilo': { cantidad: 0.5, unidad: 'kg' },
    'cuarto de kilo': { cantidad: 0.25, unidad: 'kg' },
    
    // Litros
    'litro y medio': { cantidad: 1.5, unidad: 'L' },
    'medio litro': { cantidad: 0.5, unidad: 'L' },
    'cuarto de litro': { cantidad: 0.25, unidad: 'L' },
    'dos litros': { cantidad: 2, unidad: 'L' },
    'tres litros': { cantidad: 3, unidad: 'L' },
  };
  
  for (const [expresion, medida] of Object.entries(expresionesEspeciales)) {
    if (textoLimpio.includes(expresion)) {
      console.log(`📏 Medida especial extraída: ${medida.cantidad}${medida.unidad}`);
      return medida;
    }
  }
  
  // PATRÓN 3: solo palabra de unidad (ej: "litro", "un litro", "kilo", "docena")
  for (const palabra of PALABRAS_UNIDAD) {
    const regex = new RegExp(`\\b${palabra}\\b`, 'i');
    if (regex.test(textoLimpio)) {
      const patronConArticulo = new RegExp(`(un|una|media|medio)?\\s*${palabra}`, 'i');
      const matchArticulo = textoLimpio.match(patronConArticulo);
      
      let cantidad = 1;
      
      if (matchArticulo && matchArticulo[1]) {
        const articulo = matchArticulo[1].toLowerCase();
        if (['media', 'medio'].includes(articulo)) {
          cantidad = 0.5;
        } else if (['un', 'una'].includes(articulo)) {
          cantidad = 1;
        }
      }
      
      // Si es docena, convertir a unidades
      if (['docena', 'docenas'].includes(palabra)) {
        cantidad = cantidad * 12;
        const unidad = 'unidad';
        console.log(`📏 Medida extraída (docena → unidades): ${cantidad}${unidad}`);
        return { cantidad, unidad };
      }
      
      const unidad = normalizarUnidad(palabra);
      console.log(`📏 Medida extraída (solo unidad): ${cantidad}${unidad}`);
      return { cantidad, unidad };
    }
  }
  
  return null;
}

// ==================== REMOVER MEDIDA DEL TEXTO ====================
function removerMedidaDelTexto(texto) {
  let resultado = texto.toLowerCase().trim();
  
  // Remover expresiones especiales completas
  const expresionesRemover = [
    // Docenas
    'media docena', 'una docena', 'dos docenas', 'tres docenas',
    // Kilos
    'kilo y medio', 'medio kilo', 'cuarto de kilo',
    // Litros
    'litro y medio', 'medio litro', 'cuarto de litro',
    'dos litros', 'tres litros', 'cuatro litros'
  ];
  
  for (const expr of expresionesRemover) {
    resultado = resultado.replace(new RegExp(expr, 'gi'), '');
  }
  
  // Remover patrón 1: número + unidad (incluyendo docenas)
  resultado = resultado.replace(/(\d+(?:[.,]\d+)?)\s*(?:de\s+)?[,\s]?\s*(litros?|lts?|ml|mls?|mililitros?|gramos?|gr?s?|g|kilos?|kg|kgs?|unidades?|docenas?)/gi, '');
  
  // Remover patrón 2: "de litro", "de 1 L", "de docena", etc
  resultado = resultado.replace(/\bde\s+(litros?|lts?|ml|mls?|mililitros?|gramos?|gr?s?|g|kilos?|kg|kgs?|unidades?|docenas?)/gi, '');
  
  // Remover palabras de unidad sueltas
  for (const palabra of PALABRAS_UNIDAD) {
    const regex = new RegExp(`\\b(?:un|una|media|medio)?\\s*${palabra}s?\\b`, 'gi');
    resultado = resultado.replace(regex, '');
  }
  
  // Remover "de" sueltos
  resultado = resultado.replace(/\bde\b/gi, '');
  
  // Normalizar espacios
  resultado = resultado.replace(/[,\s]+/g, ' ').trim();
  
  return resultado;
}

// ==================== REMOVER PALABRAS CONTENEDOR ====================
/**
 * Remueve palabras de contenedor del texto
 * Ej: "dos paquetes de fideos" → "fideos"
 *     "tres botellas de coca cola" → "coca cola"
 */
function removerContenedores(texto) {
  let resultado = texto.toLowerCase().trim();
  
  // Remover patrón: (número)? + contenedor + "de"
  // Ej: "dos paquetes de", "paquetes de", "botella de"
  for (const contenedor of PALABRAS_CONTENEDOR) {
    // Patrón completo: número + contenedor + de
    const regex1 = new RegExp(`\\b\\d+\\s+${contenedor}\\s+de\\b`, 'gi');
    resultado = resultado.replace(regex1, '');
    
    // Patrón sin número: contenedor + de
    const regex2 = new RegExp(`\\b${contenedor}\\s+de\\b`, 'gi');
    resultado = resultado.replace(regex2, '');
    
    // Contenedor suelto al inicio o con artículo
    const regex3 = new RegExp(`\\b(?:un|una|unos|unas)?\\s*${contenedor}\\b`, 'gi');
    resultado = resultado.replace(regex3, '');
  }
  
  // Normalizar espacios
  resultado = resultado.replace(/\s+/g, ' ').trim();
  
  console.log(`📦 Texto sin contenedores: '${resultado}'`);
  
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
  
  // Remover modismos informales
  const palabrasRemover = ['por favor', 'gracias', 'disculpe', 'disculpa', 'porfa', 'plis', 'po', 'pues', 'oye', 'oe'];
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
  
  // Patrón 1: número dígito
  const matchNumero = textoRestante.match(/^(\d+)[\s,.]*(.*)$/);
  if (matchNumero) {
    cantidad = parseInt(matchNumero[1]);
    textoRestante = matchNumero[2].trim();
    console.log(`🔢 Cantidad (dígito): ${cantidad}`);
    return { cantidad, textoRestante };
  }
  
  // Patrón 2: palabra numérica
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
  
  console.log(`🔍 Buscando variante: ${cantidad}${unidad}`);
  
  const conversiones = convertirUnidades(cantidad, unidad);
  
  for (const conversion of conversiones) {
    const variante = await dbAsync.get(
      `SELECT 
        v.*,
        p.nombre_producto
      FROM variantes_productos v
      JOIN productos p ON v.id_producto = p.id_producto
      WHERE v.id_producto = ? 
        AND v.cantidad_valor = ? 
        AND LOWER(v.unidad_medida) = LOWER(?)
        AND v.stock_variante > 0`,
      [idProducto, conversion.cantidad, conversion.unidad]
    );
    
    if (variante) {
      console.log(`✅ Variante encontrada: ${variante.etiqueta}`);
      return variante;
    }
  }
  
  console.log(`❌ Variante NO encontrada`);
  return null;
}

// ==================== PROCESAR COMANDO DE VOZ ====================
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
    let textoSinMedida = removerMedidaDelTexto(textoLimpio);
    console.log('📝 Texto sin medida:', textoSinMedida);
    
    // PASO 4: Remover palabras de contenedor
    textoSinMedida = removerContenedores(textoSinMedida);
    
    // PASO 5: Extraer cantidad inicial
    const { cantidad: cantidadProductos, textoRestante } = extraerCantidadInicial(textoSinMedida);
    
    // PASO 6: Lo que queda es el nombre del producto
    let nombreProducto = textoRestante
      .replace(/[,.\s]+/g, ' ')
      .trim();
    
    console.log(`📦 Nombre producto extraído: '${nombreProducto}'`);
    console.log(`🛒 Cantidad pedida: ${cantidadProductos}`);
    if (medida) {
      console.log(`📏 Medida especificada: ${medida.cantidad}${medida.unidad}`);
    }
    
    // PASO 7: Buscar producto base
    const productoBase = await buscarProductoBase(nombreProducto);
    
    if (!productoBase) {
      return {
        exito: false,
        mensaje: `No se encontró el producto "${nombreProducto}". Por favor, intente con otro nombre.`,
        textoReconocido: textoVoz
      };
    }
    
    console.log(`✅ Producto encontrado: ${productoBase.nombre_producto}`);
    
    // PASO 8: Verificar si usa variantes
    if (!productoBase.usa_variantes) {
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
    
    // PASO 9: Producto con variantes
    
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
      
      const variantes = await listarVariantesProducto(productoBase.id_producto);
      const opciones = variantes.map(v => `${v.cantidad_valor}${v.unidad_medida}`).join(', ');
      return {
        exito: false,
        mensaje: `"${productoBase.nombre_producto}" no está disponible en ${medida.cantidad}${medida.unidad}. Presentaciones disponibles: ${opciones}`,
        textoReconocido: textoVoz
      };
    }
    
    const variantes = await listarVariantesProducto(productoBase.id_producto);
    
    if (variantes.length === 0) {
      return {
        exito: false,
        mensaje: `"${productoBase.nombre_producto}" no tiene stock disponible en este momento.`,
        textoReconocido: textoVoz
      };
    }
    
    if (variantes.length === 1) {
      const variante = variantes[0];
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
      mensaje: 'Error al procesar el comando. Por favor, intente nuevamente.',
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
  removerContenedores,
  extraerCantidadInicial,
  extraerCantidadPalabras,
  limpiarTextoComando,
  normalizarUnidad,
  convertirUnidades,
  SINONIMOS_AGREGAR,
  PALABRAS_UNIDAD,
  PALABRAS_CONTENEDOR
};