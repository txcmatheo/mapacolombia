/*
 * ─────────────────────────────────────────────────────────────────────────────
 *  DATOS DEL MAPA — este es el único archivo que hay que editar.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  🤖 Automático: cada día una GitHub Action revisa el canal de YouTube y
 *     agrega sola los videos cuyo título nombra una ciudad (ver
 *     tools/actualizar-videos.mjs). Si sale un vlog sin ciudad en el
 *     título, abre un aviso (issue) en GitHub para que le pongas la ciudad.
 *
 *  ➕ Agregar un video a mano: añade una línea en VIDEOS con el ID de YouTube
 *     (lo que va después de "watch?v=") y la ciudad:
 *       { id: "XXXXXXXXXXX", ciudad: "Cali", fecha: "2026-01-31" },
 *     Si no pones título, la página lo busca sola en YouTube.
 *     La fecha sirve para ordenar los videos y dibujar la ruta.
 *
 *  ➕ Agregar una ciudad nueva:
 *     añádela en CIUDADES con sus coordenadas y el departamento
 *     (usa el nombre del departamento tal cual aparece en DEPARTAMENTOS).
 */

window.CANAL = {
  nombre: "Carlogato",
  lema: "Viajes por Colombia",
  kick: "carlogato",
  youtube: "https://www.youtube.com/@Srcarlogato",
  youtubeId: "UCKqxcBGZhLnb0BiwhXGSFOg",   // lo usa la actualización automática diaria
};

/* Ciudades visitadas. `depto` = clave del departamento (ver DEPARTAMENTOS). */
window.CIUDADES = {
  "Bogotá":       { coords: [4.7110, -74.0721],  depto: "SANTAFE DE BOGOTA D.C" },
  "Medellín":     { coords: [6.2442, -75.5812],  depto: "ANTIOQUIA" },
  "Cali":         { coords: [3.4516, -76.5320],  depto: "VALLE DEL CAUCA" },
  "Buga":         { coords: [3.9028, -76.2979],  depto: "VALLE DEL CAUCA" },
  "Tuluá":        { coords: [4.0836, -76.1960],  depto: "VALLE DEL CAUCA" },
  "Ibagué":       { coords: [4.4389, -75.2142],  depto: "TOLIMA" },
  "Barranquilla": { coords: [10.9639, -74.7966], depto: "ATLANTICO" },
  "Cartagena":    { coords: [10.3910, -75.4794], depto: "BOLIVAR" },
};

/* Departamentos que cuentan como visitados aunque no tengan una ciudad propia
   en la lista (por ejemplo, Cundinamarca por la visita a Bogotá). */
window.DEPTOS_EXTRA = { "CUNDINAMARCA": "Bogotá" };

/*
 * Videos. `ciudad` puede ser un texto o una lista (un video en varias ciudades).
 * `fecha` = fecha de publicación (AAAA-MM-DD) y `duracion` en segundos.
 */
window.VIDEOS = [
  // Bogotá
  { id: "DuiU8dv71zY", ciudad: "Bogotá", titulo: "PROBANDO LAS HAMBURGUESAS DE WESTCOL 🍔 ¿Valen la pena? | CarloGato", fecha: "2025-12-22", duracion: 619 },
  { id: "yvVaG0fOHC0", ciudad: "Bogotá", titulo: "CUANTO VALE TU OUTFIT? para STREAM FIGHTER 4", fecha: "2025-10-30", duracion: 417 },
  { id: "6aZqbI1X81Q", ciudad: "Bogotá", titulo: "Costeño Prueba la CHANGUA por Primera Vez… y le Puse 2/10 ⭐", fecha: "2026-12-10", duracion: 487 },

  // Medellín
  { id: "GY9k2Eei9lc", ciudad: "Medellín", titulo: "VISITANDO LA COMUNA 13 DE MEDELLIN COLOMBIA | Srcarlogato", fecha: "2024-10-26", duracion: 1199 },
  { id: "LRWOf6M2rVw", ciudad: "Medellín", titulo: "ASÍ FUE STREAM FIGHTERS 3 🥊VLOG DE MI EXPERIENCIA | Srcarlogato", fecha: "2024-10-24", duracion: 1838 },
  { id: "zy6iGoDQQL0", ciudad: "Medellín", titulo: "PROBANDO EL MEJOR RAMEN DE COLOMBIA 🍜🌏", fecha: "2024-06-25", duracion: 901 },

  // Cali
  { id: "B8qHNkH3w2g", ciudad: "Cali", titulo: "EL MEJOR PARCHE DE DISFRACES EN CALI👻 | Srcarlogato", fecha: "2024-11-05", duracion: 417 },
  { id: "6O2OVgK0YV8", ciudad: "Cali", titulo: "PROBÉ COMIDA VALLUNA EN EL MEJOR RESTAURANTE DE CALI *EL ZAGUAN*😱 | Srcarlogato", fecha: "2024-09-28", duracion: 458 },
  { id: "ncEH71nPy0s", ciudad: "Cali", titulo: "EXPLORANDO EL SALVAJE ZOOLOGICO DE CALI🐊🦁 | VLOG EN EL ZOOLOGICO DE CALI😱", fecha: "2024-10-08", duracion: 837 },
  { id: "tFY97tCfr4M", ciudad: "Cali", titulo: "BORONDO CALI MIRADOR KM 2 | Srcarlogato", fecha: "2024-12-04", duracion: 408 },
  { id: "a9zNqCisq88", ciudad: "Cali", titulo: "CUANTO VALE TU OUTFIT EN STREAM IRL | Srcarlogato", fecha: "2024-09-23", duracion: 559 },
  { id: "EHCRB16tkEU", ciudad: "Cali", titulo: "TÚNELES OCULTOS BAJO LA CIUDAD DE CALI COLOMBIA", fecha: "2024-10-18", duracion: 1308 },
  { id: "UqILNc2QP0c", ciudad: "Cali", titulo: "PROBÉ MAS DE 15 TIPOS DE AJIES PICANTES 😱 | Srcarlogato", fecha: "2024-10-04", duracion: 742 },

  // Buga y Tuluá
  { id: "1R91c6-iTmY", ciudad: ["Buga", "Tuluá"], titulo: "CONOCIENDO LA CIUDAD DE BUGA Y PESCANDO EN TULUA | ¡impresionante!", fecha: "2024-10-13", duracion: 865 },

  // Ibagué
  { id: "3f-ojZmX11Q", ciudad: "Ibagué", titulo: "EL PUENTE MALDITO DE COLOMBIA *MUY P3RTURBAD0R | Srcarlogato", fecha: "2024-10-30", duracion: 1818 },
  { id: "Dz05d2iniPs", ciudad: "Ibagué", titulo: "RODADA DEL TERROR EN IBAGUE🔥| Srcarlogato", fecha: "2024-10-28", duracion: 620 },

  // Barranquilla
  { id: "E7VPfQRzSAo", ciudad: "Barranquilla", titulo: "Así se juega PÁDEL en Barranquilla… Nivel DIOS 😮💥", fecha: "2025-11-25", duracion: 1688 },
  { id: "gEb5Fh-QSLc", ciudad: "Barranquilla", titulo: "Así es el Restaurante más Lujoso de Barranquilla", fecha: "2025-10-03", duracion: 1063 },
  { id: "uy2K2eEpNJc", ciudad: "Barranquilla", titulo: "LA MEJOR COMIDA RÁPIDA DE BARRANQUILLA😱", fecha: "2025-09-12", duracion: 450 },
  { id: "OP-2mDNmg8A", ciudad: "Barranquilla", titulo: "PROBANDO LOS GO KARTS MÁS RÁPIDOS DE BARRANQUILLA", fecha: "2025-09-16", duracion: 656 },
  { id: "no6vb3vd00Y", ciudad: "Barranquilla", titulo: "VOLANDO COMETAS CON LA GANGA | CarloGato", fecha: "2025-12-09", duracion: 1585 },
  { id: "iNf5eZGwJ5E", ciudad: "Barranquilla", titulo: "PARTIDO DE FÚTBOL CON LOS COLES EN BARRANQUILLA⚽", fecha: "2025-12-05", duracion: 2572 },
  { id: "PBOs3eGUTnY", ciudad: "Barranquilla", titulo: "¡Probé el HELADO DE SALCHIPAPA!🤮🍦¿Es bueno como dicen? 🧐", fecha: "2025-01-29", duracion: 640 },
  { id: "-atWIY-rkBU", ciudad: "Barranquilla", titulo: "NOCHE DE BOLOS CON LOS COLES 🤑🔥| CARLOGATO", fecha: "2025-09-09", duracion: 1426 },
  { id: "mragF_CcPSA", ciudad: "Barranquilla", titulo: "Fuí al Zoológico de Barranquilla y NO Esperaba Ver Esto 🐆", fecha: "2025-09-24", duracion: 1162 },

  // Cartagena
  { id: "7JOchiRoyRQ", ciudad: "Cartagena", titulo: "¡VISITÉ el CENTRO HISTORICO de Cartagena!", fecha: "2025-02-23", duracion: 596 },
  { id: "smnXYzUM3lc", ciudad: "Cartagena", titulo: "Visité el Castillo San Felipe de Cartagena 🏰 | Srcarlogato", fecha: "2025-01-16", duracion: 853 },
];

/* Nombre legible y región natural de cada departamento (clave = nombre en el GeoJSON). */
window.DEPARTAMENTOS = {
  "SANTAFE DE BOGOTA D.C": ["Bogotá D.C.", "Andina"],
  "ANTIOQUIA": ["Antioquia", "Andina"],
  "BOYACA": ["Boyacá", "Andina"],
  "CALDAS": ["Caldas", "Andina"],
  "CUNDINAMARCA": ["Cundinamarca", "Andina"],
  "HUILA": ["Huila", "Andina"],
  "NORTE DE SANTANDER": ["Norte de Santander", "Andina"],
  "QUINDIO": ["Quindío", "Andina"],
  "RISARALDA": ["Risaralda", "Andina"],
  "SANTANDER": ["Santander", "Andina"],
  "TOLIMA": ["Tolima", "Andina"],
  "ATLANTICO": ["Atlántico", "Caribe"],
  "BOLIVAR": ["Bolívar", "Caribe"],
  "CESAR": ["Cesar", "Caribe"],
  "CORDOBA": ["Córdoba", "Caribe"],
  "LA GUAJIRA": ["La Guajira", "Caribe"],
  "MAGDALENA": ["Magdalena", "Caribe"],
  "SUCRE": ["Sucre", "Caribe"],
  "CHOCO": ["Chocó", "Pacífica"],
  "CAUCA": ["Cauca", "Pacífica"],
  "NARIÑO": ["Nariño", "Pacífica"],
  "VALLE DEL CAUCA": ["Valle del Cauca", "Pacífica"],
  "ARAUCA": ["Arauca", "Orinoquía"],
  "CASANARE": ["Casanare", "Orinoquía"],
  "META": ["Meta", "Orinoquía"],
  "VICHADA": ["Vichada", "Orinoquía"],
  "AMAZONAS": ["Amazonas", "Amazonía"],
  "CAQUETA": ["Caquetá", "Amazonía"],
  "GUAINIA": ["Guainía", "Amazonía"],
  "GUAVIARE": ["Guaviare", "Amazonía"],
  "PUTUMAYO": ["Putumayo", "Amazonía"],
  "VAUPES": ["Vaupés", "Amazonía"],
  "ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA": ["San Andrés y Providencia", "Insular"],
};
