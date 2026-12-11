# Foco

App para Windows que te avisa si juegas o entras en webs que distraen durante tu tiempo de foco. No cierra nada: te sale un aviso a pantalla completa con un video de motivacion que te dice que lo cierres. Si sigue abierto, te vuelve a avisar cada 2 minutos.

## Que hace

- **Sesiones de foco**: 25 min, 50 min o los minutos que quieras. No se pueden parar antes de tiempo.
- **Horario fijo**: por ejemplo de lunes a viernes de 16:00 a 20:00.
- **Juegos**: los busca sola en Steam, Epic Games y Riot Games. Tambien puedes anadir cualquier `.exe` a mano.
- **Webs** (YouTube, X/Twitter...): con una extension para el navegador. Solo avisa si la web esta en la pestana que estas usando.
- **Videos de motivacion**: eliges videos de tu PC (mp4, webm, m4v) y en cada aviso sale uno al azar.
- En el aviso puedes pulsar **"Vale, lo cierro"** (si en 2 min sigue abierto, vuelve a avisar) o **"Necesito 5 min"** escribiendo el motivo.
- Mientras estas en foco no puedes cambiar el horario, desactivar juegos o webs ni cerrar la app desde la bandeja.

## Usarla

Necesitas [Node.js](https://nodejs.org).

```
npm install
npm start
```

La app se queda en la bandeja del sistema (al lado del reloj). Al cerrar la ventana no se cierra la app.

### Extension para las webs

Vale para Chrome, Edge, Brave y Opera.

1. Abre `chrome://extensions` (en Edge `edge://extensions`).
2. Activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y elige la carpeta `extension` de este proyecto.
4. Para que tambien funcione en incognito: en los detalles de la extension, activa **Permitir en modo incognito**.

La extension no bloquea nada: solo le dice a Foco que web tienes en la pestana activa. Las webs se anaden desde la ventana de Foco.

## Tests

```
npm test
```

## Como funciona

- `src/games.js`: busca los juegos instalados (manifiestos de Steam y Epic, carpeta de Riot).
- `src/reglas.js`: decide si ahora toca foco, si hay un juego abierto y si una web esta en la lista. Sin Electron, por eso tiene tests.
- `src/main.js`: cada 3 segundos mira los procesos abiertos (`tasklist`) y la ultima web que ha dicho la extension. Si estas usando algo de la lista en foco, abre el aviso. Tambien abre un servidor en `127.0.0.1:47615` (solo accesible desde este PC) para la extension.
- `extension/background.js`: cuando cambias de pestana o de pagina, y cada 30 segundos, manda a la app el dominio de la pestana activa (solo si el navegador es la ventana que estas usando).

La configuracion se guarda en `%APPDATA%\foco\config.json`.

## Limites

Solo avisa: si no le haces caso, no cierra nada. Tampoco ve las webs de un navegador sin la extension (para eso, anade el `.exe` de ese navegador como si fuera un juego).

## Licencia

MIT
