# Carlogato · Mapa de viajes por Colombia

Mapa animado con las ciudades que ha visitado Carlogato y los videos de cada una.

**En vivo:** https://txcmatheo.github.io/mapacolombia/

## Qué tiene

- Mapa ilustrado de los 32 departamentos con relieve 3D, colores por región y animación de entrada.
- Los departamentos se elevan al pasar el ratón; los visitados brillan.
- Ruta de viaje animada (con un avión) que une las ciudades en el orden de su primer video.
- Pines con la miniatura del último video de cada ciudad y el número de videos.
- Lista de videos filtrable por ciudad o departamento, con reproductor dentro de la página.
- Buscador de videos por título, ciudad o departamento (sin importar tildes; atajo: tecla `/`).
- Botón **Sorpréndeme**: elige un video al azar, vuela a su ciudad y lo reproduce.
- Estado de Kick en vivo: directo, espectadores, título del stream y seguidores.
- Enlaces directos: `…/mapacolombia/#cali`, `#barranquilla`, `#d-valle-del-cauca`…
- Diseño para móvil con hoja inferior deslizable.

## Agregar videos o ciudades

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

Para probarlo en local basta con abrir `index.html` en el navegador, o servir la carpeta con
`python -m http.server`.
