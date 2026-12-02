# Carlogato · Mapa de viajes por Colombia

Mapa animado con las ciudades que ha visitado Carlogato y los videos de cada una.

**En vivo:** https://txcmatheo.github.io/mapacolombia/

## Qué tiene

- Mapa ilustrado de los 32 departamentos con relieve 3D, colores por región y animación de entrada.
- Los departamentos se elevan al pasar el ratón; los visitados brillan.
- Ruta de viaje animada (con un avión) que une las ciudades en el orden de su primer video.
- **Modo recorrido** (botón "Ver recorrido"): viaja ciudad por ciudad dibujando la ruta, con una
  tarjeta por parada, pausa, anterior/siguiente y atajos de teclado (espacio, ← →, Escape).
- Pines con la miniatura del último video de cada ciudad y el número de videos.
- Lista de videos filtrable por ciudad o departamento, con reproductor dentro de la página.
- Buscador de videos por título, ciudad o departamento (sin importar tildes; atajo: tecla `/`).
- Botón **Sorpréndeme**: elige un video al azar, vuela a su ciudad y lo reproduce.
- Estado de Kick en vivo: directo, espectadores, título del stream y seguidores.
- Enlaces directos: `…/mapacolombia/#cali`, `#barranquilla`, `#d-valle-del-cauca`…
- Diseño para móvil con hoja inferior deslizable.

## Actualización automática

Todos los días a las 8:00 a. m. (hora de Colombia) la GitHub Action
[`Actualizar videos`](.github/workflows/actualizar-videos.yml) revisa el canal de YouTube:

- Si un video nuevo nombra una ciudad en el título ("…en **Santa Marta**…"), lo agrega solo a
  `datos.js` (y la ciudad también, si no estaba) y la página se vuelve a publicar.
- Los shorts y clips (con hashtags o de menos de 4 minutos) se ignoran.
- Si sale un vlog largo sin ciudad en el título, abre un aviso (issue) con la línea lista para
  copiar en `datos.js`; solo hay que escribir la ciudad.

Se puede lanzar a mano en **Actions → Actualizar videos → Run workflow**, o en local con
`node tools/actualizar-videos.mjs` (añade `--prueba` para ver qué haría sin cambiar nada).
Los videos ya revisados quedan en `tools/vistos.json`.

> GitHub pausa las tareas programadas de un repositorio sin actividad durante 60 días. Si pasa,
> basta con volver a activarla en la pestaña Actions.

## Agregar videos o ciudades a mano

Todo se edita en **`datos.js`**:

```js
// un video nuevo (el ID es lo que va después de "watch?v=")
{ id: "XXXXXXXXXXX", ciudad: "Cali", fecha: "2026-01-31" },

// una ciudad nueva
"Santa Marta": { coords: [11.2408, -74.2110], depto: "MAGDALENA" },
```

El título y la duración son opcionales: si faltan, la página busca el título en YouTube.

## Archivos

| Archivo | Para qué |
|---|---|
| `index.html` | Estructura de la página |
| `datos.js` | Ciudades y videos (lo único que hay que editar) |
| `assets/app.js` | Lógica del mapa, la lista y el reproductor |
| `assets/styles.css` | Estilos |
| `assets/colombia-geo.js` | Límites de los departamentos (GeoJSON compacto) |
| `assets/og-image.jpg` | Imagen de vista previa al compartir el enlace |
| `assets/favicon.svg` | Ícono de la pestaña |
| `tools/actualizar-videos.mjs` | Busca videos nuevos en el canal y los agrega a `datos.js` |
| `tools/vistos.json` | Videos ya revisados que no son de viajes |
| `.github/workflows/actualizar-videos.yml` | Ejecuta la actualización todos los días |

Para probarlo en local basta con abrir `index.html` en el navegador, o servir la carpeta con
`python -m http.server`.
