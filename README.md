# Foco

App para Windows que te avisa si juegas o entras en webs que distraen durante tu tiempo de foco. No cierra nada: te sale un aviso a pantalla completa con un video de motivacion que te dice que lo cierres. Si lo sigues usando, te vuelve a avisar cada 2 minutos.

![Aviso a pantalla completa](docs/aviso.png)

## Que hace

- **Sesiones de foco**: 25 min, 50 min o los minutos que quieras. No se pueden parar antes de tiempo. Puedes escribir que vas a hacer: el aviso te lo recuerda y al acabar te pregunta si lo has hecho.
- **Descansos ganados**: por cada 25 min de foco ganas 5 min sin avisos. Caducan al acabar el dia. El rato que pasas en un juego o una web de la lista no cuenta como foco.
- **Horario fijo**: por ejemplo de lunes a viernes de 16:00 a 20:00.
- **Juegos**: los busca sola en Steam, Epic Games y Riot Games. Tambien puedes anadir cualquier `.exe` a mano. Solo avisa si tienes el juego delante, no si esta minimizado.
- **Limite de juego al dia**: cuenta lo que juegas, tambien fuera del foco, y te avisa al pasarte. Una vez pasado, ese dia no lo puedes subir.
- **Webs** (YouTube, X/Twitter...): con una extension para el navegador. Solo avisa si la web esta en la pestana que estas usando.
- **Videos para estudiar**: si un video de YouTube te hace falta, escribes el motivo y ese video no avisa hasta que acabe el foco. Los Shorts no se pueden permitir.
- **Videos de motivacion**: eliges videos de tu PC (mp4, webm, m4v) y en cada aviso sale uno al azar.
- En el aviso hay una pausa de 5 segundos para respirar antes de poder pulsar **"Vale, lo cierro"** (10 a partir del tercer aviso de lo mismo). Si en 2 min lo sigues usando, vuelve a avisar. Tambien puedes pulsar **"Necesito 5 min"** escribiendo el motivo.
- **Registro**: tiempo en foco y de juego, avisos, motivos y objetivos de hoy, y una grafica de los ultimos 7 dias.
- **Planta y racha**: la planta crece con el foco de hoy y se marchita con los avisos. La racha cuenta los dias seguidos con al menos 25 min de foco.
- **Arranca con Windows** escondida en la bandeja (se puede quitar).
- Mientras estas en foco no puedes cambiar el horario, desactivar juegos o webs ni cerrar la app desde la bandeja.

![Ventana de Foco](docs/ventana.png)

## Usarla

Necesitas [Node.js](https://nodejs.org).

```
npm install
npm start
```

Para crear el instalador (`dist/Foco-Setup-x.y.z.exe`):

```
npm run dist
```

El instalador no esta firmado, asi que Windows puede avisar de que no conoce el programa. El arranque con Windows solo funciona en la version instalada; si la vas a desinstalar, desactivalo antes.

La app se queda en la bandeja del sistema (al lado del reloj). Al cerrar la ventana no se cierra la app.

### Extension para las webs

Vale para Chrome, Edge, Brave y Opera.

1. Abre `chrome://extensions` (en Edge `edge://extensions`).
2. Activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y elige la carpeta `extension` (en Foco, el boton **Abrir carpeta de la extension** te la abre).
4. Para que tambien funcione en incognito: en los detalles de la extension, activa **Permitir en modo incognito**.

La extension no bloquea nada: solo le dice a Foco que web tienes en la pestana activa. Las webs se anaden desde la ventana de Foco.

## Tests

```
npm test
```

## Como funciona

- `src/games.js`: busca los juegos instalados (manifiestos de Steam y Epic, carpeta de Riot).
- `src/reglas.js`: decide si ahora toca foco, si el programa que tienes delante es un juego y si una web esta en la lista. Sin Electron, por eso tiene tests.
- `src/ventana.js`: pregunta a Windows que programa tienes delante (con [koffi](https://koffi.dev)).
- `src/registro.js`: lo que se guarda de cada dia, y de ahi salen los descansos, la racha y la planta. Sin Electron, tambien tiene tests.
- `src/main.js`: cada 3 segundos mira que programa tienes delante y la ultima web que ha dicho la extension. Si estas usando algo de la lista en foco, abre el aviso. Tambien abre un servidor en `127.0.0.1:47615` (solo accesible desde este PC) para la extension.
- `extension/background.js`: cuando cambias de pestana o de pagina, y cada 30 segundos, manda a la app el dominio de la pestana activa y, en YouTube, el id del video (solo si el navegador es la ventana que estas usando).

La configuracion y el registro se guardan en `%APPDATA%\foco` (`config.json` y `registro.json`). No salen de tu PC.

## Limites

Solo avisa: si no le haces caso, no cierra nada. Tampoco ve las webs de un navegador sin la extension (para eso, anade el `.exe` de ese navegador como si fuera un juego).

## Licencia

MIT
