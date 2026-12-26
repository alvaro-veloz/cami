# Camila Bento · Psicóloga

Landing page para Camila Bento, psicóloga clínica en Ciudad del Este,
Paraguay. Sitio estático (HTML/CSS/JS), sin build ni dependencias de
instalación — se sirve directo.

Tipografía editorial (Fraunces + Bricolage Grotesque), color que cambia por capítulo,
animaciones con GSAP y detalles ilustrados a mano (doodles en SVG).

## Estructura

```
/
├── index.html
├── site.webmanifest
├── css/
│   └── style.css
├── js/
│   ├── script.js          # interacción del sitio
│   └── lottie-data.js     # animación Lottie del footer, incrustada
└── img/
    ├── foto-1.webp … foto-4.webp
    └── favicon/
        ├── favicon.ico
        ├── favicon.svg
        ├── favicon-96x96.png
        ├── apple-touch-icon.png
        ├── web-app-manifest-192x192.png
        └── web-app-manifest-512x512.png
```

## Stack

- HTML5 + CSS3. El color cambia por capítulo: la paleta está en `js/clima.js` y mueve `--bg`, `--text` y `--hilo`
- Títulos con letras que reaccionan al cursor (`js/letras.js`)
- JavaScript vanilla (sin framework)
- [GSAP](https://gsap.com/) + ScrollTrigger — animaciones de scroll
- [Matter.js](https://brm.io/matter-js/) — física de las piezas colgadas de «A tu lado»
- [lottie-web](https://github.com/airbnb/lottie-web) — animaciones `.json`
- WebGL propio para el hero y el proceso (`js/hilo.js`). Las manos se generan con `node tools/build-hands.mjs`
- Mapa del contacto generado con `tools/build-map.mjs` a partir de datos de OpenStreetMap (ODbL, requiere atribución)

## Características

- «El hilo»: dos manos sostienen una hebra roja en el hero; en el proceso, una frase sale del nudo con el scroll; `js/union.js` lleva la hebra de una sección a otra
- Fondo, texto e hilos cambian de color con el scroll y con cada tema de Servicios
- Visor de fotos colgadas del hilo (`js/visor.js`): se arrastra, y responde a teclado, rueda y gestos
- Sonido con botón de silencio (`js/sonido.js`, `audio/`): música ambiental en bucle, cada hilo cruje o cose según cuánto se mueve
- Menú a pantalla completa: el hilo subraya el capítulo elegido y lo tiñe con su color (`js/menu.js`)
- Párrafos que se desenredan palabra por palabra con GSAP (`js/parrafos.js`)
- Dos carruseles tipo marquee:
  - Especialidades — arrastrable (mouse/touch) con autoplay
  - Fotografías — autoplay fijo, con visor integrado
- Doodles SVG decorativos, con variantes de fondo a tamaño completo en mobile
- Slots de animación Lottie listos para usar (ver abajo)
- Totalmente responsive

## Animaciones Lottie

El sitio carga `lottie-web` vía CDN y expone tres contenedores:

| Selector | Estado | Fuente |
|---|---|---|
| `.footer-lottie` | Activo | `js/lottie-data.js` (`data-lottie-key="deep-learning"`) |
| `#ctaBandLottie` | Vacío | `data-lottie-src` |

Cada contenedor se activa automáticamente si tiene una fuente
asignada (por `data-lottie-src="url.json"` o una clave presente en
`window.LOTTIE_DATA`); si no, permanece oculto sin afectar el layout.

## Favicon

Genera el set completo de íconos (favicon, apple-touch-icon, Android
Chrome) con [RealFaviconGenerator](https://realfavicongenerator.net)
a partir de una imagen cuadrada de al menos 512×512px, y colocá los
archivos resultantes en `img/favicon/`:

```
img/favicon/
├── favicon.ico
├── favicon.svg
├── favicon-96x96.png
├── apple-touch-icon.png
├── web-app-manifest-192x192.png
└── web-app-manifest-512x512.png
```

Los nombres de los dos últimos archivos pueden variar según la
versión del generador — si no coinciden, ajustar las rutas dentro de
`site.webmanifest`.

## Licencia

Proyecto privado — todos los derechos reservados.

Al publicar cambios en `css/` o `js/`, sube el número `?v=` de `index.html`: Cloudflare y los navegadores guardan esos archivos hasta 4 horas.
