#!/usr/bin/env node
/*
 * Actualización automática de videos.
 *
 * Lee el feed RSS del canal de YouTube (CANAL.youtubeId en datos.js) y:
 *   • agrega a datos.js los videos nuevos cuyo título nombra una ciudad
 *     (las de CIUDADES y las de la lista LUGARES de abajo; si la ciudad es
 *     nueva, también la agrega a CIUDADES con sus coordenadas);
 *   • anota en tools/vistos.json todo lo demás para no volver a revisarlo;
 *   • reporta los vlogs largos sin ciudad en el título como "pendientes"
 *     (la GitHub Action abre un aviso con ellos).
 *
 * Uso:  node tools/actualizar-videos.mjs            (aplica los cambios)
 *       node tools/actualizar-videos.mjs --prueba   (solo muestra qué haría)
 *
 * Sin dependencias: Node 18 o superior.
 */
import { readFile, writeFile, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

// YouTube responde con cabeceras HTTP enormes que superan el límite por defecto de Node:
// el script se vuelve a lanzar solo con un límite mayor.
if (!process.execArgv.some(a => a.startsWith("--max-http-header-size"))) {
  const r = spawnSync(process.execPath,
    ["--max-http-header-size=131072", ...process.execArgv, fileURLToPath(import.meta.url), ...process.argv.slice(2)],
    { stdio: "inherit" });
  process.exit(r.status ?? 1);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// (Para pruebas se pueden cambiar con DATOS_FILE, VISTOS_FILE y FEED_FILE.)
const DATOS = process.env.DATOS_FILE || path.join(ROOT, "datos.js");
const VISTOS = process.env.VISTOS_FILE || path.join(ROOT, "tools", "vistos.json");
const PRUEBA = process.argv.includes("--prueba");
const MIN_VLOG = 240;            // segundos: más corto que esto se considera clip, no vlog

// Ciudades y pueblos que se reconocen en los títulos aunque todavía no estén en datos.js.
// [lat, lng], clave del departamento (igual que en DEPARTAMENTOS)
const LUGARES = {
  "Bogotá": [[4.7110, -74.0721], "SANTAFE DE BOGOTA D.C"],
  "Medellín": [[6.2442, -75.5812], "ANTIOQUIA"],
  "Cali": [[3.4516, -76.5320], "VALLE DEL CAUCA"],
  "Barranquilla": [[10.9639, -74.7966], "ATLANTICO"],
  "Cartagena": [[10.3910, -75.4794], "BOLIVAR"],
  "Santa Marta": [[11.2408, -74.2110], "MAGDALENA"],
  "Bucaramanga": [[7.1193, -73.1197], "SANTANDER"],
  "Cúcuta": [[7.8997, -72.4934], "NORTE DE SANTANDER"],
  "Pereira": [[4.8136, -75.6961], "RISARALDA"],
  "Manizales": [[5.0703, -75.5138], "CALDAS"],
  "Armenia": [[4.5339, -75.6811], "QUINDIO"],
  "Ibagué": [[4.4389, -75.2142], "TOLIMA"],
  "Villavicencio": [[4.1532, -73.6625], "META"],
  "Pasto": [[1.2136, -77.2811], "NARIÑO"],
  "Popayán": [[2.4448, -76.6147], "CAUCA"],
  "Neiva": [[2.9375, -75.3026], "HUILA"],
  "Tunja": [[5.5353, -73.3678], "BOYACA"],
  "Montería": [[8.7478, -75.8804], "CORDOBA"],
  "Sincelejo": [[9.3048, -75.3978], "SUCRE"],
  "Valledupar": [[10.4631, -73.2515], "CESAR"],
  "Riohacha": [[11.5444, -72.9072], "LA GUAJIRA"],
  "Quibdó": [[5.6919, -76.6583], "CHOCO"],
  "Leticia": [[-4.2153, -69.9406], "AMAZONAS"],
  "Yopal": [[5.3378, -72.3959], "CASANARE"],
  "Arauca": [[7.0847, -70.7591], "ARAUCA"],
  "Florencia": [[1.6144, -75.6062], "CAQUETA"],
  "Mocoa": [[1.1528, -76.6522], "PUTUMAYO"],
  "San Andrés": [[12.5847, -81.7006], "ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA"],
  "Inírida": [[3.8653, -67.9239], "GUAINIA"],
  "Mitú": [[1.2536, -70.2345], "VAUPES"],
  "Puerto Carreño": [[6.1890, -67.4859], "VICHADA"],
  "San José del Guaviare": [[2.5729, -72.6459], "GUAVIARE"],
  "Buga": [[3.9028, -76.2979], "VALLE DEL CAUCA"],
  "Tuluá": [[4.0836, -76.1960], "VALLE DEL CAUCA"],
  "Palmira": [[3.5394, -76.3036], "VALLE DEL CAUCA"],
  "Buenaventura": [[3.8801, -77.0312], "VALLE DEL CAUCA"],
  "Guatapé": [[6.2325, -75.1592], "ANTIOQUIA"],
  "Salento": [[4.6375, -75.5703], "QUINDIO"],
  "Villa de Leyva": [[5.6333, -73.5245], "BOYACA"],
  "Zipaquirá": [[5.0221, -74.0048], "CUNDINAMARCA"],
  "Girardot": [[4.3031, -74.8033], "CUNDINAMARCA"],
  "Melgar": [[4.2040, -74.6407], "TOLIMA"],
  "Barichara": [[6.6345, -73.2230], "SANTANDER"],
  "San Gil": [[6.5544, -73.1336], "SANTANDER"],
  "Taganga": [[11.2667, -74.1897], "MAGDALENA"],
  "Minca": [[11.1428, -74.1158], "MAGDALENA"],
  "Cabo de la Vela": [[12.1983, -72.1472], "LA GUAJIRA"],
  "Mompox": [[9.2417, -74.4264], "BOLIVAR"],
  "Rionegro": [[6.1551, -75.3737], "ANTIOQUIA"],
  "Santa Fe de Antioquia": [[6.5564, -75.8275], "ANTIOQUIA"],
  "Filandia": [[4.6739, -75.6583], "QUINDIO"],
  "Puerto Nariño": [[-3.7708, -70.3833], "AMAZONAS"],
  "Providencia": [[13.3500, -81.3667], "ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA"],
};

// Apodos que también cuentan como la ciudad
const APODOS = {
  "medallo": "Medellín",
  "curramba": "Barranquilla",
  "la arenosa": "Barranquilla",
  "la heroica": "Cartagena",
  "la nevera": "Bogotá",
  "bogota dc": "Bogotá",
};

const fold = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const words = s => ` ${fold(s).replace(/[^a-z0-9]+/g, " ").trim()} `;
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; mapacolombia-bot/1.0; +https://github.com/txcmatheo/mapacolombia)",
  "Accept-Language": "es-CO,es;q=0.9",
};

async function get(url) {
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} en ${url}`);
  return r.text();
}

const decode = s => s
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, "&");

function leerFeed(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: e.match(/<yt:videoId>([^<]+)/)?.[1],
    titulo: decode(e.match(/<title>([^<]*)/)?.[1] || "").trim(),
    fecha: e.match(/<published>(\d{4}-\d{2}-\d{2})/)?.[1],
    link: e.match(/<link rel="alternate" href="([^"]+)"/)?.[1] || "",
  })).filter(e => e.id);
}

async function detalles(id) {
  try {
    const html = await get(`https://www.youtube.com/watch?v=${id}&hl=es`);
    const secs = html.match(/"lengthSeconds":"(\d+)"/)?.[1];
    const fecha = (html.match(/"uploadDate":"(\d{4}-\d{2}-\d{2})/) || html.match(/"publishDate":"(\d{4}-\d{2}-\d{2})/))?.[1];
    return { duracion: secs ? Number(secs) : undefined, fecha };
  } catch {
    return {};                                       // YouTube a veces bloquea: no pasa nada
  }
}

function detectarCiudades(titulo, ciudades) {
  const t = words(titulo);
  const encontradas = new Set();
  for (const nombre of new Set([...Object.keys(ciudades), ...Object.keys(LUGARES)])) {
    if (t.includes(words(nombre))) encontradas.add(nombre);
  }
  for (const [apodo, nombre] of Object.entries(APODOS)) {
    if (t.includes(words(apodo))) encontradas.add(nombre);
  }
  return [...encontradas];
}

/** Inserta `texto` justo antes del cierre (`];` o `};`) del bloque que empieza en `inicio`. */
function insertarAntesDelCierre(src, inicio, cierre, texto) {
  const a = src.indexOf(inicio);
  if (a < 0) throw new Error(`No encontré "${inicio}" en datos.js`);
  const b = src.indexOf(`\n${cierre}`, a);
  if (b < 0) throw new Error(`No encontré el cierre "${cierre}" de "${inicio}" en datos.js`);
  return src.slice(0, b) + texto + src.slice(b);
}

async function main() {
  const src = await readFile(DATOS, "utf8");
  const ctx = { window: {} };
  vm.runInNewContext(src, ctx, { filename: "datos.js" });
  const { CANAL = {}, CIUDADES = {}, VIDEOS = [] } = ctx.window;
  if (!CANAL.youtubeId) throw new Error("Falta CANAL.youtubeId en datos.js");

  const vistos = existsSync(VISTOS) ? JSON.parse(await readFile(VISTOS, "utf8")) : {};
  const existentes = new Set(VIDEOS.map(v => v.id));

  const xml = process.env.FEED_FILE
    ? await readFile(process.env.FEED_FILE, "utf8")
    : await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${CANAL.youtubeId}`);
  const feed = leerFeed(xml);
  const nuevos = feed.filter(e => !existentes.has(e.id) && !vistos[e.id]);
  console.log(`Feed: ${feed.length} videos · nuevos por revisar: ${nuevos.length}`);

  const agregados = [], pendientes = [], ciudadesNuevas = {};
  for (const e of nuevos.reverse()) {                     // del más viejo al más nuevo
    const ciudades = detectarCiudades(e.titulo, CIUDADES);
    const d = await detalles(e.id);
    const fecha = d.fecha || e.fecha;
    // Shorts y clips (hashtags o menos de 4 min) nunca entran solos, aunque nombren una ciudad
    const esClip = e.link.includes("/shorts/") || /#\w/.test(e.titulo) || (d.duracion != null && d.duracion < MIN_VLOG);
    if (ciudades.length && !esClip) {
      ciudades.filter(c => !CIUDADES[c] && LUGARES[c]).forEach(c => { ciudadesNuevas[c] = LUGARES[c]; });
      agregados.push({ id: e.id, ciudades, titulo: e.titulo, fecha, duracion: d.duracion });
      console.log(`  + ${e.id}  [${ciudades.join(", ")}]  ${e.titulo}`);
      continue;
    }
    vistos[e.id] ={ titulo: e.titulo, fecha, motivo: esClip ? "clip" : "sin ciudad" };
    if (!esClip) {
      pendientes.push({ id: e.id, titulo: e.titulo, fecha, duracion: d.duracion });
      console.log(`  ? ${e.id}  (sin ciudad)  ${e.titulo}`);
    } else {
      console.log(`  · ${e.id}  (clip, se ignora)  ${e.titulo}`);
    }
  }

  let out = src;
  const nuevasCiudades = Object.entries(ciudadesNuevas);
  if (nuevasCiudades.length) {
    const lineas = nuevasCiudades.map(([n, [[la, lo], depto]]) =>
      `\n  ${JSON.stringify(n)}: { coords: [${la}, ${lo}], depto: ${JSON.stringify(depto)} },`).join("");
    out = insertarAntesDelCierre(out, "window.CIUDADES = {", "};", lineas);
  }
  if (agregados.length) {
    const hoy = new Date().toISOString().slice(0, 10);
    const lineas = `\n\n  // Agregados automáticamente el ${hoy}` + agregados.map(v => {
      const ciudad = v.ciudades.length > 1 ? JSON.stringify(v.ciudades) : JSON.stringify(v.ciudades[0]);
      return `\n  { id: ${JSON.stringify(v.id)}, ciudad: ${ciudad}, titulo: ${JSON.stringify(v.titulo)}` +
        `${v.fecha ? `, fecha: "${v.fecha}"` : ""}${v.duracion ? `, duracion: ${v.duracion}` : ""} },`;
    }).join("");
    out = insertarAntesDelCierre(out, "window.VIDEOS = [", "];", lineas);
  }

  // Comprobar que el datos.js resultante sigue siendo válido antes de guardarlo
  const check = { window: {} };
  vm.runInNewContext(out, check, { filename: "datos.js (nuevo)" });
  if (check.window.VIDEOS.length !== VIDEOS.length + agregados.length) throw new Error("datos.js quedó inconsistente; no se guarda.");

  if (!PRUEBA) {
    if (out !== src) await writeFile(DATOS, out);
    await writeFile(VISTOS, JSON.stringify(vistos, null, 2) + "\n");
  }

  // Resumen para GitHub Actions
  const md = [];
  if (agregados.length) {
    md.push(`### ✅ Videos agregados al mapa (${agregados.length})`, "");
    agregados.forEach(v => md.push(`- **${v.ciudades.join(", ")}** — [${v.titulo}](https://www.youtube.com/watch?v=${v.id})`));
    if (nuevasCiudades.length) md.push("", `Ciudades nuevas en el mapa: ${nuevasCiudades.map(([n]) => n).join(", ")}`);
    md.push("");
  }
  let pendientesMd = "";
  if (pendientes.length) {
    pendientesMd = [
      `Hay ${pendientes.length} video(s) nuevo(s) que parecen vlogs pero su título no nombra ninguna ciudad,`,
      "así que no se agregaron al mapa. Para agregarlos, copia la línea en `VIDEOS` dentro de `datos.js`",
      "y escribe la ciudad (si es nueva, agrégala también en `CIUDADES`):",
      "",
      ...pendientes.flatMap(v => [
        `- [${v.titulo}](https://www.youtube.com/watch?v=${v.id})${v.fecha ? ` · ${v.fecha}` : ""}`,
        "  ```js",
        `  { id: ${JSON.stringify(v.id)}, ciudad: "CIUDAD", titulo: ${JSON.stringify(v.titulo)}${v.fecha ? `, fecha: "${v.fecha}"` : ""}${v.duracion ? `, duracion: ${v.duracion}` : ""} },`,
        "  ```",
      ]),
      "",
      "_Si alguno no es de viajes, puedes ignorarlo: no se volverá a reportar._",
    ].join("\n");
    md.push(`### 🕵️ Videos sin ciudad (${pendientes.length})`, "", pendientesMd);
  }
  if (!agregados.length && !pendientes.length) md.push("Sin videos de viaje nuevos.");
  console.log("\n" + md.join("\n"));

  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md.join("\n") + "\n");
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `agregados=${agregados.length}\npendientes=${pendientes.length}\n`);
  }
  if (pendientes.length && process.env.RUNNER_TEMP) {
    await writeFile(path.join(process.env.RUNNER_TEMP, "pendientes.md"), pendientesMd + "\n");
  }
}

main().catch(err => {
  console.error("Error:", err.message);
  process.exit(1);
});
