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

// ==================== BÚSQUEDA DE PRODUCTO BASE ====================
/**
 * Busca un producto por su nombre base (sin considerar variantes)
 * @param {string} nombreBuscar - Nombre del producto a buscar
 * @returns {Promise<Object|null>} - Producto base encontrado o null
 */
async function buscarProductoBase(nombreBuscar) {
  const dbAsync = promisifyDb(db);
  
  console.log(`🔍 Buscando producto base: '${nombreBuscar}'`);
  
  // 1. Búsqueda exacta
  let producto = await dbAsync.get(
    `SELECT * FROM productos WHERE LOWER(nombre_producto) = LOWER(?)`,
    [nombreBuscar]
  );
  
  if (producto) {
    console.log(`✅ Producto base encontrado (exacto): ${producto.nombre_producto}`);
    return producto;
  }
  
  // 2. Búsqueda con LIKE
  producto = await dbAsync.get(
    `SELECT * FROM productos WHERE LOWER(nombre_producto) LIKE LOWER(?)`,
    [`%${nombreBuscar}%`]
  );
  
  if (producto) {
    console.log(`✅ Producto base encontrado (LIKE): ${producto.nombre_producto}`);
    return producto;
  }
  
  console.log(`❌ Producto base NO encontrado: '${nombreBuscar}'`);
  return null;
}

// ==================== LISTAR VARIANTES DISPONIBLES ====================
/**
 * Obtiene todas las variantes disponibles de un producto (con stock > 0)
 * @param {number} idProducto - ID del producto base
 * @returns {Promise<Array>} - Array de variantes con stock disponible
 */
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

// ==================== EXTRAER MEDIDA DEL TEXTO ====================
/**
 * Extrae medida del texto de voz (ej: "2L", "600ml", "500g")
 * @param {string} texto - Texto de entrada
 * @returns {Object|null} - {cantidad: number, unidad: string} o null
 */
function extraerMedida(texto) {
  const textoLimpio = texto.toLowerCase().trim();
  
  // Patrones: "2 litros", "600 ml", "2l", "500g", "1 kilo"
  const patrones = [
    // Número + espacio + unidad completa
    /(\d+(?:\.\d+)?)\s*(litros?|lts?|ml|mililitros?|gramos?|gr?|g|kilos?|kg)/i,
    // Número pegado a unidad
    /(\d+(?:\.\d+)?)(l|ml|g|kg)/i
  ];
  
  for (const patron of patrones) {
    const match = textoLimpio.match(patron);
    if (match) {
      const cantidad = parseFloat(match[1]);
      let unidad = match[2].toLowerCase();
      
      // Normalizar unidades
      if (['litros', 'litro', 'lts', 'lt', 'l'].includes(unidad)) {
        unidad = 'L';
      } else if (['mililitros', 'mililitro', 'ml'].includes(unidad)) {
        unidad = 'ml';
      } else if (['kilos', 'kilo', 'kg'].includes(unidad)) {
        unidad = 'kg';
      } else if (['gramos', 'gramo', 'gr', 'g'].includes(unidad)) {
        unidad = 'g';
      } else if (['unidades', 'unidad', 'un'].includes(unidad)) {
        unidad = 'unidades';
      }
      
      console.log(`📏 Medida extraída: ${cantidad}${unidad}`);
      return { cantidad, unidad };
    }
  }
  
  // Patrones especiales de texto
  if (textoLimpio.includes('litro y medio') || textoLimpio.includes('uno y medio')) {
    return { cantidad: 1.5, unidad: 'L' };
  }
  if (textoLimpio.includes('dos litros')) {
    return { cantidad: 2, unidad: 'L' };
  }
  if (textoLimpio.includes('medio litro')) {
    return { cantidad: 0.5, unidad: 'L' };
  }
  
  return null;
}

// ==================== BUSCAR VARIANTE POR MEDIDA ====================
/**
 * Busca una variante específica por cantidad y unidad de medida
 * @param {number} idProducto - ID del producto base
 * @param {number} cantidad - Cantidad (ej: 2, 600, 0.5)
 * @param {string} unidad - Unidad de medida (L, ml, g, kg, unidades)
 * @returns {Promise<Object|null>} - Variante encontrada o null
 */
async function buscarVariantePorMedida(idProducto, cantidad, unidad) {
  const dbAsync = promisifyDb(db);
  
  console.log(`🔍 Buscando variante: ${cantidad}${unidad}`);
  
  // Convertir a unidades base para comparación
  let cantidadBase = cantidad;
  let unidadBase = unidad;
  
  // Convertir ml a L si es >= 1000
  if (unidad === 'ml' && cantidad >= 1000) {
    cantidadBase = cantidad / 1000;
    unidadBase = 'L';
  }
  // Convertir L a ml si es < 1
  if (unidad === 'L' && cantidad < 1) {
    cantidadBase = cantidad * 1000;
    unidadBase = 'ml';
  }
  // Convertir g a kg si es >= 1000
  if (unidad === 'g' && cantidad >= 1000) {
    cantidadBase = cantidad / 1000;
    unidadBase = 'kg';
  }
  // Convertir kg a g si es < 1
  if (unidad === 'kg' && cantidad < 1) {
    cantidadBase = cantidad * 1000;
    unidadBase = 'g';
  }
  
  // Buscar variante exacta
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
    [idProducto, cantidadBase, unidadBase]
  );
  
  if (variante) {
    console.log(`✅ Variante encontrada: ${variante.etiqueta}`);
    return variante;
  }
  
  // Intentar con la unidad original si no encontramos con la convertida
  if (cantidadBase !== cantidad || unidadBase !== unidad) {
    const varianteOriginal = await dbAsync.get(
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
    
    if (varianteOriginal) {
      console.log(`✅ Variante encontrada (original): ${varianteOriginal.etiqueta}`);
      return varianteOriginal;
    }
  }
  
  console.log(`❌ Variante NO encontrada`);
  return null;
}

// ==================== LIMPIAR TEXTO DE COMANDO ====================
/**
 * Limpia y normaliza el texto del comando de voz
 * @param {string} texto - Texto original del comando
 * @returns {string} - Texto limpio y normalizado
 */
function limpiarTextoComando(texto) {
  let textoLimpio = texto.toLowerCase().trim();
  
  // Remover signos de puntuación al inicio y final (¿, ?, !, ¡, comas, puntos)
  textoLimpio = textoLimpio.replace(/^[¿¡?!,.\s]+|[?!,.\s]+$/g, '');
  
  // Remover palabras de comando comunes
  const palabrasRemover = [
    'agrega', 'agregar', 'añade', 'añadir', 'quiero', 'dame', 
    'ponme', 'poner', 'vende', 'vender', 'un', 'una', 'uno',
    'oiga', 'hola', 'por favor', 'gracias', 'disculpe', 'disculpa'
  ];
  
  for (const palabra of palabrasRemover) {
    const regex = new RegExp(`\\b${palabra}\\b`, 'gi');
    textoLimpio = textoLimpio.replace(regex, '').trim();
  }
  
  // Convertir números escritos a dígitos
  const numerosTexto = {
    'cero': '0', 'uno': '1', 'dos': '2', 'tres': '3', 'cuatro': '4',
    'cinco': '5', 'seis': '6', 'siete': '7', 'ocho': '8', 'nueve': '9',
    'diez': '10', 'once': '11', 'doce': '12', 'quince': '15', 'veinte': '20'
  };
  
  for (const [textoNum, digito] of Object.entries(numerosTexto)) {
    const regex = new RegExp(`\\b${textoNum}\\b`, 'gi');
    textoLimpio = textoLimpio.replace(regex, digito);
  }
  
  // Limpiar espacios múltiples
  textoLimpio = textoLimpio.replace(/\s+/g, ' ').trim();
  
  return textoLimpio;
}

// ==================== PROCESAR COMANDO DE VOZ ====================
/**
 * Procesa un comando de voz y devuelve el producto/variante encontrado
 * @param {string} textoVoz - Texto capturado por reconocimiento de voz
 * @returns {Promise<Object>} - Resultado con producto/variante o error
 */
async function procesarComandoVoz(textoVoz) {
  console.log('\n' + '='.repeat(60));
  console.log('🎤 COMANDO DE VOZ RECIBIDO:', textoVoz);
  console.log('='.repeat(60));
  
  try {
    // 1. Limpiar texto
    const textoLimpio = limpiarTextoComando(textoVoz);
    console.log('🧹 Texto limpio:', textoLimpio);
    
    // 2. Extraer cantidadProductos (cantidad pedida por el cliente)
    let cantidadProductos = 1;
    const matchCantidad = textoLimpio.match(/^(\d+)\s+/);
    if (matchCantidad) {
      cantidadProductos = parseInt(matchCantidad[1]);
      console.log(`🔢 Cantidad de productos pedidos: ${cantidadProductos}`);
    }
    
    // 3. Extraer medida del producto (ej: "2L", "600ml")
    const medida = extraerMedida(textoLimpio);
    
    // 4. Extraer nombre del producto (sin la medida ni la cantidad inicial)
    let nombreProducto = textoLimpio;
    if (matchCantidad) {
      nombreProducto = nombreProducto.replace(/^\d+\s+/, '').trim();
    }
    if (medida) {
      // Remover la parte de la medida del nombre
      nombreProducto = nombreProducto.replace(/\d+(?:\.\d+)?\s*(litros?|lts?|ml|mililitros?|gramos?|gr?|g|kilos?|kg|l)/gi, '').trim();
    }
    
    console.log(`📦 Nombre producto extraído: '${nombreProducto}'`);
    
    // 5. Buscar producto base
    const productoBase = await buscarProductoBase(nombreProducto);
    
    if (!productoBase) {
      return {
        exito: false,
        mensaje: `No se encontró el producto "${nombreProducto}"`,
        textoReconocido: textoVoz
      };
    }
    
    // 6. Verificar si el producto usa variantes
    if (!productoBase.usa_variantes) {
      // Producto sin variantes - retornar directamente
      console.log(`✅ Producto sin variantes encontrado`);
      return {
        exito: true,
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
    
    // 7. Producto con variantes - verificar si se especificó medida
    if (medida) {
      // Se especificó medida - buscar variante exacta
      const variante = await buscarVariantePorMedida(
        productoBase.id_producto,
        medida.cantidad,
        medida.unidad
      );
      
      if (variante) {
        console.log(`✅ Variante específica encontrada`);
        return {
          exito: true,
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
      } else {
        // Medida especificada pero no encontrada
        return {
          exito: false,
          mensaje: `No se encontró "${productoBase.nombre_producto}" en tamaño ${medida.cantidad}${medida.unidad}`,
          textoReconocido: textoVoz
        };
      }
    }
    
    // 8. No se especificó medida - listar variantes disponibles
    const variantes = await listarVariantesProducto(productoBase.id_producto);
    
    if (variantes.length === 0) {
      return {
        exito: false,
        mensaje: `"${productoBase.nombre_producto}" no tiene variantes disponibles en stock`,
        textoReconocido: textoVoz
      };
    }
    
    if (variantes.length === 1) {
      // Solo una variante disponible - seleccionarla automáticamente
      const variante = variantes[0];
      console.log(`✅ Solo una variante disponible - selección automática`);
      return {
        exito: true,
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
    
    // 9. Múltiples variantes - requiere selección manual
    console.log(`⚠️ Múltiples variantes disponibles - requiere selección`);
    return {
      exito: true,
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
    console.error('❌ Error procesando comando de voz:', error);
    return {
      exito: false,
      mensaje: 'Error al procesar el comando de voz',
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
  extraerMedida,
  limpiarTextoComando
};