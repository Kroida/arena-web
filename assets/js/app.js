
"use strict";

import { SAVE_KEY, readSave, writeSave, deleteSave, makeBackup, parseBackup, acquireSaveLock } from "./save-manager.js";
import { checkBundle } from "./startup-checks.js";

// Runtime local fixado na combinação validada durante a Fase 3.
const PINNED_RUNTIME = new URL("./vendor/js-dos-8.5.4/", document.baseURI).href.replace(/\/$/, "");

function loadAsset(tag, url) {
  return new Promise((resolve, reject) => {
    const element = document.createElement(tag);
    element.crossOrigin = "anonymous";
    if (tag === "script") element.src = url;
    else { element.rel = "stylesheet"; element.href = url; }
    const timeout = setTimeout(() => fail(), 20000);
    function fail() {
      clearTimeout(timeout);
      element.remove();
      reject(new Error(`Falha ao carregar ${url}`));
    }
    element.onload = () => { clearTimeout(timeout); resolve(element); };
    element.onerror = fail;
    document.head.append(element);
  });
}

async function loadRuntime() {
  let stylesheet;
  try {
    stylesheet = await loadAsset("link", `${PINNED_RUNTIME}/js-dos.css`);
    await loadAsset("script", `${PINNED_RUNTIME}/js-dos.js`);
    if (typeof window.Dos !== "function") throw new Error("Dos() não encontrado.");
    return PINNED_RUNTIME;
  } catch (error) {
    stylesheet?.remove();
    console.error("[Arena Web] runtime indisponível:", error);
    throw new Error("Não foi possível carregar o emulador. Recarregue a página; se o erro persistir, o runtime do site pode estar indisponível.", {cause: error});
  }
}

// Isolamento por Service Worker, com apenas uma recarga automática por tentativa.
async function prepareIsolation() {
  if (!window.isSecureContext || !("serviceWorker" in navigator)) return false;
  const key = `cloudme-coi-reload:${location.pathname}`;
  try {
    // Registra também em páginas já isoladas para buscar atualizações do worker.
    const registration = await navigator.serviceWorker.register("./coi-sw.js", {
      scope: "./", updateViaCache: "none",
    });
    if (window.crossOriginIsolated) {
      sessionStorage.removeItem(key);
      return false;
    }
    if (sessionStorage.getItem(key)) return false;
    const controlled = () => navigator.serviceWorker.controller?.scriptURL === registration.active?.scriptURL
      && !!registration.active;
    if (!controlled()) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          navigator.serviceWorker.removeEventListener("controllerchange", onChange);
          reject(new Error("Service Worker não assumiu o controle."));
        }, 8000);
        function onChange() {
          if (!controlled()) return;
          clearTimeout(timer);
          navigator.serviceWorker.removeEventListener("controllerchange", onChange);
          resolve();
        }
        navigator.serviceWorker.addEventListener("controllerchange", onChange);
        onChange();
      });
    }
    sessionStorage.setItem(key, "1");
    location.reload();
    return true;
  } catch (error) {
    console.warn("[Cloudme] isolamento indisponível:", error);
    return false;
  }
}

async function init() {
  const status = document.querySelector("#app-status");
  const container = document.querySelector("#dos");
  const startButton = document.querySelector("#start-arena");
  const renderer = document.querySelector("#renderer");
  const capture = document.querySelector("#capture");
  const fullscreenButton = document.querySelector("#fullscreen-arena");
  const diagnostics = document.querySelector("#diagnostics");
  const saveStatus = document.querySelector("#save-status");
  const exportButton = document.querySelector("#export-save");
  const importButton = document.querySelector("#import-save");
  const importFile = document.querySelector("#backup-file");
  const storageButton = document.querySelector("#persist-storage");
  let storageReady = false;
  let runtimeReady = false;
  let started = false;
  let busy = false;
  let hasSave = false;
  let releaseLock = null;
  let player = null;
  let runtimeBase = null;
  let loadingTimer = null;

  if (!status || !container || !startButton) {
    throw new Error("Elementos da aplicação não encontrados.");
  }

  function updateSaveControls() {
    startButton.disabled = !runtimeReady || !storageReady || started || busy;
    exportButton.disabled = !storageReady || !hasSave || busy;
    importButton.disabled = !storageReady || started || busy;
    storageButton.disabled = !storageReady || busy || !navigator.storage?.persist;
  }

  function reportSave(message, error = false) {
    saveStatus.textContent = message;
    saveStatus.dataset.error = String(error);
  }

  async function refreshSaveStatus() {
    hasSave = (await readSave()) !== null;
    storageReady = true;
    reportSave(hasSave ? "Save local disponível. Será restaurado ao iniciar." : "Nenhum save local adicional. Salve no jogo e clique no disquete.");
    updateSaveControls();
  }

  // O player chama estes callbacks ao restaurar, gravar ou excluir o delta.
  const fsChanges = {
    local: true,
    urlToKey: async () => SAVE_KEY,
    pull: async key => {
      try {
        const data = await readSave(key);
        reportSave(data ? "Save local lido pelo emulador. Use Load Game no Arena." : "Nenhum save local adicional.");
        return data;
      } catch (error) {
        reportSave(`Falha ao restaurar: ${error.message}`, true);
        throw error;
      }
    },
    push: async (key, data) => {
      try {
        await writeSave(key, data);
        hasSave = true;
        reportSave(`Save local gravado às ${new Date().toLocaleTimeString("pt-BR")}.`);
        updateSaveControls();
      } catch (error) {
        reportSave(`Falha ao gravar: ${error.message}. Não feche a página; tente novamente.`, true);
        throw error;
      }
    },
    delete: async key => {
      try {
        if (!window.confirm("Excluir o progresso local armazenado neste navegador?")) {
          throw new Error("Exclusão cancelada.");
        }
        await deleteSave(key);
        hasSave = false;
        reportSave("Save local excluído.");
        updateSaveControls();
      } catch (error) {
        reportSave(`Save não excluído: ${error.message}`, true);
        throw error;
      }
    },
  };

  exportButton.addEventListener("click", async () => {
    busy = true;
    updateSaveControls();
    try {
      const data = await readSave();
      if (!data) throw new Error("Nenhum save local para exportar.");
      const blob = await makeBackup(data);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `arena_web-${new Date().toISOString().replace(/[:.]/g, "-")}.cloudme-save`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      reportSave("Backup gerado a partir do último save local gravado.");
    } catch (error) {
      reportSave(`Falha ao exportar: ${error.message}`, true);
    } finally {
      busy = false;
      updateSaveControls();
    }
  });

  importButton.addEventListener("click", () => importFile.click());
  importFile.addEventListener("change", async () => {
    const file = importFile.files[0];
    importFile.value = "";
    if (!file || started || busy) return;
    busy = true;
    updateSaveControls();
    let unlock;
    try {
      const data = await parseBackup(file);
      unlock = await acquireSaveLock();
      const previous = await readSave();
      if (previous && !window.confirm("Substituir o save local atual pelo backup? Exporte o atual antes, se necessário.")) {
        reportSave("Importação cancelada. Save anterior preservado.");
        return;
      }
      await writeSave(SAVE_KEY, data);
      hasSave = true;
      reportSave("Backup importado. Inicie o Arena e escolha Load Game.");
    } catch (error) {
      reportSave(`Importação não realizada: ${error.message}`, true);
    } finally {
      unlock?.();
      busy = false;
      updateSaveControls();
    }
  });

  storageButton.addEventListener("click", async () => {
    try {
      const granted = await navigator.storage.persist();
      reportSave(granted ? "Armazenamento persistente autorizado. Mantenha backups." : "O navegador não concedeu retenção persistente. Mantenha backups.");
    } catch (error) {
      reportSave(`Não foi possível solicitar retenção: ${error.message}`, true);
    }
  });

  // Códigos de teclado utilizados pelo js-dos v8.
  const KEY = Object.freeze({
    ESCAPE: 256,
    BACKSPACE: 259,
    UP: 265,
    DOWN: 264,
    LEFT: 263,
    RIGHT: 262,
    CTRL: 341,
    SHIFT: 340,
    RIGHT_SHIFT: 344,
    F1: 290,
    F2: 291,
    F3: 292,
    F4: 293,
    F8: 297,
    TAB: 258,
    SPACE: 32,
    GRAVE: 96,
  });

  // Layout alternativo dos controles do TES: Arena.
  const KEYBOARD_MAP = Object.freeze({
    // Movimentação.
    KeyQ: [KEY.LEFT],
    KeyW: [KEY.UP],
    KeyE: [KEY.RIGHT],
    KeyA: [KEY.CTRL, KEY.LEFT],
    KeyS: [KEY.DOWN],
    KeyD: [KEY.CTRL, KEY.RIGHT],

    // Interações.
    KeyF: [65],
    KeyG: [85],
    KeyR: [82],
    KeyT: [83],
    KeyC: [67],
    Digit2: [KEY.RIGHT_SHIFT, 67],
    KeyZ: [80],
    KeyX: [68],

    // Saltos.
    KeyV: [74],
    Space: [KEY.RIGHT_SHIFT, 74],

    // Mapas e menus.
    KeyJ: [75],
    KeyM: [77],
    Backquote: [77],
    KeyO: [KEY.RIGHT_SHIFT, 77],
    Tab: [KEY.F1],

    // Correção da captura do mouse.
    Backspace: [KEY.ESCAPE],

    // Atalhos originais.
    F1: [KEY.F1],
    F2: [KEY.F2],
    F3: [KEY.F3],
    F4: [KEY.F4],
    F8: [KEY.F8],

    // Modificadores.
    ShiftLeft: [KEY.SHIFT],
    ShiftRight: [KEY.RIGHT_SHIFT],
  });

  // Caracteres preservados durante a digitação.
  const PUNCTUATION = Object.freeze({
    Backquote: KEY.GRAVE,
    Minus: 45,
    Equal: 61,
    BracketLeft: 91,
    BracketRight: 93,
    Backslash: 92,
    Semicolon: 59,
    Quote: 39,
    Comma: 44,
    Period: 46,
    Slash: 47,
    Space: KEY.SPACE,
    Tab: KEY.TAB,
  });

  let ci = null;
  let typingMode = false;

  // Registra teclas físicas e virtuais pressionadas.
  const pressedPhysical = new Map();
  const pressedVirtual = new Map();

  // Envia uma tecla pressionada ao emulador.
  function pressVirtual(keyCode) {
    const count = pressedVirtual.get(keyCode) ?? 0;

    if (count === 0) {
      ci.sendKeyEvent(keyCode, true);
    }

    pressedVirtual.set(keyCode, count + 1);
  }

  // Libera uma tecla virtual anteriormente pressionada.
  function releaseVirtual(keyCode) {
    const count = pressedVirtual.get(keyCode) ?? 0;

    if (count <= 1) {
      if (count === 1 && ci) {
        ci.sendKeyEvent(keyCode, false);
      }

      pressedVirtual.delete(keyCode);
    } else {
      pressedVirtual.set(keyCode, count - 1);
    }
  }

  // Libera as teclas associadas a uma tecla física.
  function releasePhysical(code) {
    const keys = pressedPhysical.get(code);

    if (!keys) return;

    for (const key of [...keys].reverse()) {
      releaseVirtual(key);
    }

    pressedPhysical.delete(code);
  }

  // Libera todos os comandos ativos.
  function releaseAll() {
    for (const code of [...pressedPhysical.keys()]) {
      releasePhysical(code);
    }
  }

  // Restaura as teclas originais no modo de digitação.
  function nativeTypingKey(code) {
    if (/^Key[A-Z]$/.test(code)) {
      return code.charCodeAt(3);
    }

    if (/^Digit[0-9]$/.test(code)) {
      return code.charCodeAt(5);
    }

    // Mantém Backspace como apagar texto.
    if (code === "Backspace") {
      return KEY.BACKSPACE;
    }

    return PUNCTUATION[code] ?? null;
  }

  // Intercepta eventos e aplica os controles personalizados.
  function handleKeyboard(event) {
    if (!ci || event.isComposing) return;

    const target = event.target;

    // Preserva os campos de formulário da aplicação.
    if (
      target instanceof Element &&
      target.closest(
        "input, textarea, select, [contenteditable]"
      )
    ) {
      return;
    }

    // Ctrl esquerdo ativa temporariamente o modo de digitação.
    if (event.code === "ControlLeft") {
      event.preventDefault();
      event.stopImmediatePropagation();

      if (event.type === "keydown" && !typingMode) {
        releaseAll();
        typingMode = true;
      } else if (event.type === "keyup" && typingMode) {
        releaseAll();
        typingMode = false;
      }

      return;
    }

    // Preserva atalhos especiais do navegador.
    if (event.altKey || event.metaKey) {
      if (event.type === "keyup") {
        releasePhysical(event.code);
      }

      return;
    }

    // Escolhe entre o layout personalizado e a digitação normal.
    const nativeCode = typingMode
      ? nativeTypingKey(event.code)
      : null;

    const keys = typingMode
      ? (
          nativeCode === null
            ? KEYBOARD_MAP[event.code]
            : [nativeCode]
        )
      : KEYBOARD_MAP[event.code];

    if (!keys) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    if (event.type === "keydown") {
      // Ignora repetições de uma tecla já pressionada.
      if (pressedPhysical.has(event.code)) {
        return;
      }

      pressedPhysical.set(event.code, keys);
      keys.forEach(pressVirtual);
    } else if (event.type === "keyup") {
      releasePhysical(event.code);
    }
  }

  // Inicializa o TES: Arena com o mesmo tipo de backend usado pelo Heyming.
  startButton.addEventListener("click", async () => {
    if (started || busy || !storageReady) return;
    if (typeof window.Dos !== "function") {
      status.textContent = "Biblioteca js-dos indisponível.";
      return;
    }

    started = true;
    updateSaveControls();
    renderer.disabled = true;
    capture.disabled = true;
    status.textContent = "Carregando TES: Arena...";

    try {
      releaseLock = await acquireSaveLock();
      // Verifica a presença do bundle antes de iniciar o player.
      const bundle = new URL("./private-game/arena.jsdos", document.baseURI);
      await checkBundle(bundle);

      player = window.Dos(container, {
        url: bundle.href,
        pathPrefix: `${runtimeBase}/emulators/`,
        backend: "dosboxX",
        backendLocked: true,
        workerThread: true,
        autoStart: true,
        renderAspect: "4/3",
        renderBackend: renderer.value,
        mouseCapture: capture.checked,
        imageRendering: "pixelated",
        opfsRoot: "cloudme-heyming-test",
        // Mantém o fluxo manual até validar a gravação automática no jogo real.
        autoSave: false,
        fsChanges,

        onEvent: (event, commandInterface) => {
          console.info("[Cloudme] evento js-dos:", event);
          if (event === "emu-ready") status.textContent = "Motor carregado. Iniciando Arena...";
          if (event === "ci-ready") {
            releaseAll();

            ci = commandInterface;
            clearTimeout(loadingTimer);
            status.textContent = "DOSBox-X iniciado.";
            fullscreenButton.disabled = false;
            updateDiagnostics();
          }
        },
      });
      loadingTimer = setTimeout(() => {
        if (!ci) status.textContent = "O jogo está demorando para iniciar. Aguarde o carregamento; se o player mostrar um erro, recarregue a página e tente novamente. Seus saves já gravados serão preservados.";
      }, 45000);
      if (ci) clearTimeout(loadingTimer);
      updateDiagnostics();
    } catch (error) {
      clearTimeout(loadingTimer);
      status.textContent = `Erro: ${error.message}`;
      console.error(error);

      renderer.disabled = false;
      capture.disabled = false;
      if (player) {
        // Uma instância parcialmente iniciada não deve disputar o save com outra.
        status.textContent += " Recarregue a página antes de tentar novamente.";
      } else {
        releaseLock?.();
        releaseLock = null;
        started = false;
      }
      updateSaveControls();
    }
  });

  fullscreenButton.addEventListener("click", () => {
    if (player) player.setFullScreen(true);
  });

  function updateDiagnostics() {
    let versions = "não informado";
    try { versions = player?.getVersion?.().join(" / ") ?? versions; } catch (error) { console.warn(error); }
    diagnostics.textContent = `DOSBox-X | ${renderer.value} | isolamento: ${window.crossOriginIsolated ? "ativo" : "inativo"} | runtime: ${runtimeBase ?? "pendente"} | versão: ${versions}`;
  }

  // Captura eventos antes do processamento padrão do js-dos.
  window.addEventListener("keydown", handleKeyboard, true);
  window.addEventListener("keyup", handleKeyboard, true);

  // Evita teclas presas quando o navegador perde o foco.
  window.addEventListener("blur", () => {
    releaseAll();
    typingMode = false;
  });

  // O carregamento assíncrono exibe erros em vez de deixar a página parada.
  try {
    status.textContent = "Preparando isolamento do navegador...";
    if (await prepareIsolation()) return;
    status.textContent = "Carregando biblioteca js-dos...";
    // Permite exportar/importar mesmo se a CDN estiver indisponível.
    try { await refreshSaveStatus(); }
    catch (error) {
      reportSave(`Armazenamento indisponível: ${error.message}. Recarregue para tentar novamente.`, true);
    }
    runtimeBase = await loadRuntime();
    updateDiagnostics();
    runtimeReady = true;
    updateSaveControls();
    status.textContent = window.crossOriginIsolated
      ? "Pronto para iniciar TES: Arena."
      : "Pronto para iniciar (sem isolamento; confira o diagnóstico).";
    if (!storageReady) status.textContent = "Inicialização bloqueada: armazenamento local indisponível. Verifique as permissões do navegador e recarregue sem excluir os dados do site.";
  } catch (error) {
    status.textContent = `Erro na inicialização: ${error.message}`;
    console.error(error);
  }
}

init();
