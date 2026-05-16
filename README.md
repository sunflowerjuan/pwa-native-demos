# PWA Native Demos

Proyecto de una Progressive Web App (PWA) instalable, orientada principalmente a movil, con demos inspirados en `https://whatpwacando.today/`. La aplicacion concentra capacidades nativas del navegador en una sola interfaz limpia, con tonos claros y apagados, y con deteccion de soporte por API.

## Tecnologias base

- `Express 5` para servir la aplicacion y exponer endpoints de WebAuthn.
- `manifest.webmanifest` para instalacion como app.
- `Service Worker` para cache del app shell y navegacion offline basica.
- `HTML + CSS + JavaScript` sin framework para mantener control directo sobre las APIs nativas.
- `@simplewebauthn/server` para el demo real de autenticacion con passkeys.

## Ejecucion local

1. Instalar dependencias:

```bash
npm install
```

2. Iniciar la app:

```bash
npm start
```

3. Abrir `http://localhost:3000`.

Importante:

- `localhost` cuenta como contexto seguro, por eso WebAuthn y otras APIs sensibles pueden funcionar en local.
- Algunas APIs siguen siendo experimentales y dependen del navegador, del sistema operativo y de permisos del usuario.

## Arquitectura rapida

- `server.js`: servidor Express, endpoints `/api/health` y `/api/webauthn/*`.
- `public/index.html`: estructura principal de la PWA.
- `public/css/styles.css`: tema visual, layout responsive y estilos de demos.
- `public/js/app.js`: renderizado de tarjetas, instalacion PWA y logica de todos los demos.
- `public/sw.js`: cache del shell de la aplicacion.
- `public/manifest.webmanifest`: metadatos de instalacion.
- `public/assets/`: iconos para instalacion.

## Demo 1: FileSystem

Que hace:

- Permite crear una nota nueva.
- Permite abrir archivos de texto locales.
- Permite guardar sobre el archivo si el navegador soporta `File System Access API`.
- Permite descargar una copia `.txt` si no existe soporte completo.

APIs y herramientas:

- `window.showOpenFilePicker`
- `window.showSaveFilePicker`
- `FileSystemFileHandle.createWritable`
- Descarga manual con `Blob` y `URL.createObjectURL`

Partes clave del codigo:

- `public/js/app.js`
- Funcion `renderFileSystemDemo()`
- Helpers `downloadText()` y `downloadBlob()`

Comportamiento:

- Si hay soporte nativo, el demo trabaja con handles persistentes del sistema de archivos.
- Si no hay soporte, cae elegantemente a `input type="file"` mas descarga local.
