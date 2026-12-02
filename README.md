# cms-view · Consola editorial

Consola React + TypeScript para `cms-core-api`. Usa el material **Studio** de Hallmark y no conserva una segunda fuente de verdad en `localStorage`: documentos, plantillas, estados y métricas se consultan al ecosistema.

## Funciones

- Índice de documentos con filtro por estado conservado en la URL.
- Creación y edición de título, slug, tipo, plantilla y metadatos definidos por su contrato.
- Constructor ordenado de `canvas_blocks`: texto, encabezados, código, imagen, cita, lista, aviso y separador.
- Edición de la portada `LANDING_CV`, regiones del sitio y elementos estructurados de listas mediante JSON.
- Duplicado de cualquier documento como una publicación independiente, incluidos borradores y archivados, sin mutar el original.
- Vista dividida con una prueba de publicación en tiempo real y sincronización WebSocket con reconexión.
- Flujo `BORRADOR → EN_REVISION → PUBLICADO → ARCHIVADO`, dictámenes reales y bloqueos de solo lectura.
- Consulta de métricas publicadas mediante el pasamanos de `posts-api`, con rango de fechas.
- Estados de carga, vacío, error y contenido; navegación móvil por pestañas.

## Ejecutar en desarrollo

Primero inicia el API y carga el seed desde `posts-api`. Después:

```powershell
npm ci
npm run dev
```

Abre <http://localhost:5173>. Vite proxifica `/api` a `http://localhost:8080`, incluido el upgrade WebSocket. Para otra ubicación copia `.env.example` a `.env.local` y configura `VITE_API_URL` y `VITE_WS_URL`.

## Build de producción

```powershell
npm run build
npm run preview
```

El resultado se escribe en `dist/`. El build ejecuta primero `tsc --noEmit` y después `vite build`.

## Verificación Hallmark

Con el API con seed y Vite activos:

```powershell
$env:HALLMARK_PUPPETEER="$PWD\node_modules\puppeteer-core"
$env:CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"
node "C:\Users\Gigan\.agents\skills\hallmark\scripts\sloplint.mjs" src --url http://127.0.0.1:5173 --scope app --genre editorial --render
```

La exención `39b` está registrada en `app.css`: las filas del índice son destinos de navegación completos, no controles compactos de formulario. Las pestañas móviles mantienen disponible todo el contenido y las imágenes editoriales se cargan bajo demanda.

## URL de trabajo

- `?view=editor&document=<uuid>&status=BORRADOR&pane=editor`
- `?view=metrics&document=<uuid>`

`pane` acepta `documents`, `editor` y `preview` en pantallas pequeñas. Los enlaces y el botón Atrás del navegador conservan el estado de navegación.
