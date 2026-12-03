
"use strict";

import { SAVE_KEY, readSave, writeSave, deleteSave, makeBackup, parseBackup, acquireSaveLock } from "./save-manager.js";
import { checkBundle } from "./startup-checks.js";
import { createKeyboardControls } from "./keyboard-controls.js";
import { inspectSaveSlots, removeSaveSlots } from "./save-slots.js";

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
  const emulatorFeedback = document.querySelector("#emulator-feedback");
  const appStateLabel = document.querySelector("#app-state-label");
  const storageFeedback = document.querySelector("#storage-feedback");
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
  const saveSlot = document.querySelector("#save-slot");
  const deleteSlotButton = document.querySelector("#delete-slot");
  const deleteAllButton = document.querySelector("#delete-all-slots");
  const deleteHint = document.querySelector("#delete-save-hint");
  const deleteConfirmation = document.querySelector("#delete-save-confirmation");
  const deleteWarning = document.querySelector("#delete-save-warning");
  const confirmDeleteButton = document.querySelector("#confirm-delete-save");
  const cancelDeleteButton = document.querySelector("#cancel-delete-save");
  let slotsReady = false;
  let hasSlotFiles = false;
  let slotSnapshot = null;
  let pendingDelete = null;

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
    const canDelete = storageReady && slotsReady && !started && !busy && !!navigator.locks;
    saveSlot.disabled = !canDelete || saveSlot.options.length <= 1;
    deleteSlotButton.disabled = !canDelete || saveSlot.value === "";
    deleteAllButton.disabled = !canDelete || !hasSlotFiles;
    confirmDeleteButton.disabled = !canDelete || pendingDelete === null;
    cancelDeleteButton.disabled = busy;
    if (started) deleteHint.textContent = "Recarregue a página antes de excluir saves. Grave pelo disquete antes de fechar o jogo.";

  }

  // Atualiza apenas os indicadores visuais; não interfere no emulador.
  function reportEmulator(state, label, message) {
    emulatorFeedback.dataset.state = state;
    appStateLabel.textContent = label;
    status.textContent = message;
  }

  function reportSave(message, error = false, state = "neutral") {
    saveStatus.textContent = message;
    saveStatus.dataset.error = String(error);
    storageFeedback.dataset.state = error ? "error" : state;
  }

  // Lista apenas os slots já persistidos no navegador.
  async function refreshSlots(data) {
    slotsReady = false;
    hasSlotFiles = false;
    slotSnapshot = null;
    pendingDelete = null;
    deleteConfirmation.hidden = true;
    saveSlot.replaceChildren(new Option("Selecione um save", ""));
    try {
      const { slots, hasFiles } = await inspectSaveSlots(data);
      hasSlotFiles = hasFiles;
      for (const { slot, name } of slots) saveSlot.add(new Option(`${slot + 1} — ${name}`, String(slot)));
      if (!slots.length) saveSlot.options[0].text = "Nenhum save disponível";
      slotSnapshot = data;
      slotsReady = true;
      deleteHint.textContent = navigator.locks ? "Disponível antes de iniciar o jogo." : "Exclusão indisponível: o navegador não suporta o bloqueio entre abas.";
    } catch (error) {
      deleteHint.textContent = `Não foi possível listar os saves: ${error.message}`;
    }
    updateSaveControls();
  }

  function cancelDeletion() {
    pendingDelete = null;
    deleteConfirmation.hidden = true;
    updateSaveControls();
  }

  function requestDeletion(all) {
    if (started || busy || !slotsReady || !navigator.locks) return;
    if (all ? !hasSlotFiles : saveSlot.value === "") return;
    pendingDelete = { slot: all ? null : Number(saveSlot.value), snapshot: slotSnapshot };
    deleteWarning.textContent = all
      ? "Tem certeza de que deseja excluir todos os saves? Esta ação não pode ser desfeita sem um backup."
      : `Tem certeza de que deseja excluir o save ${saveSlot.selectedOptions[0].text}? Esta ação não pode ser desfeita sem um backup.`;
    deleteConfirmation.hidden = false;
    updateSaveControls();
  }

  saveSlot.addEventListener("change", cancelDeletion);
  deleteSlotButton.addEventListener("click", () => requestDeletion(false));
  deleteAllButton.addEventListener("click", () => requestDeletion(true));
  cancelDeleteButton.addEventListener("click", cancelDeletion);
  confirmDeleteButton.addEventListener("click", async () => {
    if (started || busy || !pendingDelete || !slotsReady || !navigator.locks) return;
    const request = pendingDelete;
    busy = true;
    updateSaveControls();
    let unlock;
    try {
      unlock = await acquireSaveLock();
      const current = await readSave();
      // Se outra aba alterou os saves, exige uma nova seleção e confirmação.
      if (!current || !request.snapshot || current.length !== request.snapshot.length || !current.every((byte, i) => byte === request.snapshot[i])) {
        hasSave = current !== null;
        await refreshSlots(current);
        throw new Error("Os saves mudaram. Selecione e confirme novamente.");
      }
      const updated = await removeSaveSlots(current, request.slot);
      await writeSave(SAVE_KEY, updated);
      hasSave = true;
      await refreshSlots(updated);
      reportSave(request.slot === null ? "Todos os saves foram excluídos." : "Save selecionado excluído.", false, "success");
    } catch (error) {
      reportSave(`Exclusão não realizada: ${error.message}`, true);
    } finally {
      unlock?.();
      busy = false;
      cancelDeletion();
    }
  });

  async function refreshSaveStatus() {
    const data = await readSave();
    hasSave = data !== null;
    storageReady = true;
    await refreshSlots(data);
    reportSave(hasSave ? "Save local disponível. Será restaurado ao iniciar." : "Nenhum save local adicional. Salve no jogo e clique no disquete.", false, hasSave ? "success" : "neutral");
    updateSaveControls();
  }

  // O player chama estes callbacks ao restaurar, gravar ou excluir o delta.
  const fsChanges = {
    local: true,
    urlToKey: async () => SAVE_KEY,
    pull: async key => {
      try {
        const data = await readSave(key);
        reportSave(data ? "Save local lido pelo emulador. Use Load Game no Arena." : "Nenhum save local adicional.", false, data ? "success" : "neutral");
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
        reportSave(`Save local gravado às ${new Date().toLocaleTimeString("pt-BR")}.`, false, "success");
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
        if (!started) await refreshSlots(null);
        reportSave("Save local excluído.", false, "success");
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
      reportSave("Backup gerado a partir do último save local gravado.", false, "success");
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
      await refreshSlots(data);
      reportSave("Backup importado. Inicie o Arena e escolha Load Game.", false, "success");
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
      reportSave(granted ? "Armazenamento persistente autorizado. Mantenha backups." : "O navegador não concedeu retenção persistente. Mantenha backups.", false, granted ? "success" : "warning");
    } catch (error) {
      reportSave(`Não foi possível solicitar retenção: ${error.message}`, true);
    }
  });

  let ci = null;
  const keyboardButton = document.querySelector("#keyboard-mode");
  const keyboard = createKeyboardControls({
    getInterface: () => ci,
    onModeChange: typing => {
      if (!keyboardButton) return;
      keyboardButton.textContent = typing ? "Teclado: digitação (F9)" : "Teclado: jogo (F9)";
      keyboardButton.setAttribute("aria-pressed", String(typing));
    },
  });
  keyboardButton?.addEventListener("click", () => {
    keyboard.toggleMode();
    keyboardButton.blur();
  });

  // Inicializa o TES: Arena com o mesmo tipo de backend usado pelo Heyming.
  startButton.addEventListener("click", async () => {
    if (started || busy || !storageReady) return;
    if (typeof window.Dos !== "function") {
      reportEmulator("error", "Falha no carregamento", "Biblioteca js-dos indisponível.");
      return;
    }

    started = true;
    cancelDeletion();
    updateSaveControls();
    renderer.disabled = true;
    capture.disabled = true;
    reportEmulator("loading", "Carregando TES: Arena...", "Inicializando o emulador. Aguarde.");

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
          if (event === "emu-ready") reportEmulator("loading", "Carregando TES: Arena...", "Motor carregado. Iniciando Arena...");
          if (event === "ci-ready") {
            keyboard.resetKeys();

            ci = commandInterface;
            if (keyboardButton) keyboardButton.disabled = false;
            clearTimeout(loadingTimer);
            reportEmulator("success", "Emulador em execução", "DOSBox-X iniciado.");
            fullscreenButton.disabled = false;
            updateDiagnostics();
          }
        },
      });
      loadingTimer = setTimeout(() => {
        if (!ci) reportEmulator("warning", "Carregamento demorado", "O jogo está demorando para iniciar. Aguarde o carregamento; se o player mostrar um erro, recarregue a página e tente novamente. Seus saves já gravados serão preservados.");
      }, 45000);
      if (ci) clearTimeout(loadingTimer);
      updateDiagnostics();
    } catch (error) {
      clearTimeout(loadingTimer);
      reportEmulator("error", "Falha no carregamento", `Erro: ${error.message}`);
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
        await refreshSlots(slotSnapshot);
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

  // Abre o modal sem deixar teclas do jogo presas.
  const controlsDialog = document.querySelector("#controls-dialog");
  document.querySelector("#open-controls")?.addEventListener("click", () => {
    if (!controlsDialog || controlsDialog.open) return;
    keyboard.resetKeys();
    controlsDialog.showModal();
  });

  const modeNotice = document.querySelector("#keyboard-mode-notice");
  let modeNoticeTimer;

  // Mostra o aviso na camada superior, inclusive quando o player está em tela cheia.
  function showKeyboardModeNotice(typing) {
    if (!modeNotice) return;
    clearTimeout(modeNoticeTimer);
    if (typeof modeNotice.hidePopover === "function") modeNotice.hidePopover();
    // Fallback para navegadores sem suporte a popover.
    if (typeof modeNotice.showPopover !== "function") {
      (document.fullscreenElement || document.body).append(modeNotice);
    }
    modeNotice.textContent = typing
      ? "Modo digitação ativado — pressione F9 para voltar ao jogo."
      : "Modo jogo ativado — pressione F9 para digitar.";
    modeNotice.hidden = false;
    if (typeof modeNotice.showPopover === "function") modeNotice.showPopover();
    modeNoticeTimer = setTimeout(() => {
      if (typeof modeNotice.hidePopover === "function") modeNotice.hidePopover();
      modeNotice.hidden = true;
    }, 2000);
  }

  // Mantém as teclas do modal fora do emulador, sem bloquear os comandos nativos do diálogo.
  function handlePageKeyboard(event) {
    if (controlsDialog?.open) {
      event.stopImmediatePropagation();
      return;
    }
    const wasTyping = keyboard.isTyping();
    keyboard.handleKeyboard(event);
    if (event.code === "F9" && event.type === "keydown" && !event.repeat && wasTyping !== keyboard.isTyping()) {
      showKeyboardModeNotice(keyboard.isTyping());
    }
  }
  window.addEventListener("keydown", handlePageKeyboard, true);
  window.addEventListener("keyup", handlePageKeyboard, true);

  // Evita teclas presas quando o navegador perde o foco.
  window.addEventListener("blur", keyboard.resetKeys);

  // O carregamento assíncrono exibe erros em vez de deixar a página parada.
  try {
    reportEmulator("loading", "Preparando emulador", "Preparando isolamento do navegador...");
    if (await prepareIsolation()) return;
    reportEmulator("loading", "Preparando emulador", "Carregando biblioteca js-dos...");
    // Permite exportar/importar mesmo se a CDN estiver indisponível.
    try { await refreshSaveStatus(); }
    catch (error) {
      reportSave(`Armazenamento indisponível: ${error.message}. Recarregue para tentar novamente.`, true);
    }
    runtimeBase = await loadRuntime();
    updateDiagnostics();
    runtimeReady = true;
    updateSaveControls();
    reportEmulator(window.crossOriginIsolated ? "success" : "warning", "Pronto para iniciar",
      window.crossOriginIsolated ? "O emulador está disponível." : "Pronto para iniciar (sem isolamento; confira o diagnóstico).");
    if (!storageReady) reportEmulator("error", "Inicialização bloqueada", "Inicialização bloqueada: armazenamento local indisponível. Verifique as permissões do navegador e recarregue sem excluir os dados do site.");
  } catch (error) {
    reportEmulator("error", "Falha no carregamento", `Erro na inicialização: ${error.message}`);
    console.error(error);
  }
}

init();
