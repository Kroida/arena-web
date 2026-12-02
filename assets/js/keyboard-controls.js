// Alterna entre os controles personalizados e a digitação sem manter Ctrl pressionado.
export function createKeyboardControls({ getInterface, onModeChange = () => {} }) {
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

  let typingMode = false;
  let temporaryTyping = false;
  const pressedPhysical = new Map();
  const pressedVirtual = new Map();
  const blockedUntilRelease = new Set();

  const isTyping = () => typingMode || temporaryTyping;

  function pressVirtual(keyCode) {
    const count = pressedVirtual.get(keyCode) ?? 0;
    if (count === 0) getInterface()?.sendKeyEvent(keyCode, true);
    pressedVirtual.set(keyCode, count + 1);
  }

  function releaseVirtual(keyCode) {
    const count = pressedVirtual.get(keyCode) ?? 0;
    if (count <= 1) {
      if (count === 1) getInterface()?.sendKeyEvent(keyCode, false);
      pressedVirtual.delete(keyCode);
    } else {
      pressedVirtual.set(keyCode, count - 1);
    }
  }

  function releasePhysical(code) {
    const keys = pressedPhysical.get(code);
    if (!keys) return;
    for (const key of [...keys].reverse()) releaseVirtual(key);
    pressedPhysical.delete(code);
  }

  function releaseAll() {
    for (const code of [...pressedPhysical.keys()]) releasePhysical(code);
  }

  // Não reaproveita teclas mantidas pressionadas durante a troca de modo.
  function changeMode(update) {
    const before = isTyping();
    update();
    if (before !== isTyping()) {
      for (const code of pressedPhysical.keys()) blockedUntilRelease.add(code);
      releaseAll();
    }
    onModeChange(isTyping());
  }

  function toggleMode() {
    if (!getInterface()) return;
    changeMode(() => {
      typingMode = !isTyping();
      temporaryTyping = false;
    });
  }

  function resetKeys() {
    releaseAll();
    blockedUntilRelease.clear();
    temporaryTyping = false;
    onModeChange(isTyping());
  }

  function nativeTypingKey(code) {
    if (/^Key[A-Z]$/.test(code)) return code.charCodeAt(3);
    if (/^Digit[0-9]$/.test(code)) return code.charCodeAt(5);
    if (code === "Backspace") return KEY.BACKSPACE;
    return PUNCTUATION[code] ?? null;
  }

  function consume(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function handleKeyboard(event) {
    if (!getInterface()) return;
    const {code, type} = event;
    const down = type === "keydown";
    const up = type === "keyup";
    if (!down && !up) return;

    // Libera teclas já interceptadas mesmo se o foco mudou durante a pressão.
    if (blockedUntilRelease.has(code)) {
      consume(event);
      if (up) blockedUntilRelease.delete(code);
      return;
    }
    if (up && pressedPhysical.has(code)) {
      consume(event);
      releasePhysical(code);
      return;
    }
    if (up && code === "ControlLeft" && temporaryTyping) {
      consume(event);
      changeMode(() => { temporaryTyping = false; });
      return;
    }
    if (event.isComposing || event.target?.closest?.("input, textarea, select, [contenteditable]")) return;
    if (event.altKey || event.metaKey) return;

    // F9 é reservado à interface; não chega ao DOSBox-X.
    if (code === "F9") {
      consume(event);
      if (down && !event.repeat) toggleMode();
      return;
    }

    // Mantém o atalho antigo como alternativa, sem exigir que seja usado.
    if (code === "ControlLeft") {
      consume(event);
      if (down && !event.repeat && !typingMode && !temporaryTyping) {
        changeMode(() => { temporaryTyping = true; });
      }
      return;
    }

    const nativeCode = isTyping() ? nativeTypingKey(code) : null;
    const keys = nativeCode === null ? KEYBOARD_MAP[code] : [nativeCode];
    if (!keys) return;
    consume(event);
    if (down && !event.repeat && !pressedPhysical.has(code)) {
      pressedPhysical.set(code, keys);
      keys.forEach(pressVirtual);
    }
  }

  return { handleKeyboard, toggleMode, resetKeys, isTyping };
}
