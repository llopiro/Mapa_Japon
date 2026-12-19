# Japón día a día (mapa del viaje, v8)

Mapa interactivo del viaje a Japón (23 dic 2026 – 7 ene 2027). Mapa a pantalla completa con panel deslizante, dos pestañas separadas («Ruta y guía» y «Comer»), paso a paso por tramos, rutas A/B el 24 y el 25, guía por apartados con «Escuchar» y modo Hoy.

- `index.html`: la app; carga los datos de `ruta.json`, `guia.json`, `comer.json` y `trazados.json`.
- `sw.js` y `manifest.webmanifest`: instalación en el móvil y uso sin conexión.
- `herramientas/trazados.html`: descarga de OpenStreetMap las vías y los caminos a pie y genera los trazados.
- La versión de un solo archivo («Japon mapa v8.html», con los datos dentro) está en la carpeta del proyecto, no aquí.

Parámetros: `?ahora=2026-12-24T06:30` (hora de Japón), `?dia=2026-12-25`, `?ruta=B`, `?tab=comer`, `?paso=3`.

- `widget-datos.json`: el plan día a día (21 dic – 8 ene) para el widget del móvil. Lo genera `herramientas/widget-datos.js` a partir de `ruta.json`, `guia.json` y el planificador de `index.html` (mismas horas que la web, ruta A); vuelos y días en España están en `herramientas/widget-extra.json`. Se regenera solo con la acción `widget-datos` al cambiar la web; a mano: `node herramientas/widget-datos.js`.
