const state = {
  deferredPrompt: null,
  mediaStreams: new Map(),
  animationFrames: new Map(),
  fileHandle: null,
  recordedChunks: [],
  audioBlob: null,
  audioRecorder: null,
  audioAnalyser: null,
  audioContext: null,
  barcodeDetector: "BarcodeDetector" in window ? new BarcodeDetector({ formats: ["qr_code", "ean_13", "code_128"] }) : null,
  faceDetector: "FaceDetector" in window ? new FaceDetector({ fastMode: true, maxDetectedFaces: 1 }) : null,
  viewTransitionSelection: null,
};

const demoDefinitions = [
  {
    id: "filesystem",
    kicker: "File System",
    title: "Explorador de notas local",
    description: "Abrir, editar y guardar archivos de texto con File System Access API o mediante descarga si el navegador no expone handles.",
    supported: () => "showOpenFilePicker" in window && "showSaveFilePicker" in window,
    render: renderFileSystemDemo,
  },
  {
    id: "authentication",
    kicker: "Authentication",
    title: "Passkeys y biometria",
    description: "Registro y autenticacion con WebAuthn usando Face ID, huella o llave de seguridad desde un backend Express local.",
    supported: () => "PublicKeyCredential" in window && window.isSecureContext,
    render: renderAuthenticationDemo,
  },
  {
    id: "face-detection",
    kicker: "Face detection",
    title: "Seguimiento facial",
    description: "Uso de Shape Detection API con la camara para marcar rostro y, si existe soporte, rasgos faciales.",
    supported: () => "FaceDetector" in window && "mediaDevices" in navigator,
    render: renderFaceDetectionDemo,
  },
  {
    id: "barcode-detection",
    kicker: "Barcode detection",
    title: "Lector de codigos",
    description: "Escaneo de QR y codigos de barras sobre el stream de camara con Barcode Detection API.",
    supported: () => "BarcodeDetector" in window && "mediaDevices" in navigator,
    render: renderBarcodeDemo,
  },
  {
    id: "screen-capture",
    kicker: "Screen capture",
    title: "Captura de pantalla",
    description: "Selecciona una ventana o pestana con getDisplayMedia y captura fotogramas desde la transmision.",
    supported: () => "mediaDevices" in navigator && "getDisplayMedia" in navigator.mediaDevices,
    render: renderScreenCaptureDemo,
  },
  {
    id: "audio-recording",
    kicker: "Audio recording",
    title: "Grabadora y visualizador",
    description: "Grabacion de voz con MediaRecorder y analisis del audio usando Web Audio API.",
    supported: () => "mediaDevices" in navigator && "MediaRecorder" in window,
    render: renderAudioRecordingDemo,
  },
  {
    id: "orientation",
    kicker: "Orientation",
    title: "Cubo orientable",
    description: "La orientacion fisica del dispositivo rota un cubo 3D usando DeviceOrientationEvent.",
    supported: () => "DeviceOrientationEvent" in window,
    render: renderOrientationDemo,
  },
  {
    id: "motion",
    kicker: "Motion",
    title: "Lectura de movimiento",
    description: "Aceleracion, rotacion y nivel de actividad usando DeviceMotionEvent y barras visuales.",
    supported: () => "DeviceMotionEvent" in window,
    render: renderMotionDemo,
  },
  {
    id: "multitouch",
    kicker: "Multitouch",
    title: "Zona tactil de dos dedos",
    description: "Dos puntos de contacto dibujan una figura viva que reacciona a distancia y posicion.",
    supported: () => "TouchEvent" in window,
    render: renderMultitouchDemo,
  },
  {
    id: "view-transition",
    kicker: "ViewTransition",
    title: "Galeria con transiciones",
    description: "Cambio entre tarjetas y detalle usando View Transitions API con una experiencia tipo app.",
    supported: () => "startViewTransition" in document,
    render: renderViewTransitionDemo,
  },
];

const installButton = document.querySelector("#install-button");
const offlineButton = document.querySelector("#offline-button");
const networkPill = document.querySelector("#network-pill");
const securePill = document.querySelector("#secure-pill");
const swPill = document.querySelector("#sw-pill");
const demoNav = document.querySelector("#demo-nav");
const demoGrid = document.querySelector("#demo-grid");
const cardTemplate = document.querySelector("#demo-card-template");

bootstrap();

async function bootstrap() {
  renderShellStatus();
  renderDemoNavigation();
  renderDemoCards();
  bindInstall();
  bindNetworkEvents();
  await registerServiceWorker();
}

function renderShellStatus() {
  networkPill.textContent = navigator.onLine ? "Online" : "Offline";
  securePill.textContent = window.isSecureContext ? "Secure Context" : "No seguro";
  swPill.textContent = "serviceWorker" in navigator ? "Service Worker listo" : "Sin Service Worker";
}

function renderDemoNavigation() {
  demoDefinitions.forEach((demo) => {
    const button = document.createElement("button");
    button.className = "chip-button";
    button.textContent = demo.title;
    button.addEventListener("click", () => {
      document.getElementById(demo.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    demoNav.append(button);
  });
}

function renderDemoCards() {
  demoDefinitions.forEach((demo) => {
    const fragment = cardTemplate.content.cloneNode(true);
    const card = fragment.querySelector("[data-demo-card]");
    const kicker = fragment.querySelector(".demo-kicker");
    const title = fragment.querySelector(".demo-title");
    const description = fragment.querySelector(".demo-description");
    const supportChip = fragment.querySelector(".support-chip");
    const body = fragment.querySelector(".demo-body");

    card.id = demo.id;
    kicker.textContent = demo.kicker;
    title.textContent = demo.title;
    description.textContent = demo.description;
    const supported = demo.supported();
    supportChip.textContent = supported ? "Soportado" : "Parcial / no soportado";
    supportChip.style.background = supported ? "rgba(174, 197, 180, 0.5)" : "rgba(231, 199, 174, 0.5)";

    demo.render(body, supported);
    demoGrid.append(fragment);
  });
}

function bindInstall() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.deferredPrompt = event;
    installButton.disabled = false;
  });

  window.addEventListener("appinstalled", () => {
    installButton.disabled = true;
    installButton.textContent = "App instalada";
  });

  installButton.addEventListener("click", async () => {
    if (!state.deferredPrompt) {
      installButton.textContent = "Instalacion guiada por navegador";
      return;
    }

    state.deferredPrompt.prompt();
    await state.deferredPrompt.userChoice;
    state.deferredPrompt = null;
    installButton.disabled = true;
  });

  offlineButton.addEventListener("click", async () => {
    const health = await fetchJson("/api/health");
    alert(`Red: ${navigator.onLine ? "online" : "offline"}\nSW: ${"serviceWorker" in navigator}\nRP: ${health.rpID}`);
  });
}

function bindNetworkEvents() {
  window.addEventListener("online", renderShellStatus);
  window.addEventListener("offline", renderShellStatus);
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  try {
    await navigator.serviceWorker.register("/sw.js");
    swPill.textContent = "Service Worker activo";
  } catch (_error) {
    swPill.textContent = "SW fallo";
  }
}

function renderFileSystemDemo(root, supported) {
  const status = createParagraph("status-text", supported ? "Puedes abrir un archivo de texto local y guardar cambios con handle persistente." : "Tu navegador no expone File System Access API. Se habilita una ruta de carga y descarga manual.");
  const textarea = createTextarea("Escribe o edita el contenido aqui...");
  const hiddenInput = document.createElement("input");
  hiddenInput.type = "file";
  hiddenInput.accept = ".txt,text/plain";
  hiddenInput.hidden = true;

  const newButton = createButton("Nueva nota");
  const openButton = createButton("Abrir archivo");
  const saveButton = createButton("Guardar archivo");
  const downloadButton = createButton("Descargar copia");

  newButton.addEventListener("click", () => {
    state.fileHandle = null;
    hiddenInput.value = "";
    textarea.value = "";
    status.textContent = "Editor limpio para una nueva nota local.";
  });

  openButton.addEventListener("click", async () => {
    try {
      if (supported) {
        const [handle] = await window.showOpenFilePicker({
          types: [{ description: "Texto", accept: { "text/plain": [".txt"] } }],
        });
        state.fileHandle = handle;
        const file = await handle.getFile();
        textarea.value = await file.text();
        status.textContent = `Archivo cargado: ${file.name}`;
      } else {
        hiddenInput.click();
      }
    } catch (error) {
      status.textContent = error.message || "No se abrio el archivo.";
    }
  });

  hiddenInput.addEventListener("change", async () => {
    const file = hiddenInput.files?.[0];
    if (!file) {
      return;
    }
    textarea.value = await file.text();
    status.textContent = `Archivo cargado mediante input: ${file.name}`;
  });

  saveButton.addEventListener("click", async () => {
    try {
      if (supported) {
        const handle = state.fileHandle || (await window.showSaveFilePicker({
          suggestedName: "nota-pwa.txt",
          types: [{ description: "Texto", accept: { "text/plain": [".txt"] } }],
        }));
        state.fileHandle = handle;
        const writable = await handle.createWritable();
        await writable.write(textarea.value);
        await writable.close();
        status.textContent = "Cambios guardados en el sistema de archivos.";
      } else {
        downloadText("nota-pwa.txt", textarea.value);
        status.textContent = "Se descargo una copia local del texto.";
      }
    } catch (error) {
      status.textContent = error.message || "No se pudo guardar el archivo.";
    }
  });

  downloadButton.addEventListener("click", () => {
    downloadText("nota-pwa.txt", textarea.value);
    status.textContent = "Se descargo una copia local del contenido.";
  });

  root.append(status, textarea, hiddenInput, row(newButton, openButton, saveButton, downloadButton));
}

function renderAuthenticationDemo(root, supported) {
  const userInput = createInput("Nombre de usuario");
  const requirements = document.createElement("div");
  requirements.className = "panel";
  requirements.innerHTML = `
    <strong>Requisitos</strong>
    <p class="small-text">Origen: ${window.location.origin}</p>
    <p class="small-text">Contexto seguro: ${window.isSecureContext ? "si" : "no"}</p>
    <p class="small-text">Passkeys disponibles: ${"PublicKeyCredential" in window ? "si" : "no"}</p>
  `;
  const status = createParagraph("status-text", supported ? "Registra una passkey local sobre localhost en contexto seguro." : "WebAuthn requiere navegador compatible y contexto seguro.");
  const registerButton = createButton("Registrar passkey", !supported);
  const authButton = createButton("Autenticar", !supported);
  const clearButton = createButton("Limpiar usuario", !supported);

  registerButton.addEventListener("click", async () => {
    const userName = userInput.value.trim();
    if (!userName) {
      status.textContent = "Escribe un nombre de usuario antes de registrar.";
      return;
    }

    try {
      const options = await fetchJson("/api/webauthn/register/options", "POST", { userName });
      const credential = await navigator.credentials.create({ publicKey: decodeCreationOptions(options) });
      const verification = await fetchJson("/api/webauthn/register/verify", "POST", {
        userName,
        credential: encodeRegistrationCredential(credential),
      });
      status.textContent = verification.verified ? "Passkey registrada correctamente." : "No se pudo verificar el registro.";
    } catch (error) {
      status.textContent = error.message || "Fallo el registro de WebAuthn.";
    }
  });

  authButton.addEventListener("click", async () => {
    const userName = userInput.value.trim();
    if (!userName) {
      status.textContent = "Escribe un nombre de usuario antes de autenticar.";
      return;
    }

    try {
      const options = await fetchJson("/api/webauthn/authenticate/options", "POST", { userName });
      const assertion = await navigator.credentials.get({ publicKey: decodeRequestOptions(options) });
      const verification = await fetchJson("/api/webauthn/authenticate/verify", "POST", {
        userName,
        credential: encodeAuthenticationCredential(assertion),
      });
      status.textContent = verification.verified ? "Autenticacion exitosa." : "No se pudo autenticar la passkey.";
    } catch (error) {
      status.textContent = error.message || "Fallo la autenticacion.";
    }
  });

  clearButton.addEventListener("click", async () => {
    const userName = userInput.value.trim();
    if (!userName) {
      status.textContent = "Escribe un usuario para limpiar sus credenciales.";
      return;
    }
    try {
      await fetchJson(`/api/webauthn/credentials/${encodeURIComponent(userName)}`, "DELETE");
      status.textContent = "Credenciales eliminadas del backend local.";
    } catch (error) {
      status.textContent = error.message || "No se pudieron eliminar las credenciales.";
    }
  });

  root.append(requirements, userInput, row(registerButton, authButton, clearButton), status);
}

function renderFaceDetectionDemo(root, supported) {
  const info = createParagraph("small-text", supported ? "Activa la camara y el detector intentara seguir tu rostro." : "FaceDetector aun es experimental. Si no existe, la interfaz deja una referencia visual del flujo esperado.");
  const supportPanel = document.createElement("div");
  supportPanel.className = "panel";
  supportPanel.innerHTML = `<strong>API usada</strong><p class="small-text">FaceDetector: ${supported ? "disponible" : "no disponible"}</p><p class="small-text">Video en vivo + canvas superpuesto para dibujar cajas y landmarks.</p>`;
  const video = document.createElement("video");
  video.autoplay = true;
  video.playsInline = true;
  video.muted = true;
  const canvas = document.createElement("canvas");
  canvas.className = "detector-canvas";
  const wrap = document.createElement("div");
  wrap.className = "detector-overlay";
  wrap.append(video, canvas);
  const status = createParagraph("status-text", "Camara detenida.");
  const landmarksLabel = createCheckbox("Mostrar rasgos cuando el navegador los entregue");
  const start = createButton("Iniciar deteccion", !("mediaDevices" in navigator));
  const stop = createButton("Detener");

  start.addEventListener("click", async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      attachStream("face", video, stream);
      status.textContent = supported ? "Detectando rostro..." : "Camara activa, pero FaceDetector no esta soportado aqui.";
      if (supported) {
        runFaceLoop(video, canvas, status, landmarksLabel.querySelector("input"));
      }
    } catch (error) {
      status.textContent = error.message || "No se pudo abrir la camara.";
    }
  });

  stop.addEventListener("click", () => {
    stopStream("face");
    stopLoop("face-loop");
    clearCanvas(canvas);
    status.textContent = "Deteccion detenida.";
  });

  root.append(info, supportPanel, wrap, landmarksLabel, row(start, stop), status);
}

function renderBarcodeDemo(root, supported) {
  const info = createParagraph("small-text", supported ? "Apunta la camara a un QR o codigo de barras." : "Se muestra la interfaz, pero Barcode Detection API no esta disponible en este navegador.");
  const supportPanel = document.createElement("div");
  supportPanel.className = "panel";
  supportPanel.innerHTML = `<strong>API usada</strong><p class="small-text">BarcodeDetector: ${supported ? "disponible" : "no disponible"}</p>`;
  const video = document.createElement("video");
  video.autoplay = true;
  video.playsInline = true;
  video.muted = true;
  const canvas = document.createElement("canvas");
  canvas.className = "detector-canvas";
  const wrap = document.createElement("div");
  wrap.className = "detector-overlay";
  wrap.append(video, canvas);
  const output = createParagraph("status-text", "Sin codigos detectados.");
  const openLinkButton = createButton("Abrir resultado");
  openLinkButton.disabled = true;
  const start = createButton("Escanear", !("mediaDevices" in navigator));
  const stop = createButton("Detener");
  let lastDetectedValue = "";

  start.addEventListener("click", async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      attachStream("barcode", video, stream);
      output.textContent = supported ? "Buscando codigos..." : "Camara activa, pero el detector no esta soportado.";
      if (supported) {
        runBarcodeLoop(video, canvas, output, {
          onDetect(rawValue) {
            lastDetectedValue = rawValue;
            openLinkButton.disabled = !isValidHttpUrl(rawValue);
          },
          onIdle() {
            openLinkButton.disabled = true;
          },
        });
      }
    } catch (error) {
      output.textContent = error.message || "No se pudo abrir la camara.";
    }
  });

  stop.addEventListener("click", () => {
    stopStream("barcode");
    stopLoop("barcode-loop");
    clearCanvas(canvas);
    output.textContent = "Escaneo detenido.";
    openLinkButton.disabled = true;
    lastDetectedValue = "";
  });

  openLinkButton.addEventListener("click", () => {
    if (isValidHttpUrl(lastDetectedValue)) {
      window.open(lastDetectedValue, "_blank", "noopener,noreferrer");
    }
  });

  root.append(info, supportPanel, wrap, row(start, stop, openLinkButton), output);
}

function renderScreenCaptureDemo(root, supported) {
  const info = createParagraph("small-text", supported ? "Comparte una pantalla, ventana o pestana y luego toma una instantanea desde el stream." : "getDisplayMedia no esta disponible aqui.");
  const supportPanel = document.createElement("div");
  supportPanel.className = "panel";
  supportPanel.innerHTML = `<strong>API usada</strong><p class="small-text">getDisplayMedia: ${supported ? "disponible" : "no disponible"}</p>`;
  const video = document.createElement("video");
  video.autoplay = true;
  video.playsInline = true;
  const snapshot = document.createElement("canvas");
  const status = createParagraph("status-text", "Sin captura iniciada.");
  const start = createButton("Iniciar captura", !supported);
  const shot = createButton("Tomar imagen");
  const download = createButton("Descargar imagen");
  const stop = createButton("Detener");

  start.addEventListener("click", async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "browser" },
        audio: true,
      });
      attachStream("screen", video, stream);
      status.textContent = "Captura activa.";
    } catch (error) {
      status.textContent = error.message || "No se pudo iniciar la captura.";
    }
  });

  shot.addEventListener("click", () => {
    if (!video.videoWidth || !video.videoHeight) {
      status.textContent = "Inicia una captura antes de tomar la imagen.";
      return;
    }
    snapshot.width = video.videoWidth;
    snapshot.height = video.videoHeight;
    snapshot.getContext("2d").drawImage(video, 0, 0, snapshot.width, snapshot.height);
    status.textContent = "Fotograma capturado desde el stream.";
  });

  download.addEventListener("click", () => {
    if (!snapshot.width || !snapshot.height) {
      status.textContent = "Toma primero una imagen desde la captura.";
      return;
    }
    snapshot.toBlob((blob) => {
      if (blob) {
        downloadBlob("captura-pwa.png", blob);
        status.textContent = "Imagen descargada.";
      }
    }, "image/png");
  });

  stop.addEventListener("click", () => {
    stopStream("screen");
    status.textContent = "Captura detenida.";
  });

  root.append(info, supportPanel, video, row(start, shot, download, stop), snapshot, status);
}

function renderAudioRecordingDemo(root, supported) {
  const info = createParagraph("small-text", supported ? "Se graba desde el microfono y se visualiza la energia del audio en tiempo real." : "MediaRecorder no existe en este navegador.");
  const supportPanel = document.createElement("div");
  supportPanel.className = "panel";
  supportPanel.innerHTML = `<strong>APIs usadas</strong><p class="small-text">MediaRecorder: ${"MediaRecorder" in window ? "si" : "no"}</p><p class="small-text">Web Audio API: ${"AudioContext" in window ? "si" : "no"}</p>`;
  const waveform = document.createElement("canvas");
  waveform.height = 160;
  const player = document.createElement("audio");
  player.controls = true;
  const status = createParagraph("status-text", "Esperando grabacion.");
  const start = createButton("Grabar", !supported);
  const stop = createButton("Detener");
  const download = createButton("Descargar audio");
  const saveToFileSystem = createButton("Guardar en archivo");

  start.addEventListener("click", async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      attachStream("audio", player, stream);
      state.recordedChunks = [];
      state.audioRecorder = new MediaRecorder(stream);
      state.audioRecorder.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) {
          state.recordedChunks.push(event.data);
        }
      });
      state.audioRecorder.addEventListener("stop", () => {
        state.audioBlob = new Blob(state.recordedChunks, { type: state.audioRecorder.mimeType || "audio/webm" });
        player.srcObject = null;
        player.src = URL.createObjectURL(state.audioBlob);
        status.textContent = "Grabacion lista para reproducir o descargar.";
      });
      setupAudioAnalyser(stream, waveform);
      state.audioRecorder.start();
      status.textContent = "Grabando...";
    } catch (error) {
      status.textContent = error.message || "No se pudo iniciar el microfono.";
    }
  });

  stop.addEventListener("click", () => {
    if (state.audioRecorder?.state === "recording") {
      state.audioRecorder.stop();
    }
    stopStream("audio");
    stopLoop("audio-loop");
  });

  download.addEventListener("click", () => {
    if (!state.audioBlob) {
      status.textContent = "Primero genera una grabacion.";
      return;
    }
    downloadBlob("grabacion-pwa.webm", state.audioBlob);
  });

  saveToFileSystem.addEventListener("click", async () => {
    if (!state.audioBlob) {
      status.textContent = "Primero genera una grabacion.";
      return;
    }

    if (!("showSaveFilePicker" in window)) {
      status.textContent = "Este navegador no permite guardar blobs en el sistema de archivos.";
      return;
    }

    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: "grabacion-pwa.webm",
        types: [{ description: "Audio WebM", accept: { "audio/webm": [".webm"] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(state.audioBlob);
      await writable.close();
      status.textContent = "Grabacion guardada en el sistema de archivos.";
    } catch (error) {
      status.textContent = error.message || "No se pudo guardar el audio.";
    }
  });

  root.append(info, supportPanel, waveform, row(start, stop, download, saveToFileSystem), player, status);
}

function renderOrientationDemo(root, supported) {
  const permissionButton = createButton("Activar sensores", !supported);
  const resetButton = createButton("Reiniciar cubo");
  const info = createParagraph("small-text", supported ? "En iOS puede aparecer un permiso explicito para acceder a sensores de movimiento." : "DeviceOrientationEvent no esta soportado.");
  const status = createParagraph("status-text", "Sin datos todavia.");
  const scene = document.createElement("div");
  scene.className = "cube-scene";
  const cube = document.createElement("div");
  cube.className = "cube";
  ["front", "back", "right", "left", "top", "bottom"].forEach((face) => {
    const faceElement = document.createElement("div");
    faceElement.className = `cube-face ${face}`;
    faceElement.textContent = face.slice(0, 1).toUpperCase();
    cube.append(faceElement);
  });
  scene.append(cube);

  permissionButton.addEventListener("click", async () => {
    const granted = await requestMotionPermission("DeviceOrientationEvent");
    if (!granted) {
      status.textContent = "Permiso de orientacion denegado o no requerido.";
      return;
    }
    window.addEventListener("deviceorientation", (event) => {
      const beta = Math.round(event.beta || 0);
      const gamma = Math.round(event.gamma || 0);
      cube.style.transform = `rotateX(${beta / 2}deg) rotateY(${gamma / 2}deg)`;
      status.textContent = `beta: ${beta}°, gamma: ${gamma}°`;
    });
    status.textContent = "Escuchando orientacion del dispositivo...";
  }, { once: true });

  resetButton.addEventListener("click", () => {
    cube.style.transform = "rotateX(0deg) rotateY(0deg)";
    status.textContent = "Cubo reiniciado a la posicion base.";
  });

  root.append(info, scene, row(permissionButton, resetButton), status);
}

function renderMotionDemo(root, supported) {
  const info = createParagraph("small-text", supported ? "Monitorea aceleracion y energia total del movimiento del dispositivo." : "DeviceMotionEvent no esta soportado.");
  const permissionButton = createButton("Activar lectura", !supported);
  const metrics = document.createElement("div");
  metrics.className = "metric-grid";
  const accelX = createMetric("Accel X", "0");
  const accelY = createMetric("Accel Y", "0");
  const accelZ = createMetric("Accel Z", "0");
  const rotation = createMetric("Rotacion", "0");
  const peak = createMetric("Pico", "0");
  metrics.append(accelX.card, accelY.card, accelZ.card, rotation.card, peak.card);
  const bars = document.createElement("div");
  bars.className = "bars";
  const activityBar = createBar();
  const rotationBar = createBar();
  bars.append(activityBar.wrap, rotationBar.wrap);
  const status = createParagraph("status-text", "Sin movimiento detectado.");
  let peakActivity = 0;

  permissionButton.addEventListener("click", async () => {
    const granted = await requestMotionPermission("DeviceMotionEvent");
    if (!granted) {
      status.textContent = "Permiso de movimiento denegado o no requerido.";
      return;
    }
    window.addEventListener("devicemotion", (event) => {
      const x = round(event.accelerationIncludingGravity?.x || 0);
      const y = round(event.accelerationIncludingGravity?.y || 0);
      const z = round(event.accelerationIncludingGravity?.z || 0);
      const rotationRate = round(Math.abs(event.rotationRate?.alpha || 0) + Math.abs(event.rotationRate?.beta || 0) + Math.abs(event.rotationRate?.gamma || 0));
      const activity = Math.min(100, Math.round((Math.abs(x) + Math.abs(y) + Math.abs(z)) * 4));
      peakActivity = Math.max(peakActivity, activity);

      accelX.value.textContent = String(x);
      accelY.value.textContent = String(y);
      accelZ.value.textContent = String(z);
      rotation.value.textContent = String(rotationRate);
      peak.value.textContent = String(peakActivity);
      activityBar.fill.style.width = `${activity}%`;
      rotationBar.fill.style.width = `${Math.min(rotationRate, 100)}%`;
      status.textContent = `Actividad: ${activity}% | Rotacion: ${rotationRate}`;
    });
    status.textContent = "Leyendo movimiento...";
  }, { once: true });

  root.append(info, metrics, bars, permissionButton, status);
}

function renderMultitouchDemo(root, supported) {
  const info = createParagraph("small-text", supported ? "Usa dos dedos a la vez para mover y escalar el circulo." : "TouchEvent no esta disponible.");
  const gestureLabel = createParagraph("status-text", "Gesto actual: inactivo.");
  const zone = document.createElement("div");
  zone.className = "touch-zone";
  const indicator = document.createElement("div");
  indicator.className = "touch-indicator";
  indicator.hidden = true;
  const pointA = document.createElement("div");
  pointA.className = "touch-point";
  pointA.hidden = true;
  const pointB = document.createElement("div");
  pointB.className = "touch-point";
  pointB.hidden = true;
  zone.append(indicator, pointA, pointB);
  const status = createParagraph("status-text", "Toca con dos dedos para activar la demo.");

  const updateTouches = (event) => {
    event.preventDefault();
    if (event.touches.length < 2) {
      indicator.hidden = true;
      pointA.hidden = true;
      pointB.hidden = true;
      status.textContent = "Toca con dos dedos para activar la demo.";
      gestureLabel.textContent = "Gesto actual: inactivo.";
      return;
    }

    const rect = zone.getBoundingClientRect();
    const first = event.touches[0];
    const second = event.touches[1];
    const x1 = first.clientX - rect.left;
    const y1 = first.clientY - rect.top;
    const x2 = second.clientX - rect.left;
    const y2 = second.clientY - rect.top;
    const centerX = (x1 + x2) / 2;
    const centerY = (y1 + y2) / 2;
    const radius = Math.max(36, Math.hypot(x2 - x1, y2 - y1) / 2);

    indicator.hidden = false;
    pointA.hidden = false;
    pointB.hidden = false;
    indicator.style.left = `${centerX}px`;
    indicator.style.top = `${centerY}px`;
    indicator.style.width = `${radius * 2}px`;
    indicator.style.height = `${radius * 2}px`;
    pointA.style.left = `${x1}px`;
    pointA.style.top = `${y1}px`;
    pointB.style.left = `${x2}px`;
    pointB.style.top = `${y2}px`;
    status.textContent = `Centro: ${Math.round(centerX)}, ${Math.round(centerY)} | Radio: ${Math.round(radius)}`;
    gestureLabel.textContent = `Gesto actual: dos dedos activos (${event.touches.length} contactos)`;
  };

  zone.addEventListener("touchstart", updateTouches, { passive: false });
  zone.addEventListener("touchmove", updateTouches, { passive: false });
  zone.addEventListener("touchend", updateTouches, { passive: false });

  root.append(info, zone, gestureLabel, status);
}

function renderViewTransitionDemo(root, supported) {
  const info = createParagraph("small-text", supported ? "Pulsa una tarjeta para pasar al detalle con `document.startViewTransition()`." : "Tu navegador no soporta View Transitions; se hara el cambio sin animacion nativa.");
  const gallery = document.createElement("div");
  gallery.className = "viewtransition-gallery";
  const detail = document.createElement("div");
  detail.className = "vt-detail panel";
  detail.innerHTML = "<strong>Selecciona una tarjeta</strong><p class='small-text'>El detalle aparecera aqui.</p>";
  const resetButton = createButton("Reiniciar vista");

  const cards = [
    { title: "Flujo PWA", text: "Transicion entre una portada y un detalle informativo." },
    { title: "Modo movil", text: "Simula un cambio entre vistas de una app instalada." },
    { title: "Estado activo", text: "La tarjeta elegida se promueve a una vista ampliada." },
  ];

  cards.forEach((item, index) => {
    const card = document.createElement("button");
    card.className = "vt-card";
    card.innerHTML = `<strong>${item.title}</strong><span>${item.text}</span>`;
    card.addEventListener("click", () => {
      const applyChange = () => {
        gallery.querySelectorAll(".vt-card").forEach((element) => element.classList.remove("vt-active"));
        card.classList.add("vt-active");
        detail.classList.add("vt-active");
        detail.innerHTML = `<strong>${item.title}</strong><p class="small-text">${item.text} Esta demo usa una API que acerca la navegacion web a una experiencia de app.</p><span class="mini-pill">Tarjeta ${index + 1}</span>`;
      };

      if (supported) {
        document.startViewTransition(applyChange);
      } else {
        applyChange();
      }
    });
    gallery.append(card);
  });

  resetButton.addEventListener("click", () => {
    const reset = () => {
      gallery.querySelectorAll(".vt-card").forEach((element) => element.classList.remove("vt-active"));
      detail.classList.remove("vt-active");
      detail.innerHTML = "<strong>Selecciona una tarjeta</strong><p class='small-text'>El detalle aparecera aqui.</p>";
    };

    if (supported) {
      document.startViewTransition(reset);
    } else {
      reset();
    }
  });

  root.append(info, gallery, detail, resetButton);
}

function row(...elements) {
  const container = document.createElement("div");
  container.className = "button-row";
  container.append(...elements);
  return container;
}

function createButton(label, disabled = false) {
  const button = document.createElement("button");
  button.className = "demo-button";
  button.textContent = label;
  button.disabled = disabled;
  return button;
}

function createInput(placeholder) {
  const input = document.createElement("input");
  input.className = "input";
  input.placeholder = placeholder;
  return input;
}

function createTextarea(placeholder) {
  const textarea = document.createElement("textarea");
  textarea.className = "textarea";
  textarea.placeholder = placeholder;
  return textarea;
}

function createParagraph(className, text) {
  const paragraph = document.createElement("p");
  paragraph.className = className;
  paragraph.textContent = text;
  return paragraph;
}

function createCheckbox(label) {
  const wrap = document.createElement("label");
  wrap.className = "small-text";
  const input = document.createElement("input");
  input.type = "checkbox";
  wrap.append(input, document.createTextNode(` ${label}`));
  return wrap;
}

function createMetric(label, value) {
  const card = document.createElement("div");
  card.className = "metric-card";
  const metricLabel = document.createElement("div");
  metricLabel.className = "metric-label";
  metricLabel.textContent = label;
  const metricValue = document.createElement("div");
  metricValue.className = "metric-value";
  metricValue.textContent = value;
  card.append(metricLabel, metricValue);
  return { card, value: metricValue };
}

function createBar() {
  const wrap = document.createElement("div");
  wrap.className = "bar";
  const fill = document.createElement("span");
  wrap.append(fill);
  return { wrap, fill };
}

function attachStream(key, element, stream) {
  stopStream(key);
  state.mediaStreams.set(key, stream);
  element.srcObject = stream;
}

function stopStream(key) {
  const stream = state.mediaStreams.get(key);
  if (!stream) {
    return;
  }
  stream.getTracks().forEach((track) => track.stop());
  state.mediaStreams.delete(key);
}

function stopLoop(key) {
  const frame = state.animationFrames.get(key);
  if (frame) {
    cancelAnimationFrame(frame);
    state.animationFrames.delete(key);
  }
}

function runFaceLoop(video, canvas, status, showLandmarksCheckbox) {
  const context = canvas.getContext("2d");
  const tick = async () => {
    if (!video.videoWidth || !video.videoHeight || !state.faceDetector) {
      state.animationFrames.set("face-loop", requestAnimationFrame(tick));
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    clearCanvas(canvas);

    try {
      const faces = await state.faceDetector.detect(video);
      faces.forEach((face) => {
        const { x, y, width, height } = face.boundingBox;
        context.strokeStyle = "#ffffff";
        context.lineWidth = 3;
        context.strokeRect(x, y, width, height);

        if (showLandmarksCheckbox.checked && Array.isArray(face.landmarks)) {
          context.fillStyle = "#df5767";
          face.landmarks.forEach((landmark) => {
            context.beginPath();
            context.arc(landmark.location.x, landmark.location.y, 5, 0, Math.PI * 2);
            context.fill();
          });
        }
      });

      status.textContent = faces.length ? `Rostros detectados: ${faces.length}` : "Buscando rostro...";
    } catch (error) {
      status.textContent = error.message || "Error en la deteccion facial.";
    }

    state.animationFrames.set("face-loop", requestAnimationFrame(tick));
  };

  tick();
}

function runBarcodeLoop(video, canvas, output, callbacks = {}) {
  const context = canvas.getContext("2d");
  const tick = async () => {
    if (!video.videoWidth || !video.videoHeight || !state.barcodeDetector) {
      state.animationFrames.set("barcode-loop", requestAnimationFrame(tick));
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    clearCanvas(canvas);

    try {
      const barcodes = await state.barcodeDetector.detect(video);
      if (barcodes.length) {
        const [{ rawValue, boundingBox }] = barcodes;
        context.strokeStyle = "#9ddbaf";
        context.lineWidth = 4;
        context.strokeRect(boundingBox.x, boundingBox.y, boundingBox.width, boundingBox.height);
        output.textContent = `Detectado: ${rawValue}`;
        callbacks.onDetect?.(rawValue);
      } else {
        output.textContent = "Buscando QR o codigo de barras...";
        callbacks.onIdle?.();
      }
    } catch (error) {
      output.textContent = error.message || "Error en la deteccion.";
    }

    state.animationFrames.set("barcode-loop", requestAnimationFrame(tick));
  };

  tick();
}

function setupAudioAnalyser(stream, canvas) {
  state.audioContext?.close?.();
  state.audioContext = new AudioContext();
  const source = state.audioContext.createMediaStreamSource(stream);
  state.audioAnalyser = state.audioContext.createAnalyser();
  state.audioAnalyser.fftSize = 256;
  source.connect(state.audioAnalyser);
  const bufferLength = state.audioAnalyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  const context = canvas.getContext("2d");

  const draw = () => {
    state.audioAnalyser.getByteFrequencyData(dataArray);
    canvas.width = canvas.clientWidth || canvas.width;
    context.clearRect(0, 0, canvas.width, canvas.height);
    const barWidth = (canvas.width / bufferLength) * 1.6;
    let x = 0;

    dataArray.forEach((value, index) => {
      const height = (value / 255) * canvas.height;
      context.fillStyle = index % 2 === 0 ? "#aec5b4" : "#c8bedf";
      context.fillRect(x, canvas.height - height, barWidth, height);
      x += barWidth + 1;
    });

    state.animationFrames.set("audio-loop", requestAnimationFrame(draw));
  };

  draw();
}

async function requestMotionPermission(typeName) {
  const constructorRef = window[typeName];
  if (!constructorRef) {
    return false;
  }
  if (typeof constructorRef.requestPermission === "function") {
    return (await constructorRef.requestPermission()) === "granted";
  }
  return true;
}

function clearCanvas(canvas) {
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
}

function downloadText(fileName, content) {
  downloadBlob(fileName, new Blob([content], { type: "text/plain" }));
}

function downloadBlob(fileName, blob) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 400);
}

async function fetchJson(url, method = "GET", body) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Error inesperado.");
  }
  return data;
}

function bufferToBase64URL(buffer) {
  const bytes = new Uint8Array(buffer);
  let text = "";
  bytes.forEach((byte) => {
    text += String.fromCharCode(byte);
  });
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64URLToBuffer(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const text = atob(padded);
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) {
    bytes[index] = text.charCodeAt(index);
  }
  return bytes.buffer;
}

function decodeCreationOptions(options) {
  return {
    ...options,
    challenge: base64URLToBuffer(options.challenge),
    user: {
      ...options.user,
      id: base64URLToBuffer(options.user.id),
    },
    excludeCredentials: (options.excludeCredentials || []).map((credential) => ({
      ...credential,
      id: base64URLToBuffer(credential.id),
    })),
  };
}

function decodeRequestOptions(options) {
  return {
    ...options,
    challenge: base64URLToBuffer(options.challenge),
    allowCredentials: (options.allowCredentials || []).map((credential) => ({
      ...credential,
      id: base64URLToBuffer(credential.id),
    })),
  };
}

function encodeRegistrationCredential(credential) {
  return {
    id: credential.id,
    rawId: bufferToBase64URL(credential.rawId),
    type: credential.type,
    response: {
      attestationObject: bufferToBase64URL(credential.response.attestationObject),
      clientDataJSON: bufferToBase64URL(credential.response.clientDataJSON),
      transports: credential.response.getTransports ? credential.response.getTransports() : [],
      publicKeyAlgorithm: credential.response.getPublicKeyAlgorithm ? credential.response.getPublicKeyAlgorithm() : undefined,
    },
    clientExtensionResults: credential.getClientExtensionResults(),
  };
}

function encodeAuthenticationCredential(credential) {
  return {
    id: credential.id,
    rawId: bufferToBase64URL(credential.rawId),
    type: credential.type,
    response: {
      authenticatorData: bufferToBase64URL(credential.response.authenticatorData),
      clientDataJSON: bufferToBase64URL(credential.response.clientDataJSON),
      signature: bufferToBase64URL(credential.response.signature),
      userHandle: credential.response.userHandle ? bufferToBase64URL(credential.response.userHandle) : null,
    },
    clientExtensionResults: credential.getClientExtensionResults(),
  };
}

function round(value) {
  return Math.round(value * 10) / 10;
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch (_error) {
    return false;
  }
}
