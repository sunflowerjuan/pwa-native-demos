# PWA Native Demos

Proyecto de una Progressive Web App (PWA) instalable, orientada principalmente a movil, con demos inspirados en `https://whatpwacando.today/`. La aplicacion concentra capacidades nativas del navegador en una sola interfaz limpia, con tonos claros y apagados, y con deteccion de soporte por API.

## Tecnologias base

- `Express 5` para servir la aplicacion y exponer endpoints de WebAuthn.
- `manifest.webmanifest` para instalacion como app.
- `Service Worker` para cache del app shell y navegacion offline basica.
- `HTML + CSS + JavaScript` sin framework para mantener control directo sobre las APIs nativas.
- `@simplewebauthn/server` para el demo real de autenticacion con passkeys.

## Conceptos PWA cubiertos

- Instalacion desde `manifest.webmanifest`
- Iconos `192x192` y `512x512`
- `display: standalone`
- `theme_color` y `background_color`
- `Service Worker` con cache del shell
- Navegacion funcional sin red para recursos ya cacheados
- Interfaz responsive con foco en pantallas moviles
- Señales de estado para red, contexto seguro y activacion del service worker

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

## Compatibilidad y permisos

- `Authentication`, `FileSystem`, `Screen capture`, `Face detection` y `Barcode detection` dependen de contexto seguro y permiso explicito del usuario.
- `Orientation` y `Motion` en iOS pueden requerir un gesto previo y `requestPermission()`.
- `FaceDetector`, `BarcodeDetector` y `View Transitions` no estan disponibles en todos los navegadores.
- Cada tarjeta detecta soporte y adapta el mensaje o el comportamiento cuando falta una API.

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

## Demo 2: Authentication

Que hace:

- Registra una passkey para un usuario.
- Autentica al usuario con biometria, passkey sincronizada o llave fisica.
- Permite limpiar credenciales almacenadas en el backend local.

APIs y herramientas:

- `Web Authentication API (WebAuthn)`
- `navigator.credentials.create()`
- `navigator.credentials.get()`
- `@simplewebauthn/server`

Partes clave del codigo:

- `server.js`
- Endpoints:
  - `/api/webauthn/register/options`
  - `/api/webauthn/register/verify`
  - `/api/webauthn/authenticate/options`
  - `/api/webauthn/authenticate/verify`
- `public/js/app.js`
- Funcion `renderAuthenticationDemo()`
- Helpers `decodeCreationOptions()`, `decodeRequestOptions()`, `encodeRegistrationCredential()` y `encodeAuthenticationCredential()`

Comportamiento:

- El frontend solicita al backend las opciones de registro o autenticacion.
- Luego usa `navigator.credentials` para invocar el mecanismo nativo del dispositivo.
- Finalmente envia la respuesta al servidor para verificacion criptografica.

## Demo 3: Face detection

Que hace:

- Abre la camara frontal.
- Detecta el rostro principal en tiempo real.
- Dibuja una caja sobre la cara y, cuando el navegador lo entrega, tambien landmarks como ojos, nariz o boca.

APIs y herramientas:

- `navigator.mediaDevices.getUserMedia()`
- `FaceDetector`
- `CanvasRenderingContext2D`

Partes clave del codigo:

- `public/js/app.js`
- Funcion `renderFaceDetectionDemo()`
- Bucle `runFaceLoop()`

Comportamiento:

- El video se reproduce en vivo.
- Un `canvas` absoluto se dibuja sobre el video.
- Cada ciclo consulta el detector y pinta resultados sobre la capa superior.

## Demo 4: Barcode detection

Que hace:

- Abre la camara trasera.
- Analiza frames en vivo buscando QR y codigos de barras.
- Resalta el area encontrada.
- Si el valor detectado es una URL, habilita un boton para abrirla.

APIs y herramientas:

- `navigator.mediaDevices.getUserMedia()`
- `BarcodeDetector`
- `URL`

Partes clave del codigo:

- `public/js/app.js`
- Funcion `renderBarcodeDemo()`
- Bucle `runBarcodeLoop()`
- Helper `isValidHttpUrl()`

Comportamiento:

- El demo captura el stream de video.
- Se consulta el detector por frame.
- Se conserva el ultimo valor detectado para permitir una accion contextual.

## Demo 5: Screen capture

Que hace:

- Inicia una captura de pantalla, ventana o pestana.
- Muestra el stream capturado en vivo.
- Permite extraer un fotograma a un `canvas`.
- Permite descargar la imagen capturada.

APIs y herramientas:

- `navigator.mediaDevices.getDisplayMedia()`
- `HTMLCanvasElement.toBlob()`

Partes clave del codigo:

- `public/js/app.js`
- Funcion `renderScreenCaptureDemo()`
- Helper `downloadBlob()`

Comportamiento:

- El usuario elige la superficie a compartir.
- El video previsualiza la captura.
- Un boton copia el frame actual al `canvas`.

## Demo 6: Audio recording

Que hace:

- Solicita acceso al microfono.
- Inicia y detiene grabacion.
- Visualiza la energia del audio en tiempo real.
- Reproduce la grabacion final.
- Permite descargarla o guardarla con File System Access API.

APIs y herramientas:

- `navigator.mediaDevices.getUserMedia()`
- `MediaRecorder`
- `AudioContext`
- `AnalyserNode`

Partes clave del codigo:

- `public/js/app.js`
- Funcion `renderAudioRecordingDemo()`
- Helper `setupAudioAnalyser()`

Comportamiento:

- El stream del microfono se conecta tanto al grabador como al analizador.
- Mientras se graba, un `canvas` dibuja barras de frecuencia en vivo.
- Al detenerse, se construye un `Blob` reutilizable.

## Demo 7: Orientation

Que hace:

- Solicita permiso de sensores cuando el navegador lo exige.
- Escucha cambios de orientacion del dispositivo.
- Rota un cubo 3D de acuerdo con los ejes `beta` y `gamma`.

APIs y herramientas:

- `DeviceOrientationEvent`
- Transformaciones CSS 3D

Partes clave del codigo:

- `public/js/app.js`
- Funcion `renderOrientationDemo()`

Comportamiento:

- El demo transforma una figura 3D con estilos CSS.
- Cada evento del sensor actualiza la rotacion y el texto de estado.

## Demo 8: Motion

Que hace:

- Solicita permiso de lectura si el sistema lo requiere.
- Muestra aceleracion en los ejes X, Y y Z.
- Calcula una energia de actividad y un pico maximo observado.
- Representa la actividad y rotacion con barras.

APIs y herramientas:

- `DeviceMotionEvent`
- `event.accelerationIncludingGravity`
- `event.rotationRate`

Partes clave del codigo:

- `public/js/app.js`
- Funcion `renderMotionDemo()`

Comportamiento:

- Cada evento alimenta tarjetas de metricas y barras visuales.
- El valor de pico se mantiene para mostrar la mayor intensidad detectada.

## Demo 9: Multitouch

Que hace:

- Escucha eventos tactiles dentro de una zona cuadrada.
- Usa los dos primeros contactos para calcular centro y radio.
- Dibuja un circulo dinamico y muestra puntos de contacto.

APIs y herramientas:

- `TouchEvent`
- `touchstart`, `touchmove`, `touchend`

Partes clave del codigo:

- `public/js/app.js`
- Funcion `renderMultitouchDemo()`

Comportamiento:

- Con menos de dos dedos, el demo se reinicia.
- Con dos dedos, calcula distancia y posicion media para construir la figura visible.

## Demo 10: ViewTransition

Que hace:

- Presenta una pequena galeria de tarjetas.
- Promueve la tarjeta elegida a un detalle ampliado.
- Permite reiniciar el estado para repetir la animacion.

APIs y herramientas:

- `document.startViewTransition()`
- `view-transition-name`
- Pseudo-elementos `::view-transition-old()` y `::view-transition-new()`

Partes clave del codigo:

- `public/js/app.js`
- Funcion `renderViewTransitionDemo()`
- Reglas CSS `.vt-active` y pseudo-elementos de transicion en `public/css/styles.css`

Comportamiento:

- Si el navegador soporta la API, el cambio entre tarjeta y detalle se anima de forma nativa.
- Si no hay soporte, el contenido cambia igual, pero sin la animacion propia del navegador.
