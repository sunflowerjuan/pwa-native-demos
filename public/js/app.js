const state = {
  deferredPrompt: null,
  mediaStreams: new Map(),
  animationFrames: new Map(),
  fileHandle: null,
  directoryHandle: null,
  currentFileSource: "native",
  currentDirectorySource: "native",
  currentDirectoryName: "",
  currentDirectoryPath: "",
  nativeDirectoryStack: [],
  opfsDirectoryStack: [],
  currentFileName: "",
  currentFileKind: "text",
  opfsRootHandle: null,
  opfsCurrentDirectoryHandle: null,
  opfsCurrentDirectoryName: "",
  opfsCurrentDirectoryPath: "/",
  recordedChunks: [],
  audioBlob: null,
  audioRecorder: null,
  audioAnalyser: null,
  audioContext: null,
  barcodeDetector:
    "BarcodeDetector" in window
      ? new BarcodeDetector({ formats: ["qr_code", "ean_13", "code_128"] })
      : null,
  faceDetector:
    "FaceDetector" in window
      ? new FaceDetector({ fastMode: true, maxDetectedFaces: 1 })
      : null,
  viewTransitionSelection: "cross-fade",
};

const demoDefinitions = [
  {
    id: "filesystem",
    title: "Archivos",
    menuIcon: iconFolder,
    description: "",
    supported: () =>
      "showOpenFilePicker" in window && "showSaveFilePicker" in window,
    render: renderFileSystemDemo,
  },
  {
    id: "authentication",
    title: "Acceso",
    menuIcon: iconShield,
    description: "",
    supported: () => "PublicKeyCredential" in window && window.isSecureContext,
    render: renderAuthenticationDemo,
  },
  {
    id: "face-detection",
    title: "Rostro",
    menuIcon: iconFace,
    description: "",
    supported: () => "FaceDetector" in window && "mediaDevices" in navigator,
    render: renderFaceDetectionDemo,
  },
  {
    id: "barcode-detection",
    title: "Codigos",
    menuIcon: iconBarcode,
    description: "",
    supported: () => "BarcodeDetector" in window && "mediaDevices" in navigator,
    render: renderBarcodeDemo,
  },
  {
    id: "screen-capture",
    title: "Pantalla",
    menuIcon: iconScreen,
    description: "",
    supported: () =>
      "mediaDevices" in navigator &&
      "getDisplayMedia" in navigator.mediaDevices,
    render: renderScreenCaptureDemo,
  },
  {
    id: "audio-recording",
    title: "Audio",
    menuIcon: iconMic,
    description: "",
    supported: () => "mediaDevices" in navigator && "MediaRecorder" in window,
    render: renderAudioRecordingDemo,
  },
  {
    id: "orientation",
    title: "Orientacion",
    menuIcon: iconCompass,
    description: "",
    supported: () => "DeviceOrientationEvent" in window,
    render: renderOrientationDemo,
  },
  {
    id: "motion",
    title: "Movimiento",
    menuIcon: iconWave,
    description: "",
    supported: () => "DeviceMotionEvent" in window,
    render: renderMotionDemo,
  },
  {
    id: "multitouch",
    title: "Multitouch",
    menuIcon: iconTouch,
    description: "",
    supported: () => "TouchEvent" in window,
    render: renderMultitouchDemo,
  },
  {
    id: "view-transition",
    title: "Transicion",
    menuIcon: iconCards,
    description: "",
    supported: () => "startViewTransition" in document,
    render: renderViewTransitionDemo,
  },
];

const demoNav = document.querySelector("#demo-nav");
const hero = document.querySelector(".hero");
const menuSection = document.querySelector("#menu-section");
const viewerSection = document.querySelector("#viewer-section");
const viewerTitle = document.querySelector("#viewer-title");
const demoView = document.querySelector("#demo-view");
const backToMenuButton = document.querySelector("#back-to-menu");
const cardTemplate = document.querySelector("#demo-card-template");

bootstrap();

async function bootstrap() {
  renderDemoNavigation();
  bindMenuNavigation();
  openDemoFromHash();
  await registerServiceWorker();
}

function renderDemoNavigation() {
  demoDefinitions.forEach((demo) => {
    const button = document.createElement("button");
    button.className = "menu-button";
    button.innerHTML = `<span class="menu-icon">${demo.menuIcon()}</span><strong>${demo.title}</strong>`;
    button.addEventListener("click", () => {
      openDemo(demo.id);
    });
    demoNav.append(button);
  });
}

function bindMenuNavigation() {
  backToMenuButton.addEventListener("click", () => {
    runConfiguredViewTransition(() => goToMenu());
  });
  window.addEventListener("hashchange", openDemoFromHash);
}

function openDemoFromHash() {
  const requestedId = window.location.hash.replace(/^#/, "");
  if (!requestedId) {
    goToMenu({ keepHash: true });
    return;
  }

  const demo = demoDefinitions.find((item) => item.id === requestedId);
  if (!demo) {
    goToMenu();
    return;
  }

  renderActiveDemo(demo);
}

function openDemo(demoId) {
  window.location.hash = demoId;
}

function goToMenu(options = {}) {
  hero.hidden = false;
  menuSection.hidden = false;
  viewerSection.hidden = true;
  demoView.replaceChildren();
  viewerTitle.textContent = "Laboratorio PWA";

  if (!options.keepHash && window.location.hash) {
    history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
  }
}

function applyConfiguredViewTransition() {
  document.documentElement.dataset.vtType =
    state.viewTransitionSelection || "cross-fade";
}

function runConfiguredViewTransition(mutate) {
  applyConfiguredViewTransition();
  if ("startViewTransition" in document) {
    document.startViewTransition(mutate);
    return;
  }
  mutate();
}

function renderActiveDemo(demo) {
  const fragment = cardTemplate.content.cloneNode(true);
  const card = fragment.querySelector("[data-demo-card]");
  const kicker = fragment.querySelector(".demo-kicker");
  const title = fragment.querySelector(".demo-title");
  const description = fragment.querySelector(".demo-description");
  const supportChip = fragment.querySelector(".support-chip");
  const body = fragment.querySelector(".demo-body");
  const supported = demo.supported();

  card.id = demo.id;
  kicker.remove();
  title.textContent = demo.title;
  description.remove();
  supportChip.textContent = supported ? "Soportado" : "Parcial / no soportado";
  supportChip.style.background = supported
    ? "rgba(174, 197, 180, 0.5)"
    : "rgba(231, 199, 174, 0.5)";

  demo.render(body, supported);
  demoView.replaceChildren(fragment);
  viewerTitle.textContent = demo.title;
  hero.hidden = true;
  menuSection.hidden = true;
  viewerSection.hidden = false;
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  try {
    await navigator.serviceWorker.register("./sw.js");
  } catch (_error) {}
}

function renderFileSystemDemo(root, supported) {
  const nativeSupported = "showDirectoryPicker" in window && supported;
  const opfsSupported =
    "storage" in navigator && "getDirectory" in navigator.storage;
  const tabs = document.createElement("div");
  tabs.className = "button-row";
  const nativeTab = createTabButton("Dispositivo", true);
  const opfsTab = createTabButton("Privado");
  opfsTab.disabled = !opfsSupported;
  tabs.append(nativeTab, opfsTab);

  const status = createParagraph(
    "status-text",
    nativeSupported
      ? "Pulsa Open directory para explorar una carpeta del dispositivo."
      : "Tu navegador no expone exploracion de directorios nativa.",
  );
  const layout = document.createElement("div");
  layout.className = "fs-layout";
  const sidebar = document.createElement("div");
  sidebar.className = "fs-sidebar panel";
  const content = document.createElement("div");
  content.className = "fs-content";

  const currentSource = createParagraph(
    "small-text",
    "Espacio activo: dispositivo",
  );
  const currentDirectory = createParagraph(
    "small-text",
    "Ubicacion: aun no seleccionada",
  );
  const breadcrumbBar = document.createElement("div");
  breadcrumbBar.className = "fs-breadcrumbs";
  const navControls = document.createElement("div");
  navControls.className = "button-row fs-nav-controls";
  const rootButton = createButton("Raiz");
  const upButton = createButton("Subir");
  rootButton.disabled = true;
  upButton.disabled = true;
  navControls.append(rootButton, upButton);
  const tree = document.createElement("div");
  tree.className = "fs-tree";

  const toolbar = row(
    createButton("Open directory", !nativeSupported),
    createButton("Create file"),
    createButton("Create directory"),
    createButton("Save"),
    createButton("Save as..."),
  );
  const [
    openDirectoryButton,
    createFileButton,
    createDirectoryButton,
    saveButton,
    saveAsButton,
  ] = toolbar.children;

  const editorLabel = createParagraph("small-text", "Archivo abierto: ninguno");
  const mobileExplorerLabel = createParagraph("small-text", "Explorador");
  const mobileEditorLabel = createParagraph("small-text", "Editor");
  const textarea = createTextarea(
    "Selecciona un archivo de texto para editarlo...",
  );
  const imagePreview = document.createElement("img");
  imagePreview.className = "fs-image-preview";
  imagePreview.hidden = true;
  const readonlyHint = createParagraph("small-text", "");

  sidebar.append(
    currentSource,
    currentDirectory,
    breadcrumbBar,
    navControls,
    mobileExplorerLabel,
    tree,
  );
  content.append(
    toolbar,
    mobileEditorLabel,
    editorLabel,
    textarea,
    imagePreview,
    readonlyHint,
  );
  layout.append(sidebar, content);

  const getActiveStack = () =>
    state.currentDirectorySource === "native"
      ? state.nativeDirectoryStack
      : state.opfsDirectoryStack;

  const getActivePath = () => {
    const stack = getActiveStack();
    if (!stack.length) {
      return state.currentDirectorySource === "opfs" ? "/" : "";
    }
    return stack.map((item) => item.name).join(" / ");
  };

  const renderBreadcrumbs = () => {
    const stack = getActiveStack();
    breadcrumbBar.replaceChildren();

    if (!stack.length) {
      const hint = createParagraph(
        "small-text",
        "Selecciona una carpeta para comenzar.",
      );
      breadcrumbBar.append(hint);
      upButton.disabled = true;
      rootButton.disabled = true;
      return;
    }

    stack.forEach((segment, index) => {
      const crumb = document.createElement("button");
      crumb.className = `chip-button fs-crumb${index === stack.length - 1 ? " fs-crumb-active" : ""}`;
      crumb.textContent = segment.name;
      crumb.addEventListener("click", async () => {
        if (index === stack.length - 1) {
          return;
        }
        if (state.currentDirectorySource === "native") {
          state.nativeDirectoryStack = state.nativeDirectoryStack.slice(
            0,
            index + 1,
          );
          state.directoryHandle =
            state.nativeDirectoryStack.at(-1)?.handle || null;
        } else {
          state.opfsDirectoryStack = state.opfsDirectoryStack.slice(
            0,
            index + 1,
          );
          state.opfsCurrentDirectoryHandle =
            state.opfsDirectoryStack.at(-1)?.handle || null;
        }
        await refreshActiveTree();
      });
      breadcrumbBar.append(crumb);
    });

    upButton.disabled = stack.length <= 1;
    rootButton.disabled = stack.length <= 1;
  };

  const renderTreeForEntries = (entries) => {
    tree.replaceChildren();
    if (!entries.length) {
      const empty = createParagraph(
        "small-text",
        "No hay archivos o carpetas en esta ubicacion.",
      );
      tree.append(empty);
      return;
    }

    entries.forEach((entry) => {
      const button = document.createElement("button");
      button.className = `fs-entry fs-entry-${entry.kind}`;
      button.innerHTML = `<strong>${entry.kind === "directory" ? "Carpeta" : "Archivo"}</strong><span>${entry.name}</span>`;
      button.addEventListener("click", async () => {
        if (entry.kind === "directory") {
          if (entry.source === "native") {
            state.directoryHandle = entry.handle;
            state.nativeDirectoryStack.push({
              name: entry.name,
              handle: entry.handle,
            });
          } else {
            state.opfsCurrentDirectoryHandle = entry.handle;
            state.opfsDirectoryStack.push({
              name: entry.name,
              handle: entry.handle,
            });
          }
          editorLabel.textContent = `Carpeta abierta: ${entry.name}`;
          await refreshActiveTree();
          return;
        }

        try {
          await openHandleInEditor(
            entry.handle,
            entry.source,
            textarea,
            imagePreview,
            editorLabel,
            readonlyHint,
            status,
          );
        } catch (error) {
          status.textContent = error.message || "No se pudo abrir el archivo.";
        }
      });
      tree.append(button);
    });
  };

  const refreshActiveTree = async () => {
    if (state.currentDirectorySource === "native") {
      if (!state.directoryHandle) {
        renderTreeForEntries([]);
        renderBreadcrumbs();
        return;
      }
      renderTreeForEntries(
        await listDirectoryEntries(state.directoryHandle, "native"),
      );
      currentDirectory.textContent = `Ubicacion: ${getActivePath() || state.currentDirectoryName || "seleccionada"}`;
      renderBreadcrumbs();
      return;
    }

    const opfsDirectory = await ensureOpfsRoot();
    state.opfsCurrentDirectoryHandle ||= opfsDirectory;
    renderTreeForEntries(
      await listDirectoryEntries(state.opfsCurrentDirectoryHandle, "opfs"),
    );
    currentDirectory.textContent = `Ubicacion: ${getActivePath() || "/"}`;
    renderBreadcrumbs();
  };

  const switchSource = async (source) => {
    if (source === "opfs" && !opfsSupported) {
      status.textContent = "Este espacio no esta disponible aqui.";
      return;
    }
    state.currentFileSource = source;
    state.currentDirectorySource = source;
    setActiveTab(nativeTab, source === "native");
    setActiveTab(opfsTab, source === "opfs");
    currentSource.textContent = `Espacio activo: ${source === "native" ? "dispositivo" : "privado"}`;
    openDirectoryButton.disabled = source !== "native" || !nativeSupported;
    status.textContent =
      source === "native"
        ? nativeSupported
          ? "Abre una carpeta del dispositivo para empezar."
          : "Este modo no esta disponible aqui."
        : opfsSupported
          ? "Estas viendo tu espacio privado."
          : "Este modo no esta disponible aqui.";
    await refreshActiveTree();
  };

  nativeTab.addEventListener("click", () => switchSource("native"));
  opfsTab.addEventListener("click", () => switchSource("opfs"));

  openDirectoryButton.addEventListener("click", async () => {
    try {
      const handle = await window.showDirectoryPicker();
      state.directoryHandle = handle;
      state.currentDirectoryName = handle.name;
      state.currentDirectoryPath = handle.name;
      state.nativeDirectoryStack = [{ name: handle.name, handle }];
      state.currentDirectorySource = "native";
      state.currentFileSource = "native";
      currentDirectory.textContent = `Ubicacion: ${handle.name}`;
      renderTreeForEntries(await listDirectoryEntries(handle, "native"));
      renderBreadcrumbs();
      status.textContent = `Directorio abierto: ${handle.name}`;
    } catch (error) {
      status.textContent = error.message || "No se pudo abrir el directorio.";
    }
  });

  rootButton.addEventListener("click", async () => {
    const stack = getActiveStack();
    if (stack.length <= 1) {
      return;
    }
    if (state.currentDirectorySource === "native") {
      state.nativeDirectoryStack = [state.nativeDirectoryStack[0]];
      state.directoryHandle = state.nativeDirectoryStack[0].handle;
    } else {
      state.opfsDirectoryStack = [state.opfsDirectoryStack[0]];
      state.opfsCurrentDirectoryHandle = state.opfsDirectoryStack[0].handle;
    }
    await refreshActiveTree();
  });

  upButton.addEventListener("click", async () => {
    const stack = getActiveStack();
    if (stack.length <= 1) {
      return;
    }
    if (state.currentDirectorySource === "native") {
      state.nativeDirectoryStack.pop();
      state.directoryHandle = state.nativeDirectoryStack.at(-1)?.handle || null;
    } else {
      state.opfsDirectoryStack.pop();
      state.opfsCurrentDirectoryHandle =
        state.opfsDirectoryStack.at(-1)?.handle || null;
    }
    await refreshActiveTree();
  });

  createFileButton.addEventListener("click", async () => {
    const fileName = window.prompt("Nombre del archivo", "nuevo-archivo.txt");
    if (!fileName) {
      return;
    }

    try {
      const directory = await getActiveDirectoryHandle();
      if (!directory) {
        status.textContent = "Abre primero un directorio para crear archivos.";
        return;
      }
      const handle = await directory.getFileHandle(fileName, { create: true });
      const writable = await handle.createWritable();
      await writable.write("");
      await writable.close();
      status.textContent = `Archivo creado: ${fileName}`;
      await refreshActiveTree();
    } catch (error) {
      status.textContent = error.message || "No se pudo crear el archivo.";
    }
  });

  createDirectoryButton.addEventListener("click", async () => {
    const directoryName = window.prompt(
      "Nombre de la carpeta",
      "nueva-carpeta",
    );
    if (!directoryName) {
      return;
    }

    try {
      const directory = await getActiveDirectoryHandle();
      if (!directory) {
        status.textContent = "Abre primero un directorio.";
        return;
      }
      await directory.getDirectoryHandle(directoryName, { create: true });
      status.textContent = `Carpeta creada: ${directoryName}`;
      await refreshActiveTree();
    } catch (error) {
      status.textContent = error.message || "No se pudo crear la carpeta.";
    }
  });

  saveButton.addEventListener("click", async () => {
    try {
      if (state.currentFileKind !== "text") {
        status.textContent = "Las imagenes son de solo lectura en esta demo.";
        return;
      }

      if (state.fileHandle) {
        const writable = await state.fileHandle.createWritable();
        await writable.write(textarea.value);
        await writable.close();
        status.textContent = `Archivo guardado: ${state.currentFileName || "sin nombre"}`;
        return;
      }

      if (state.currentFileSource === "opfs") {
        const fileName = state.currentFileName || "archivo-opfs.txt";
        const directory = await getActiveDirectoryHandle();
        const handle = await directory.getFileHandle(fileName, {
          create: true,
        });
        const writable = await handle.createWritable();
        await writable.write(textarea.value);
        await writable.close();
        state.fileHandle = handle;
        status.textContent = `Archivo guardado: ${fileName}`;
        await refreshActiveTree();
        return;
      }

      const handle = await window.showSaveFilePicker({
        suggestedName: state.currentFileName || "nota-pwa.txt",
        types: [{ description: "Texto", accept: { "text/plain": [".txt"] } }],
      });
      state.fileHandle = handle;
      const writable = await handle.createWritable();
      await writable.write(textarea.value);
      await writable.close();
      status.textContent = "Archivo guardado con Save.";
    } catch (error) {
      status.textContent = error.message || "No se pudo guardar.";
    }
  });

  saveAsButton.addEventListener("click", async () => {
    try {
      if (state.currentFileKind !== "text") {
        status.textContent = "Las imagenes se muestran como solo lectura.";
        return;
      }

      if (state.currentFileSource === "opfs") {
        const fileName = window.prompt(
          "Guardar como",
          state.currentFileName || "copia-opfs.txt",
        );
        if (!fileName) {
          return;
        }
        const directory = await getActiveDirectoryHandle();
        const handle = await directory.getFileHandle(fileName, {
          create: true,
        });
        const writable = await handle.createWritable();
        await writable.write(textarea.value);
        await writable.close();
        state.fileHandle = handle;
        state.currentFileName = fileName;
        editorLabel.textContent = `Archivo abierto: ${fileName}`;
        status.textContent = `Archivo guardado como: ${fileName}`;
        await refreshActiveTree();
        return;
      }

      if (supported) {
        const handle = await window.showSaveFilePicker({
          suggestedName: state.currentFileName || "nota-pwa.txt",
          types: [{ description: "Texto", accept: { "text/plain": [".txt"] } }],
        });
        state.fileHandle = handle;
        const writable = await handle.createWritable();
        await writable.write(textarea.value);
        await writable.close();
        status.textContent = `Archivo guardado como: ${handle.name}`;
      } else {
        downloadText(state.currentFileName || "nota-pwa.txt", textarea.value);
        status.textContent =
          "Tu navegador descargo una copia local del archivo.";
      }
    } catch (error) {
      status.textContent = error.message || "No se pudo ejecutar Save as.";
    }
  });

  root.append(tabs, status, layout);
  switchSource("native");
}

function renderAuthenticationDemo(root, supported) {
  const userInput = createInput("Nombre de usuario");
  const status = createParagraph(
    "status-text",
    supported
      ? "Registra y usa tu acceso."
      : "Esta experiencia no esta disponible en este dispositivo.",
  );
  const registerButton = createButton("Registrar", !supported);
  const authButton = createButton("Entrar", !supported);
  const clearButton = createButton("Borrar", !supported);

  registerButton.addEventListener("click", async () => {
    const userName = userInput.value.trim();
    if (!userName) {
      status.textContent = "Escribe un nombre de usuario antes de registrar.";
      return;
    }

    try {
      const options = await fetchJson(
        "/api/webauthn/register/options",
        "POST",
        { userName },
      );
      const credential = await navigator.credentials.create({
        publicKey: decodeCreationOptions(options),
      });
      const verification = await fetchJson(
        "/api/webauthn/register/verify",
        "POST",
        {
          userName,
          credential: encodeRegistrationCredential(credential),
        },
      );
      status.textContent = verification.verified
        ? "Passkey registrada correctamente."
        : "No se pudo verificar el registro.";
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
      const options = await fetchJson(
        "/api/webauthn/authenticate/options",
        "POST",
        { userName },
      );
      const assertion = await navigator.credentials.get({
        publicKey: decodeRequestOptions(options),
      });
      const verification = await fetchJson(
        "/api/webauthn/authenticate/verify",
        "POST",
        {
          userName,
          credential: encodeAuthenticationCredential(assertion),
        },
      );
      status.textContent = verification.verified
        ? "Autenticacion exitosa."
        : "No se pudo autenticar la passkey.";
      if (verification.verified) {
        status.textContent = "Listo para una nueva accion.";
        showActionModal("Autenticacion exitosa", "La passkey fue validada.");
      }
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
      await fetchJson(
        `/api/webauthn/credentials/${encodeURIComponent(userName)}`,
        "DELETE",
      );
      status.textContent = "Credenciales eliminadas del backend local.";
    } catch (error) {
      status.textContent =
        error.message || "No se pudieron eliminar las credenciales.";
    }
  });

  root.append(
    userInput,
    row(registerButton, authButton, clearButton),
    status,
  );
}

function renderFaceDetectionDemo(root, supported) {
  const video = document.createElement("video");
  video.autoplay = true;
  video.playsInline = true;
  video.muted = true;
  const canvas = document.createElement("canvas");
  canvas.className = "detector-canvas";
  const wrap = document.createElement("div");
  wrap.className = "detector-overlay";
  wrap.append(video, canvas);
  const status = createParagraph(
    "status-text",
    supported
      ? "Camara lista."
      : "Esta experiencia no esta disponible en este dispositivo.",
  );
  const landmarksLabel = createCheckbox("Mostrar rasgos");
  const start = createButton("Iniciar", !("mediaDevices" in navigator));
  const stop = createButton("Detener");

  start.addEventListener("click", async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      attachStream("face", video, stream);
      status.textContent = supported
        ? "Detectando rostro..."
        : "Esta experiencia no esta disponible en este dispositivo.";
      if (supported) {
        runFaceLoop(
          video,
          canvas,
          status,
          landmarksLabel.querySelector("input"),
        );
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

  root.append(wrap, landmarksLabel, row(start, stop), status);
}

function renderBarcodeDemo(root, supported) {
  const video = document.createElement("video");
  video.autoplay = true;
  video.playsInline = true;
  video.muted = true;
  const canvas = document.createElement("canvas");
  canvas.className = "detector-canvas";
  const wrap = document.createElement("div");
  wrap.className = "detector-overlay";
  wrap.append(video, canvas);
  const output = createParagraph(
    "status-text",
    supported
      ? "Listo para escanear."
      : "Esta experiencia no esta disponible en este dispositivo.",
  );
  const openLinkButton = createButton("Abrir resultado");
  openLinkButton.disabled = true;
  const start = createButton("Escanear", !("mediaDevices" in navigator));
  const stop = createButton("Detener");
  let lastDetectedValue = "";

  start.addEventListener("click", async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      attachStream("barcode", video, stream);
      output.textContent = supported
        ? "Buscando codigos..."
        : "Esta experiencia no esta disponible en este dispositivo.";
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

  root.append(wrap, row(start, stop, openLinkButton), output);
}

function renderScreenCaptureDemo(root, supported) {
  const video = document.createElement("video");
  video.autoplay = true;
  video.playsInline = true;
  const snapshot = document.createElement("canvas");
  const status = createParagraph(
    "status-text",
    supported
      ? "Selecciona una pantalla."
      : "Esta experiencia no esta disponible en este dispositivo.",
  );
  const start = createButton("Capturar", !supported);
  const shot = createButton("Foto", true);
  const download = createButton("Descargar imagen", true);
  const stop = createButton("Detener", true);
  let isCapturing = false;
  let isStartingCapture = false;
  let hasSnapshot = false;

  const resetSnapshot = () => {
    const context = snapshot.getContext("2d");
    context.clearRect(0, 0, snapshot.width, snapshot.height);
    snapshot.width = 0;
    snapshot.height = 0;
    hasSnapshot = false;
  };

  const syncControls = () => {
    start.disabled = !supported || isCapturing || isStartingCapture;
    shot.disabled = !isCapturing;
    stop.disabled = !isCapturing;
    download.disabled = !hasSnapshot;
  };

  syncControls();

  start.addEventListener("click", async () => {
    try {
      resetSnapshot();
      isStartingCapture = true;
      syncControls();
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "browser" },
        audio: true,
      });
      stream.getVideoTracks().forEach((track) => {
        track.addEventListener("ended", () => {
          isCapturing = false;
          syncControls();
          status.textContent = "La captura fue detenida.";
        });
      });
      attachStream("screen", video, stream);
      isStartingCapture = false;
      isCapturing = true;
      syncControls();
      status.textContent = "Captura activa.";
    } catch (error) {
      isStartingCapture = false;
      isCapturing = false;
      syncControls();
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
    snapshot
      .getContext("2d")
      .drawImage(video, 0, 0, snapshot.width, snapshot.height);
    hasSnapshot = true;
    syncControls();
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
    isCapturing = false;
    syncControls();
    status.textContent = "Captura detenida.";
  });

  root.append(video, row(start, shot, download, stop), snapshot, status);
}

function renderAudioRecordingDemo(root, supported) {
  const waveform = document.createElement("canvas");
  waveform.height = 160;
  const player = document.createElement("audio");
  player.controls = true;
  const status = createParagraph(
    "status-text",
    supported
      ? "Listo para grabar."
      : "Esta experiencia no esta disponible en este dispositivo.",
  );
  const start = createButton("Grabar", !supported);
  const stop = createButton("Detener", true);
  const download = createButton("Descargar audio", true);
  const saveToFileSystem = createButton("Guardar", true);
  let isRecording = false;
  let isStartingRecording = false;
  let playerUrl = "";

  const clearPlayer = () => {
    if (playerUrl) {
      URL.revokeObjectURL(playerUrl);
      playerUrl = "";
    }
    player.removeAttribute("src");
    player.load();
  };

  const syncAudioControls = () => {
    start.disabled = !supported || isRecording || isStartingRecording;
    stop.disabled = !isRecording;
    download.disabled = !state.audioBlob;
    saveToFileSystem.disabled = !state.audioBlob;
  };

  syncAudioControls();

  start.addEventListener("click", async () => {
    if (isRecording) {
      return;
    }
    try {
      clearPlayer();
      state.audioBlob = null;
      isStartingRecording = true;
      syncAudioControls();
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
        state.audioBlob = new Blob(state.recordedChunks, {
          type: state.audioRecorder.mimeType || "audio/webm",
        });
        stopStream("audio");
        stopLoop("audio-loop");
        player.srcObject = null;
        playerUrl = URL.createObjectURL(state.audioBlob);
        player.src = playerUrl;
        isRecording = false;
        syncAudioControls();
        status.textContent = "Grabacion lista para reproducir o descargar.";
      });
      setupAudioAnalyser(stream, waveform);
      isStartingRecording = false;
      state.audioRecorder.start();
      isRecording = true;
      syncAudioControls();
      status.textContent = "Grabando...";
    } catch (error) {
      isStartingRecording = false;
      isRecording = false;
      syncAudioControls();
      status.textContent = error.message || "No se pudo iniciar el microfono.";
    }
  });

  stop.addEventListener("click", () => {
    if (state.audioRecorder?.state === "recording") {
      stop.disabled = true;
      status.textContent = "Finalizando grabacion...";
      state.audioRecorder.stop();
    }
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
      status.textContent =
        "Este navegador no permite guardar blobs en el sistema de archivos.";
      return;
    }

    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: "grabacion-pwa.webm",
        types: [
          { description: "Audio WebM", accept: { "audio/webm": [".webm"] } },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(state.audioBlob);
      await writable.close();
      status.textContent = "Grabacion guardada en el sistema de archivos.";
    } catch (error) {
      status.textContent = error.message || "No se pudo guardar el audio.";
    }
  });

  root.append(
    waveform,
    row(start, stop, download, saveToFileSystem),
    player,
    status,
  );
}

function renderOrientationDemo(root, supported) {
  const permissionButton = createButton("Activar", !supported);
  const resetButton = createButton("Reiniciar");
  const status = createParagraph(
    "status-text",
    supported
      ? "Listo para iniciar."
      : "Esta experiencia no esta disponible en este dispositivo.",
  );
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

  permissionButton.addEventListener(
    "click",
    async () => {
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
    },
    { once: true },
  );

  resetButton.addEventListener("click", () => {
    cube.style.transform = "rotateX(0deg) rotateY(0deg)";
    status.textContent = "Cubo reiniciado a la posicion base.";
  });

  root.append(scene, row(permissionButton, resetButton), status);
}

function renderMotionDemo(root, supported) {
  const permissionButton = createButton("Activar", !supported);
  const metrics = document.createElement("div");
  metrics.className = "metric-grid";
  const accelX = createMetric("Accel X", "0");
  const accelY = createMetric("Accel Y", "0");
  const accelZ = createMetric("Accel Z", "0");
  const rotation = createMetric("Rotacion", "0");
  const peak = createMetric("Pico", "0");
  metrics.append(
    accelX.card,
    accelY.card,
    accelZ.card,
    rotation.card,
    peak.card,
  );
  const bars = document.createElement("div");
  bars.className = "bars";
  const activityBar = createBar();
  const rotationBar = createBar();
  bars.append(activityBar.wrap, rotationBar.wrap);
  const status = createParagraph(
    "status-text",
    supported
      ? "Listo para iniciar."
      : "Esta experiencia no esta disponible en este dispositivo.",
  );
  let peakActivity = 0;

  permissionButton.addEventListener(
    "click",
    async () => {
      const granted = await requestMotionPermission("DeviceMotionEvent");
      if (!granted) {
        status.textContent = "Permiso de movimiento denegado o no requerido.";
        return;
      }
      window.addEventListener("devicemotion", (event) => {
        const x = round(event.accelerationIncludingGravity?.x || 0);
        const y = round(event.accelerationIncludingGravity?.y || 0);
        const z = round(event.accelerationIncludingGravity?.z || 0);
        const rotationRate = round(
          Math.abs(event.rotationRate?.alpha || 0) +
            Math.abs(event.rotationRate?.beta || 0) +
            Math.abs(event.rotationRate?.gamma || 0),
        );
        const activity = Math.min(
          100,
          Math.round((Math.abs(x) + Math.abs(y) + Math.abs(z)) * 4),
        );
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
    },
    { once: true },
  );

  root.append(metrics, bars, permissionButton, status);
}

function renderMultitouchDemo(root, supported) {
  const gestureLabel = createParagraph(
    "status-text",
    "Gesto actual: inactivo.",
  );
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
  const status = createParagraph(
    "status-text",
    "Toca con dos dedos para activar la demo.",
  );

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

  root.append(zone, gestureLabel, status);
}

function renderViewTransitionDemo(root, supported) {
  const transitionTypes = [
    { id: "cross-fade", label: "Cross-fade" },
    { id: "scale", label: "Scale" },
    { id: "scale-slide", label: "Scale & slide" },
    { id: "enlarging-icons", label: "Enlarging icons" },
    { id: "swap", label: "Swap" },
  ];
  const intro = createParagraph(
    "small-text",
    supported
      ? "Elige un tipo de transicion y luego pulsa Salir para verla en la navegacion real de la app."
      : "Este navegador mostrara el cambio de vista sin la animacion nativa.",
  );
  const typeRow = document.createElement("div");
  typeRow.className = "vt-type-row";
  const preview = document.createElement("div");
  preview.className = "vt-preview panel";
  const previewTitle = document.createElement("strong");
  previewTitle.textContent = "Animation";
  const previewCopy = createParagraph(
    "small-text",
    "La animacion elegida se aplica al volver desde cualquier demo hacia el menu principal con el boton Salir.",
  );
  const previewHint = document.createElement("div");
  previewHint.className = "vt-preview-hint";
  previewHint.textContent = "Pruebalo desde esta misma pantalla con Salir.";
  preview.append(previewTitle, previewCopy, previewHint);

  transitionTypes.forEach((type) => {
    const button = document.createElement("button");
    button.className = `chip-button vt-type-button${type.id === state.viewTransitionSelection ? " vt-type-button-active" : ""}`;
    button.textContent = type.label;
    button.addEventListener("click", () => {
      state.viewTransitionSelection = type.id;
      applyConfiguredViewTransition();
      typeRow
        .querySelectorAll(".vt-type-button")
        .forEach((element) =>
          element.classList.toggle(
            "vt-type-button-active",
            element === button,
          ),
        );
    });
    typeRow.append(button);
  });

  applyConfiguredViewTransition();
  root.append(intro, typeRow, preview);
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

function iconFolder() {
  return svgIcon(
    '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z"/>',
  );
}

function iconShield() {
  return svgIcon(
    '<path d="M12 3l7 3v5c0 4.5-2.8 7.6-7 10-4.2-2.4-7-5.5-7-10V6z"/><path d="M9.5 12.5 11 14l3.5-4"/>',
  );
}

function iconFace() {
  return svgIcon(
    '<path d="M8 9h.01M16 9h.01"/><path d="M8 14c1.1 1 2.4 1.5 4 1.5s2.9-.5 4-1.5"/><rect x="4" y="4" width="16" height="16" rx="5"/>',
  );
}

function iconBarcode() {
  return svgIcon('<path d="M5 6v12M8 6v12M12 6v12M15 6v12M19 6v12"/>');
}

function iconScreen() {
  return svgIcon(
    '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 20h8M12 17v3"/>',
  );
}

function iconMic() {
  return svgIcon(
    '<rect x="9" y="4" width="6" height="11" rx="3"/><path d="M6 10v1a6 6 0 0 0 12 0v-1M12 17v3"/>',
  );
}

function iconCompass() {
  return svgIcon(
    '<circle cx="12" cy="12" r="8"/><path d="m10 14 1-4 4-1-1 4-4 1z"/>',
  );
}

function iconWave() {
  return svgIcon(
    '<path d="M3 13c2.5 0 2.5-4 5-4s2.5 6 5 6 2.5-4 5-4 2.5 2 3 2"/>',
  );
}

function iconTouch() {
  return svgIcon(
    '<path d="M8.5 11V7.8a1.8 1.8 0 0 1 3.6 0V11"/><path d="M12.1 11V6.7a1.8 1.8 0 1 1 3.6 0V12"/><path d="M8.3 11H7a2 2 0 0 0-1.8 2.9l1.3 2.7A3 3 0 0 0 9.2 18H13a4 4 0 0 0 4-4v-1.7a1.8 1.8 0 1 0-3.6 0"/><path d="M5 20h12"/>',
  );
}

function iconCards() {
  return svgIcon(
    '<rect x="4" y="5" width="7" height="12" rx="2"/><rect x="13" y="7" width="7" height="12" rx="2"/>',
  );
}

function svgIcon(content) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${content}</svg>`;
}

function createTabButton(label, active = false) {
  const button = document.createElement("button");
  button.className = `chip-button fs-tab${active ? " fs-tab-active" : ""}`;
  button.textContent = label;
  return button;
}

function setActiveTab(button, active) {
  button.classList.toggle("fs-tab-active", active);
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

function showActionModal(title, message) {
  document.querySelector(".action-modal")?.remove();
  const overlay = document.createElement("div");
  overlay.className = "action-modal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  const card = document.createElement("div");
  card.className = "action-modal-card";
  const heading = document.createElement("strong");
  heading.textContent = title;
  const copy = createParagraph("small-text", message);
  const button = createButton("Cerrar");
  const close = () => overlay.remove();
  button.addEventListener("click", close);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) {
      close();
    }
  });
  card.append(heading, copy, button);
  overlay.append(card);
  document.body.append(overlay);
  window.setTimeout(() => {
    if (overlay.isConnected) {
      overlay.remove();
    }
  }, 2200);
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
            context.arc(
              landmark.location.x,
              landmark.location.y,
              5,
              0,
              Math.PI * 2,
            );
            context.fill();
          });
        }
      });

      status.textContent = faces.length
        ? `Rostros detectados: ${faces.length}`
        : "Buscando rostro...";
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
        context.strokeRect(
          boundingBox.x,
          boundingBox.y,
          boundingBox.width,
          boundingBox.height,
        );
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

async function ensureOpfsRoot() {
  if (!("storage" in navigator) || !("getDirectory" in navigator.storage)) {
    throw new Error("Este espacio no esta disponible.");
  }
  if (!state.opfsRootHandle) {
    state.opfsRootHandle = await navigator.storage.getDirectory();
    state.opfsCurrentDirectoryHandle = state.opfsRootHandle;
    state.opfsCurrentDirectoryName = "Privado";
    state.opfsCurrentDirectoryPath = "/";
    state.opfsDirectoryStack = [
      { name: "Privado", handle: state.opfsRootHandle },
    ];
  }
  if (!state.opfsDirectoryStack.length) {
    state.opfsDirectoryStack = [
      { name: "Privado", handle: state.opfsRootHandle },
    ];
  }
  return state.opfsRootHandle;
}

async function getActiveDirectoryHandle() {
  if (state.currentDirectorySource === "native") {
    return state.directoryHandle;
  }
  await ensureOpfsRoot();
  return state.opfsCurrentDirectoryHandle;
}

async function listDirectoryEntries(directoryHandle, source) {
  const entries = [];
  for await (const [name, handle] of directoryHandle.entries()) {
    entries.push({ name, handle, kind: handle.kind, source });
  }
  return entries.sort((a, b) => {
    if (a.kind !== b.kind) {
      return a.kind === "directory" ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

async function openHandleInEditor(
  handle,
  source,
  textarea,
  imagePreview,
  editorLabel,
  readonlyHint,
  status,
) {
  const file = await handle.getFile();
  state.fileHandle = handle;
  state.currentFileSource = source;
  state.currentFileName = file.name;
  state.currentFileKind = isImageName(file.name) ? "image" : "text";
  editorLabel.textContent = `Archivo abierto: ${file.name}`;

  if (state.currentFileKind === "image") {
    imagePreview.src = URL.createObjectURL(file);
    imagePreview.hidden = false;
    textarea.hidden = true;
    readonlyHint.textContent = "Imagen abierta en modo solo lectura.";
    status.textContent = `Imagen abierta: ${file.name}`;
    return;
  }

  textarea.hidden = false;
  imagePreview.hidden = true;
  textarea.value = await file.text();
  readonlyHint.textContent =
    source === "opfs"
      ? "Archivo listo para editar."
      : "Archivo listo para editar.";
  status.textContent = `Archivo de texto abierto: ${file.name}`;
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
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const contentType = response.headers.get("content-type") || "";
  const raw = await response.text();

  if (!contentType.includes("application/json")) {
    const preview = raw.replace(/\s+/g, " ").trim().slice(0, 80);
    throw new Error(
      `El backend devolvio ${contentType || "un contenido no JSON"} en ${url}. Abre la app desde http://localhost:3000 con npm start. Vista previa: ${preview || "sin contenido"}`,
    );
  }

  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch (_error) {
    throw new Error(
      `La respuesta JSON de ${url} no se pudo leer correctamente. Verifica que el backend Express este corriendo en http://localhost:3000.`,
    );
  }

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
    excludeCredentials: (options.excludeCredentials || []).map(
      (credential) => ({
        ...credential,
        id: base64URLToBuffer(credential.id),
      }),
    ),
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
      attestationObject: bufferToBase64URL(
        credential.response.attestationObject,
      ),
      clientDataJSON: bufferToBase64URL(credential.response.clientDataJSON),
      transports: credential.response.getTransports
        ? credential.response.getTransports()
        : [],
      publicKeyAlgorithm: credential.response.getPublicKeyAlgorithm
        ? credential.response.getPublicKeyAlgorithm()
        : undefined,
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
      authenticatorData: bufferToBase64URL(
        credential.response.authenticatorData,
      ),
      clientDataJSON: bufferToBase64URL(credential.response.clientDataJSON),
      signature: bufferToBase64URL(credential.response.signature),
      userHandle: credential.response.userHandle
        ? bufferToBase64URL(credential.response.userHandle)
        : null,
    },
    clientExtensionResults: credential.getClientExtensionResults(),
  };
}

function round(value) {
  return Math.round(value * 10) / 10;
}

function isImageName(fileName) {
  return /\.(png|jpg|jpeg|gif|webp|svg|bmp)$/i.test(fileName);
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch (_error) {
    return false;
  }
}
