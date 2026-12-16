# fluento-front

Aplicación web de **Fluento**, una app gamificada para aprender inglés desde el español.

Fluento combina vocabulario, repaso espaciado y mecánicas de juego (puntos, niveles y rachas) para practicar un poco cada día. Las explicaciones van en español; los ejemplos y ejercicios, en inglés. Es un proyecto personal de práctica de desarrollo pensado para crecer hasta ser un producto con varios usuarios.

Este repositorio contiene la aplicación React. La API, el contenido y **todos los specs y planes** del proyecto están en [fluento-back](https://github.com/alejandrorndev/fluento-back).

## Contenido

- [Funcionalidades](#funcionalidades)
- [Sonidos](#sonidos)
- [Hoja de ruta](#hoja-de-ruta)
- [Stack](#stack)
- [Requisitos](#requisitos)
- [Puesta en marcha](#puesta-en-marcha)
- [Tipos de la API (`gen:api`)](#tipos-de-la-api-genapi)
- [Despliegue (Vercel)](#despliegue-vercel)
- [Scripts](#scripts)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Marca](#marca)
- [Pruebas y calidad](#pruebas-y-calidad)
- [Integración continua](#integración-continua)
- [Versiones](#versiones)
- [Flujo de trabajo](#flujo-de-trabajo)

## Funcionalidades

- **Bienvenida e invitados:** sin sesión, la app muestra la Bienvenida en cualquier URL: "¿Cómo te llamas?" y "Empezar" entran como invitado, y después aparece "Tu código de recuperación" (`palabra-palabra-palabra-NNNN`, con "Copiar"), que solo se muestra esa vez. "Tengo un código" vuelve a un invitado desde otro navegador y "Ya tengo cuenta" lleva al login. En local, si el back tiene usuario fijo, aparece "Continuar como {nombre}".
- **Cuenta:** `/account/create` convierte al invitado en una cuenta con correo y contraseña (con indicador de fuerza) sin perder el progreso, y da el logro 🔐. `/login` entra con correo y contraseña; si en el navegador había un invitado, avisa antes de que dejará de estar en este navegador. Un aviso en el panel invita a los invitados a crear su cuenta ("Ahora no" lo oculta 7 días).
- **Restablecer la contraseña:** "¿Olvidaste tu contraseña?" en el login lleva a `/recuperar-contrasena`, que manda por correo un enlace válido 30 minutos (sin revelar si el correo tiene cuenta, y recordando mirar el spam). El enlace abre `/restablecer-contrasena?token=…`, que quita el token de la URL al entrar, pide la contraseña nueva con el indicador de fuerza y, al terminar, manda al login (el back cierra todas las sesiones). Si el enlace ya no sirve, ofrece pedir otro.
- **Ajustes → Cuenta:** cambiar el nombre; para invitados, "Crear cuenta" y generar un código nuevo; para registrados, cambiar el correo y la contraseña (con la contraseña actual). También cerrar sesión, cerrar sesión en todos los dispositivos y borrar la cuenta (con la contraseña o escribiendo `BORRAR`).
- **Cerrar sesión:** en la hoja "Más", en el pie del menú lateral (desde 1024 px) y en Ajustes; en la barra de íconos (640 a 1023 px), solo en Ajustes. Un invitado ve antes un aviso: sin cuenta necesitará su código para volver. Al salir, o ante cualquier 401 de sesión de la API, se vacía la caché y se vuelve a la Bienvenida.
- **Vocabulario:** 420 palabras de nivel A1 a B2 en 12 temas (vida cotidiana y trabajo). Cada palabra nueva se presenta con una tarjeta: término, significado, frase de ejemplo y traducción.
- **Repaso espaciado:** 5 cajas de Leitner; las palabras vuelven cuando toca repasarlas.
- **Sesión diaria:** hasta 15 ejercicios con repasos y palabras nuevas, con tema opcional, barra de progreso y resumen al terminar. Recargar a mitad de sesión la retoma.
- **Sesiones extra:** cumplida la meta del día, "aprender más" abre una sesión con más palabras nuevas.
- **Dos tipos de ejercicio:** opción múltiple (elegir el significado entre 4 opciones) y escritura (completar la frase con la palabra que falta), con retroalimentación inmediata.
- **Juego:** puntos, bono por aciertos seguidos y bono diario, nivel de juego con barra de progreso, racha diaria y récord de racha, siempre a la vista (en la barra superior o, desde 1024 px, en el menú lateral).
- **Progreso continuo** (corte 5.1): en todos los ejercicios cada respuesta suma sus puntos al momento y los resúmenes muestran aparte el bono de cierre; abandonar no quita nada. La primera respuesta del día, en cualquier ejercicio y aunque sea incorrecta, mueve la racha: aparece el aviso "🔥 ¡Racha de N días!" con "+30 bono diario". Los logros llegan en cuanto se ganan. Lo hace un único hook, `useProgressUpdate()` (`src/shared/progress/`), que además refresca la barra de juego y el panel. Lo que quedó a medias muestra "Continuar" (con "Empezar de nuevo" o "Empezar otra" al lado) en Gramática, Diálogos, Historias, Escuchar y Pronunciar.
- **Supervivencia** (`/survival`): partidas con 5 vidas sobre las palabras ya empezadas; cada error cuesta una vida y cada acierto suma puntos sin tocar los repasos. Guarda el récord, permite continuar una partida abierta o abandonarla y se desbloquea tras aprender un mínimo de palabras (con barra de progreso hasta conseguirlo).
- **Palabras propias:** en Mi vocabulario se agregan, editan y borran palabras propias (término, significado, tipo de palabra, nivel y ejemplo opcional), marcadas con ✍️ y filtrables con "Origen: Mis palabras".
- **Gramática:** `/grammar` muestra el camino de lecciones agrupado por nivel, cada una disponible, aprobada o bloqueada hasta aprobar la anterior. `/grammar/:slug` tiene la explicación, la práctica (completar el hueco con opción múltiple, con las teclas 1–4, y ordenar palabras, todo con botones y manejable con teclado) y el resultado: aciertos, puntos, mejor puntaje, lección desbloqueada y el detalle de cada respuesta. Cada ejercicio se corrige con "Comprobar" y queda guardado, con su retroalimentación al instante (no hay "Anterior"); un intento a medias se retoma con "Continuar". Se aprueba con 70 %.
- **Diálogos:** `/dialogues` lista las 12 conversaciones guionadas con sus estrellas. `/dialogues/:slug` las muestra como un chat: en cada turno se elige entre 3 respuestas (la mejor da 5 puntos, la aceptable 2 y la no adecuada 0), con feedback tras elegir; los puntos se ganan en cada turno y al terminar un resumen muestra los puntos (+10 la primera vez) y las estrellas. Una partida a medias se retoma con "Continuar".
- **Historias:** `/stories` lista las 6 historias con los finales descubiertos (24 en total). `/stories/:slug` es la lectura: tocar una palabra del glosario muestra su traducción y permite "Agregar a mis palabras"; una pregunta de comprensión desbloquea cada decisión (5 puntos por acierto, ganados al responder), y al llegar a un final se ven los puntos y el +10 por final nuevo. Recargar a mitad de la lectura la retoma, y la lista ofrece "Continuar".
- **Escuchar:** `/listening` arma sesiones de 10 ítems con las palabras ya estudiadas: 6 de elegir lo que se oyó entre 4 opciones (teclas 1–4) y 4 dictados (Enter envía; "No lo entendí" lo deja en blanco). El audio suena al aparecer el ítem y se repite con 🔊 o lento con 🐢. El dictado tolera pequeños errores de ortografía ("Casi: revisa la ortografía."). Cada acierto suma al momento (5 por opción y 8 por dictado) y al terminar un resumen muestra aciertos, puntos y el +10 por sesión perfecta. Una sesión a medias se retoma con "Continuar". Sin voz en inglés en el navegador, la página lo explica y no crea sesiones.
- **Pronunciar:** `/pronunciation` arma sesiones de 8 ítems (5 palabras y 3 frases). Se escucha el modelo (🔊 o 🐢), se dice con el 🎤 y el resultado muestra cada palabra marcada como acertada o no (con color e ícono), la calidad ("¡Excelente!", "Bien" o "Intenta de nuevo") y "Lo que entendí: …". Hasta 3 intentos por ítem (cuenta el mejor) y "No puedo hablar ahora" lo salta. Cada intento suma al momento 5 por excelente y 2 por bien (si mejora, solo la diferencia), con un tope de 100 por día que el resumen avisa. Una sesión a medias se retoma con "Continuar".
- **Ajustes de voz:** `/settings` (Ajustes) tiene, después de Cuenta, el panel Voz: acento (en-US o en-GB), voz concreta o "Automática", velocidad y "Probar". Se guardan en este navegador (`localStorage`, clave `fluento.speech`).
- **Acerca de:** al final de Ajustes se ven la versión de la app (`v0.6.0` y, en Vercel, `· a1b2c3d` con el commit) y la del servidor (de `GET /api/v1/health`); mientras consulta dice "Consultando…" y, si el servidor no responde, "No disponible".
- **🔊 en toda la app:** botón para oír el texto en inglés en Estudiar, Mis palabras, Gramática, Diálogos, Historias y Supervivencia. Nunca aparece donde regalaría la respuesta (por ejemplo, el término de un ejercicio de escritura solo suena después de responder). Se oculta si el navegador no tiene voces en inglés.
- **🎤 en los diálogos:** "Di tu respuesta" reconoce lo que dices, lo compara en el cliente con las 3 opciones y resalta la más parecida (desde 0.6) para confirmarla con un clic; si ninguna se parece, muestra "No reconocí ninguna opción". No da puntos extra ni cambia la API.
- **Logros:** `/achievements` muestra el catálogo en cuadrícula; los desbloqueados con su fecha y los bloqueados con barra de avance cuando se miden por cantidad. Al ganar uno aparece el aviso "¡Logro desbloqueado!" y sus tarjetas se ven en el resumen de la sesión, el final de la partida de Supervivencia, el resultado de Gramática, el resumen del diálogo, el final de la historia y los resúmenes de Escuchar y Pronunciar.
- **Panel:** lo que toca hoy, tarjeta de Gramática (próxima lección y cuántas van aprobadas), Diálogos (siguiente y completados), Historias (siguiente y finales descubiertos), Escuchar (sesiones y mejor resultado n/10), Pronunciar (sesiones e ítems excelentes), racha, puntos y nivel, Supervivencia, logros (n/total, barra y últimos desbloqueados) y progreso del vocabulario por caja.
- **Elegir nivel:** el usuario elige su nivel de inglés (A1–B2) al empezar y puede cambiarlo después.
- **Mi vocabulario:** listado paginado de palabras con su progreso y filtros por tema, origen, nivel y estado.
- **Navegación adaptable:** menú lateral completo desde 1024 px, barra lateral de íconos de 640 a 1023 px y, por debajo de 640 px, pestañas fijas abajo más una hoja "Más" (resto de secciones, tema y estado del sistema). Las secciones salen de una única lista, `src/app/shell/nav-items.ts`.
- **Modo claro y oscuro** (sigue al sistema, con interruptor manual) y diseño adaptable desde 360 px.

**Navegadores y privacidad:** la voz usa la Web Speech API del navegador, sin servicios externos propios. La lectura en voz alta (🔊 y Escuchar) funciona en Chrome, Edge, Safari y Firefox. El reconocimiento (Pronunciar y el 🎤 de los diálogos) solo funciona en Chrome y Edge, que envían el audio a los servidores de Google o de Microsoft para reconocerlo; Fluento no lo recibe ni lo guarda, y lo avisa una vez antes del primer uso. En otros navegadores, Pronunciar muestra "Tu navegador no reconoce voz. Usa Chrome o Edge." y el 🎤 de los diálogos no aparece. El micrófono exige HTTPS o `localhost`: abriendo la app por la IP de la red local, el reconocimiento falla.

## Sonidos

Los sonidos del juego se sintetizan en el navegador con la **Web Audio API**: no hay archivos de audio, cada sonido es una receta de notas e instrumento (`src/shared/sound/`).

- **Paquetes:** **Zen** (por defecto) y **Clásico**. Se eligen en **Ajustes → Sonidos**, junto con el interruptor, el volumen y "Probar sonidos". Se guardan en este navegador (`localStorage`, clave `fluento.sound`); si había guardado un paquete que ya no existe, vuelve Zen.
- **Qué suena y cuándo:**

  | Sonido       | Cuándo                                                                                            |
  | ------------ | ------------------------------------------------------------------------------------------------- |
  | Acierto      | Respuesta correcta en cualquier ejercicio; sube de tono con los aciertos seguidos (combo, tope 8) |
  | Fallo        | Respuesta incorrecta (en Supervivencia suena "vida perdida")                                      |
  | Final        | Al terminar una sesión, lección, diálogo, historia o partida                                      |
  | Perfecto     | En lugar del final, si no hubo fallos (en Supervivencia, si se supera sin perder vidas)           |
  | Logro        | Al ganar un logro, después del acierto o el final en curso                                        |
  | Nivel        | Al subir de nivel de juego (en vez del logro si llegan juntos)                                    |
  | Vida perdida | Error en Supervivencia                                                                            |
  | Game over    | Partida de Supervivencia perdida                                                                  |

- **Silencio con la voz:** no suena nada mientras el micrófono escucha (Pronunciar, 🎤 de los diálogos) ni mientras habla la voz sintética (🔊, Escuchar).
- **Laboratorio (`/dev/sonidos`, solo en desarrollo):** con `pnpm dev` se pueden escuchar los paquetes, ajustar cada sonido con controles, guardarlo como ajuste local (solo en este navegador, clave `fluento.sound.lab`) y copiarlo como JSON para hacerlo oficial en el paquete (`src/shared/sound/packs/`). La ruta y su código no llegan al build de producción (`src/features/sound-lab/`).

## Hoja de ruta

| Fase | Qué se construye                                                                                                                        | Estado                                                                                                                                                                                                                                         |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | Cimientos: repositorios, base de datos, migraciones, pruebas, usuario fijo                                                              | ✅ Hecha                                                                                                                                                                                                                                       |
| 1    | Núcleo de aprendizaje: vocabulario, repaso espaciado, puntos, nivel, racha, panel                                                       | ✅ Hecha                                                                                                                                                                                                                                       |
| 2    | Más asignaturas sin IA: Supervivencia, palabras propias, Gramática, logros                                                              | ✅ Hecha                                                                                                                                                                                                                                       |
| 3    | Diálogos e historias guionados: conversaciones con personajes e historias con decisiones, sin IA                                        | ✅ Hecha ([spec](https://github.com/alejandrorndev/fluento-back/blob/develop/docs/specs/2026-12-15-fase-3-design.md))                                                                                                                          |
| 4    | Voz: listening y pronunciación                                                                                                          | ✅ Hecha ([spec](https://github.com/alejandrorndev/fluento-back/blob/develop/docs/specs/2026-12-15-fase-4-design.md))                                                                                                                          |
| 5    | Usuarios: registro opcional, invitado con nombre y código de recuperación, cuenta con correo y contraseña. Corte 5.1: progreso continuo | ✅ Hecha ([spec](https://github.com/alejandrorndev/fluento-back/blob/develop/docs/specs/2026-12-15-fase-5-design.md), [5.1](https://github.com/alejandrorndev/fluento-back/blob/develop/docs/specs/2026-12-15-corte-5-1-progreso-continuo.md)) |
| 6    | Despliegue gratis y sin tarjeta: Vercel o Netlify, Render Free y Neon Free; restablecer la contraseña por correo, CI                    | Pendiente                                                                                                                                                                                                                                      |
| 7    | Capa de IA: corrección de redacción, ejercicios según errores, prueba de ubicación, modo libre en diálogos, generación de historias     | Pendiente                                                                                                                                                                                                                                      |

Detalle en la [visión general](https://github.com/alejandrorndev/fluento-back/blob/develop/docs/specs/2026-12-10-vision-general.md) del back; la IA quedó para la última fase, y el antiguo "Producto" se dividió en Usuarios (fase 5) y Despliegue (fase 6) (cambios del 2026-12-15). Lo que sigue es la fase 6, Despliegue, que trae también restablecer la contraseña por correo; después, la 7, IA.

**Plan de la fase 6** (hosting gratis y sin tarjeta; detalle en la visión general):

- Front en **Vercel** o **Netlify**, con un proxy de `/api/*` hacia el back: así la cookie de sesión (`SameSite=Lax`) sigue siendo del mismo sitio. Detrás del proxy, el back fija `TRUST_PROXY_HOPS`.
- Back en **Render Free**: se duerme tras 15 minutos sin uso y el arranque en frío tarda alrededor de 1 minuto, durante el cual el front muestra "Despertando el servidor…". Un pinger gratis (cron-job.org o UptimeRobot) es opcional.
- Base en **Neon Free** (PostgreSQL sin vencimiento, 1 GB, con SSL); no el Postgres gratis de Render, que vence a los 30 días.
- Correo de restablecer la contraseña con el plan gratis de **Resend** o **Brevo**.

## Stack

| Capa              | Tecnología                                                   |
| ----------------- | ------------------------------------------------------------ |
| Lenguaje          | TypeScript sobre Node 24                                     |
| UI                | React 19                                                     |
| Build y servidor  | Vite                                                         |
| Estilos           | Tailwind CSS 4                                               |
| Rutas             | React Router                                                 |
| Estado servidor   | TanStack Query (sin store global)                            |
| Cliente de la API | `openapi-fetch` con tipos generados por `openapi-typescript` |
| Pruebas           | Jest, Testing Library y MSW                                  |
| Calidad           | ESLint y Prettier                                            |
| Paquetes          | pnpm                                                         |

| Repositorio                                                      | Contenido                                   |
| ---------------------------------------------------------------- | ------------------------------------------- |
| [fluento-back](https://github.com/alejandrorndev/fluento-back)   | API, migraciones, contenido, specs y planes |
| [fluento-front](https://github.com/alejandrorndev/fluento-front) | Aplicación web (este repositorio)           |

## Requisitos

- Node 24 (ver `.nvmrc`).
- pnpm 11 (la versión exacta está en `packageManager` de `package.json`; con Corepack basta `corepack enable`).
- El backend [fluento-back](https://github.com/alejandrorndev/fluento-back) en marcha para usar la app y para regenerar los tipos de la API. No hace falta para compilar ni para las pruebas.

## Puesta en marcha

1. Instalar dependencias:

   ```bash
   pnpm install
   ```

2. Copiar `.env.example` a `.env`:

   ```bash
   cp .env.example .env
   ```

   | Variable       | Ejemplo                 | Descripción                                                                           |
   | -------------- | ----------------------- | ------------------------------------------------------------------------------------- |
   | `VITE_API_URL` | `http://localhost:3000` | URL base del backend, sin `/api/v1` y sin barra final. Vacía = mismo origen (Vercel). |

   La variable solo se lee en `src/shared/config/env.ts`; las pruebas sustituyen ese módulo.

   La sesión viaja en una cookie `httpOnly` del back (`fluento_session`, `SameSite=Lax`), así que el front no guarda ningún token. El back solo acepta las peticiones con credenciales del origen de su `CORS_ORIGIN` (`http://localhost:5173` en local).

3. Levantar el backend (ver su [README](https://github.com/alejandrorndev/fluento-back#puesta-en-marcha)).

4. Si la API cambió, regenerar sus tipos (con el backend encendido):

   ```bash
   pnpm gen:api
   ```

5. Arrancar el servidor de desarrollo:

   ```bash
   pnpm dev
   ```

   La app queda en http://localhost:5173. En http://localhost:5173/status se comprueba la conexión: con el backend y su base de datos arriba muestra "Todo listo".

## Tipos de la API (`gen:api`)

`src/shared/api/schema.d.ts` se **genera** con `openapi-typescript` a partir de `${VITE_API_URL}/api/docs-json` (si la variable no está en el entorno ni en `.env`, se usa `http://localhost:3000`). No se edita a mano.

El archivo **se versiona** para que el front compile y pase las pruebas sin el backend encendido. Cuando cambie la API:

1. Arranca el backend.
2. Ejecuta `pnpm gen:api`.
3. Haz commit del `schema.d.ts` actualizado junto con el código que lo usa.

Los tipos de cada funcionalidad (`src/features/*/api.ts`) salen de `components['schemas']` de ese archivo; no hay tipos provisionales escritos a mano. Si una funcionalidad necesita un endpoint nuevo, primero se agrega en el back y después se regeneran los tipos.

Si la API no cambió, `pnpm gen:api` no produce diferencias. El archivo está excluido de Prettier para que quede exactamente como lo genera la herramienta.

El cliente tipado está en `src/shared/api/client.ts` (`openapi-fetch`) y envía la cookie de sesión en todas las llamadas (`credentials: 'include'`). Un 429 trae en `retryAfterSeconds` lo que pide el header `Retry-After`. Todo fallo se convierte en `ApiError` (`statusCode`, `code`, `message`) en `src/shared/api/api-error.ts`; los fallos de red usan el código `NETWORK_ERROR` y se reintentan solos una vez.

## Despliegue (Vercel)

El front se publica en Vercel (plan gratuito) y el back en Render (`https://fluento-back.onrender.com`).

### Por qué hay un proxy

La sesión es una cookie `httpOnly` con `SameSite=Lax`. Si el front (`*.vercel.app`) llamara directamente a `*.onrender.com`, serían sitios distintos y el navegador no enviaría la cookie en las peticiones `fetch`. Por eso, en producción, el front llama a `/api/v1/...` en su **mismo origen**, y Vercel reenvía esas rutas al back (rewrite externo en `vercel.json`). Para el navegador todo es un solo sitio y la cookie funciona.

Esto lo decide `src/shared/config/env.ts`: si `VITE_API_URL` está vacía o sin definir, la base de la API es `''` (rutas relativas). En local, `.env` sigue con `VITE_API_URL=http://localhost:3000`.

### `vercel.json`

- `/api/:path*` → `https://fluento-back.onrender.com/api/:path*` (proxy al back). Es el **único** sitio con la URL de Render.
- Cualquier otra ruta que no sea un archivo, `/api` ni `/assets/` → `/index.html`, para que recargar `/settings`, `/login`, `/study/:id`, etc. no dé 404. Vercel sirve primero los archivos que existen en `dist/`, así que los estáticos nunca caen en `index.html`.
- `/assets/*` (archivos con hash de Vite) con caché de un año (`immutable`).
- Ajustes de build: framework Vite, `pnpm build`, salida `dist`.

### Pasos

1. En Vercel: **Add New → Project** e importar el repo `fluento-front` de GitHub.
2. Dejar los ajustes que propone (vienen de `vercel.json`): framework **Vite**, build `pnpm build`, salida `dist`. Root Directory: la raíz del repo.
3. **No hace falta ninguna variable de entorno.** En particular, no definas `VITE_API_URL` (vacía = mismo origen). Opcional: `ENABLE_EXPERIMENTAL_COREPACK=1` para que Vercel use exactamente el pnpm de `packageManager`.
4. **Deploy.** Al terminar, anotar la URL de producción (p. ej. `https://fluento-front.vercel.app`).
5. En el servicio del back en Render, poner `CORS_ORIGIN` con esa URL exacta (sin barra final). El back rechaza con 403 los `POST`/`PUT`/`PATCH`/`DELETE` cuyo header `Origin` no coincide, y por el proxy ese `Origin` es el del front en Vercel.
6. Probar `https://<tu-front>.vercel.app/status`: debe mostrar "Todo listo". La primera llamada puede tardar mientras el plan gratuito de Render despierta el servidor.

### Si Render le da otro nombre al back

Si la URL del servicio no es `https://fluento-back.onrender.com`, cambia el `destination` del primer rewrite en `vercel.json` (JSON no admite comentarios, por eso se explica aquí):

```json
{ "source": "/api/:path*", "destination": "https://<nombre-en-render>.onrender.com/api/:path*" }
```

Haz commit y Vercel vuelve a desplegar solo. No hay que tocar código ni variables.

## Scripts

| Script              | Qué hace                                                                     |
| ------------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`          | Servidor de desarrollo de Vite (http://localhost:5173).                      |
| `pnpm build`        | Comprueba los tipos (`tsc -b`) y genera la versión de producción en `dist/`. |
| `pnpm preview`      | Sirve localmente el contenido de `dist/`.                                    |
| `pnpm gen:api`      | Regenera `src/shared/api/schema.d.ts` desde el Swagger del backend.          |
| `pnpm check:deploy` | Valida `vercel.json` y que `dist/` no lleve `localhost` (ver CI).            |
| `pnpm lint`         | ESLint.                                                                      |
| `pnpm format`       | Formatea el código con Prettier.                                             |
| `pnpm format:check` | Comprueba el formato sin modificar archivos.                                 |
| `pnpm test`         | Pruebas con Jest.                                                            |
| `pnpm test:watch`   | Pruebas en modo observación.                                                 |

## Estructura del proyecto

```
scripts/           gen-api.mjs: genera los tipos de la API
src/
  app/             proveedores, rutas y cliente de TanStack Query (con el 401 global que cierra la sesión)
    shell/         armazón: barra superior, navegación adaptable, hoja "Más" y lista de secciones
  features/        una carpeta por funcionalidad
    account/       Cuenta: login, crear cuenta, sección Cuenta de Ajustes y sus diálogos
    achievements/  Logros: cuadrícula, tarjeta del panel, avisos y logros recién ganados
    auth/          AuthGate, Bienvenida, código de recuperación, "Tengo un código", cerrar sesión y estado de la sesión (session.ts)
    dashboard/     panel: el día, progreso del vocabulario, tarjetas de juego y aviso para invitados
    dialogues/     Diálogos: lista, chat con opciones, feedback y resumen con estrellas
    gamification/  puntos, nivel y racha de la barra superior y del menú lateral
    grammar/       Gramática: camino de lecciones, explicación, práctica y resultados
    health/        página /status con el estado de la API y la base
    listening/     Escuchar: elegir lo que se oyó, dictado, feedback y resumen
    not-found/     página 404
    profile/       elección y cambio del nivel de inglés
    pronunciation/ Pronunciar: modelo, intento con el micrófono, palabras marcadas y resumen con tope
    settings/      página Ajustes con las secciones Cuenta, Voz, Sonidos y Acerca de
    sound-lab/     laboratorio de sonidos /dev/sonidos (solo en desarrollo)
    stories/       Historias: lista, lectura con glosario, pregunta, decisiones y finales
    study/         sesión de estudio: ejercicios, retroalimentación y resumen
    survival/      Supervivencia: inicio, partida con vidas y final
    theme/         modo claro y oscuro
    vocabulary/    Mi vocabulario: listado, filtros, paginación y palabras propias
  shared/
    api/           cliente, tipos generados y ApiError
    config/        acceso a variables de entorno
    lib/           utilidades sin interfaz (fechas)
    progress/      useProgressUpdate: aviso de racha, logros y refresco del juego tras cada respuesta (corte 5.1)
    sound/         sonidos del juego con Web Audio: motor, paquetes (Zen y Clásico), preferencias (fluento.sound) y ajustes del laboratorio
    speech/        voz: síntesis, preferencias (fluento.speech), SpeakButton, reconocimiento, MicButton y puntaje (score.ts, copia del back)
    ui/            componentes reutilizables (botones, tarjetas, diálogos…)
      toast/       avisos emergentes globales (ToastProvider y useToast)
  styles/          tema de Tailwind
  test/            configuración de Jest, servidor de MSW, helper de render y mocks de voz (speech-mocks.ts)
    fixtures/      datos de prueba por funcionalidad
```

| Ruta                        | Pantalla                                                 |
| --------------------------- | -------------------------------------------------------- |
| `/`                         | Panel                                                    |
| `/study`                    | Empezar una sesión                                       |
| `/study/:sessionId`         | Sesión de estudio y resumen                              |
| `/vocabulary`               | Mi vocabulario y palabras propias                        |
| `/survival`                 | Supervivencia: reglas, récord y empezar                  |
| `/survival/:runId`          | Partida de Supervivencia y final                         |
| `/grammar`                  | Camino de lecciones de Gramática                         |
| `/grammar/:slug`            | Lección: explicación, práctica, resultado                |
| `/dialogues`                | Diálogos con sus estrellas                               |
| `/dialogues/:slug`          | Diálogo: chat con opciones y resumen                     |
| `/stories`                  | Historias con sus finales descubiertos                   |
| `/stories/:slug`            | Historia: lectura, decisiones y final                    |
| `/listening`                | Escuchar: en qué consiste y empezar                      |
| `/listening/:sessionId`     | Sesión de Escuchar y resumen                             |
| `/pronunciation`            | Pronunciar: en qué consiste y empezar                    |
| `/pronunciation/:sessionId` | Sesión de Pronunciar y resumen                           |
| `/achievements`             | Logros                                                   |
| `/settings`                 | Ajustes: cuenta, voz, sonidos y "Acerca de" (versionado) |
| `/account/create`           | Crear cuenta (invitados)                                 |
| `/login`                    | Iniciar sesión con correo y contraseña                   |
| `/recuperar-contrasena`     | Pedir el enlace para restablecer la contraseña           |
| `/restablecer-contrasena`   | Contraseña nueva con el enlace del correo (`?token=…`)   |
| `/status`                   | Estado de la API                                         |
| `/dev/sonidos`              | Laboratorio de sonidos (solo en desarrollo)              |

Sin sesión, cualquier ruta salvo `/login`, `/recuperar-contrasena` y `/restablecer-contrasena` muestra la Bienvenida (`AuthGate`).

## Marca

El ícono (cerebro en forma de bocadillo y una F sobre azul noche) está en `public/`:

| Archivo                        | Uso                                                |
| ------------------------------ | -------------------------------------------------- |
| `favicon.svg`                  | Favicon y logo de la barra superior                |
| `apple-touch-icon.png`         | Ícono de iOS (180 px, a sangre)                    |
| `icon-192.png`, `icon-512.png` | Ícono de la app instalada (`manifest.webmanifest`) |
| `icon-maskable-512.png`        | Ícono adaptable de Android (`purpose: maskable`)   |

`manifest.webmanifest` hace la app instalable (`display: standalone`, nombre "Fluento", fondo y `theme_color` azul noche `#15112f`). `index.html` enlaza el manifest y fija `theme-color` según el modo del sistema.

La paleta sale del ícono y vive en `src/styles/theme.css` (modo claro y oscuro): violeta como color principal (`primary`), magenta (`accent`), dorado para récords y estrellas (`gold`, `gold-fill`) y dos degradados de marca: el cálido del cerebro (`bg-brand-warm`, naranja → magenta; `bg-brand-warm-strong` cuando lleva texto blanco) y el frío de la F (`bg-brand-cool`, lavanda → violeta). `text-brand-gradient` pinta el nombre "Fluento". Los degradados se usan solo como acento (barras, celebraciones), no de fondo general.

## Pruebas y calidad

- **Jest** (con `@swc/jest` y entorno jsdom) y **Testing Library** para probar componentes y pantallas como las usa el usuario.
- **MSW** simula la API en las pruebas, así que no necesitan el backend encendido.
- **ESLint** para el lint y **Prettier** para el formato.

Antes de cada commit:

```bash
pnpm lint && pnpm format:check && pnpm build && pnpm test
```

## Integración continua

GitHub Actions (`.github/workflows/ci.yml`) ejecuta el job `ci` en cada pull request hacia `main` o `develop` y en cada push a esas ramas. Si hay una ejecución anterior del mismo ref en curso, se cancela. Comprueba:

1. Instalación limpia con `pnpm install --frozen-lockfile` (Node de `.nvmrc`, pnpm de `packageManager`).
2. `pnpm lint`, `pnpm format:check` y `pnpm test`.
3. El build igual que Vercel: `VITE_API_URL= pnpm build`.
4. `pnpm check:deploy` (`scripts/check-deploy.mjs`): que `vercel.json` sea JSON válido, que el rewrite `/api/:path*` apunte a `https://fluento-back.onrender.com/api/:path*`, que exista el fallback SPA a `/index.html`, que `buildCommand` vacíe `VITE_API_URL` y que ningún archivo de `dist/` contenga `localhost` ni `127.0.0.1` (solo se permite el literal `"http://localhost"` sin puerto que react-router usa como URL base interna).

Para correr la comprobación de despliegue en local (el `VITE_API_URL=` vacío hace que se ignore la del `.env`):

```bash
VITE_API_URL= pnpm build && pnpm check:deploy
```

Después, un `pnpm build` normal vuelve a dejar en `dist/` la versión con la URL del `.env`.

### Antes de cada push (hook local)

`pnpm install` activa el hook versionado `.githooks/pre-push` (`git config core.hooksPath .githooks`). Antes de cada `git push` corre lint y las pruebas unitarias (en el front también el formato; en el back también el build) y cancela el push si algo falla. Para una emergencia: `git push --no-verify`; el CI lo revisa igual en GitHub.

## Versiones

El front sigue [SemVer](https://semver.org/lang/es/) (`MAYOR.MENOR.PARCHE`) y versiona por su cuenta, separado del back. La versión vive en `package.json` (empezó en **0.6.0**) y la sube [release-please](https://github.com/googleapis/release-please) a partir de los commits convencionales que llegan a `main`. No se edita a mano, ni tampoco `CHANGELOG.md` (lo crea y mantiene release-please).

Qué sube cada tipo de commit (mientras la versión sea 0.x):

| Commit                                                             | Efecto                                                       | Ejemplo       |
| ------------------------------------------------------------------ | ------------------------------------------------------------ | ------------- |
| `feat:`                                                            | Sube la menor                                                | 0.6.0 → 0.7.0 |
| `fix:`, `perf:`, `revert:`                                         | Sube el parche                                               | 0.6.0 → 0.6.1 |
| `feat!:` o `BREAKING CHANGE:`                                      | Sube la menor mientras sea 0.x (no salta a 1.0.0 sin querer) | 0.6.0 → 0.7.0 |
| `docs:`, `test:`, `ci:`, `chore:`, `refactor:`, `style:`, `build:` | No generan release ni salen en el CHANGELOG                  | —             |

En el CHANGELOG, en español: `feat` → "Funcionalidades", `fix` → "Correcciones", `perf` → "Rendimiento" y `revert` → "Reversiones".

Flujo (`.github/workflows/release-please.yml`, configurado en `release-please-config.json` y `.release-please-manifest.json`):

1. Se mergea `develop` → `main` con un PR.
2. release-please abre (o actualiza) en `main` el PR **"chore(main): release X.Y.Z"**, con la nueva versión en `package.json` y las notas del CHANGELOG.
3. Al mergear ese PR, crea el tag `vX.Y.Z`, la GitHub Release y actualiza `CHANGELOG.md`.
4. El job `sync-develop` mezcla `main` en `develop` (`chore: sincroniza main en develop tras la release vX.Y.Z`) para que `develop` tenga la versión nueva. Si hay conflicto, el job falla y el merge se hace a mano.

Con _squash merge_ solo cuenta **el título del PR**: es el mensaje del commit que llega a `main`, así que debe seguir el formato convencional (`feat: …`, `fix: …`). Con un merge normal cuentan todos los commits.

El workflow usa el secret `RELEASE_PLEASE_TOKEN` (un PAT _fine-grained_ con permisos de lectura y escritura en Contents y Pull requests): los PR creados con el `GITHUB_TOKEN` no disparan el CI, y el ruleset de `main` exige el check `ci`. Si el secret falta, el workflow falla con un error claro en vez de usar el `GITHUB_TOKEN`. Solo cuentan los commits posteriores a `ca7cb3a` (`bootstrap-sha`).

Dónde se ve la versión:

- **App:** en Ajustes → "Acerca de" (`v0.6.0 · a1b2c3d`). Vite la inyecta en el build con `define` (`vite.config.ts`): `__APP_VERSION__` sale de `package.json` y `__APP_COMMIT__` son los 7 primeros caracteres de `VERCEL_GIT_COMMIT_SHA` (en local y en el CI, sin commit). En Jest están definidas como `globals` en `jest.config.js`.
- **Servidor:** en la misma sección, leída de `GET /api/v1/health` (`version` y `commit`).
- **Releases:** en la pestaña Releases de GitHub y en `CHANGELOG.md`.

## Flujo de trabajo

- El desarrollo se hace en la rama `develop`; los cambios llegan a `main` mediante pull requests.
- Un commit por tarea, con prefijo convencional: `feat:`, `test:`, `docs:`, `chore:`.
- Cada funcionalidad se construye de punta a punta (migración → back → front).
- Los specs y los planes de implementación, también los del front, viven en el back: [`docs/specs/`](https://github.com/alejandrorndev/fluento-back/tree/develop/docs/specs) y [`docs/plans/`](https://github.com/alejandrorndev/fluento-back/tree/develop/docs/plans).
