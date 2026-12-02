import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source = await readFile(new URL('../assets/js/keyboard-controls.js', import.meta.url));
const {createKeyboardControls} = await import(`data:text/javascript;base64,${source.toString('base64')}`);
function setup() {
  const sent = [], modes = [];
  const keyboard = createKeyboardControls({getInterface: () => ({sendKeyEvent: (...args) => sent.push(args)}), onModeChange: mode => modes.push(mode)});
  function event(code, type = 'keydown', options = {}) {
    let consumed = false;
    keyboard.handleKeyboard({code, type, repeat:false, preventDefault() {consumed = true;}, stopImmediatePropagation() {}, ...options});
    return consumed;
  }
  const tap = code => { event(code); event(code, 'keyup'); };
  return {keyboard, sent, modes, event, tap};
}
test('modo jogo mantém W, A e Backspace personalizados', () => {
  const {tap, sent} = setup();
  tap('KeyW'); tap('KeyA'); tap('Backspace');
  assert.deepEqual(sent, [[265,true],[265,false],[341,true],[263,true],[263,false],[341,false],[256,true],[256,false]]);
});
test('F9 ativa digitação até a próxima alternância', () => {
  const {tap, sent, keyboard} = setup();
  tap('F9'); assert.equal(keyboard.isTyping(), true);
  tap('KeyW'); tap('KeyA'); tap('Space'); tap('Backspace'); tap('Digit2');
  tap('F9'); assert.equal(keyboard.isTyping(), false); tap('KeyW');
  assert.deepEqual(sent, [[87,true],[87,false],[65,true],[65,false],[32,true],[32,false],[259,true],[259,false],[50,true],[50,false],[265,true],[265,false]]);
});
test('repetições de F9 não alternam o modo nem chegam ao emulador', () => {
  const {event, keyboard, sent} = setup();
  assert.equal(event('F9'), true); assert.equal(event('F9','keydown',{repeat:true}),true); assert.equal(event('F9','keyup'),true);
  assert.equal(keyboard.isTyping(), true); assert.deepEqual(sent, []);
});
test('troca de modo libera a tecla antes de alterar o mapeamento', () => {
  const {event,tap,sent} = setup();
  event('KeyW'); tap('F9'); event('KeyW','keydown',{repeat:true}); event('KeyW','keyup'); tap('KeyW');
  assert.deepEqual(sent, [[265,true],[265,false],[87,true],[87,false]]);
});
test('perder foco libera teclas sem apagar o modo de digitação escolhido', () => {
  const {event,tap,sent,keyboard} = setup();
  tap('F9'); event('KeyA'); keyboard.resetKeys(); assert.equal(keyboard.isTyping(),true); tap('KeyW');
  assert.deepEqual(sent, [[65,true],[65,false],[87,true],[87,false]]);
});
test('Ctrl esquerdo continua como alternativa temporária', () => {
  const {event,tap,keyboard,sent} = setup();
  event('ControlLeft'); tap('KeyW'); event('ControlLeft','keyup'); assert.equal(keyboard.isTyping(),false); tap('KeyW');
  assert.deepEqual(sent, [[87,true],[87,false],[265,true],[265,false]]);
});
test('botão alterna modo e não interfere com F6/F7 ou campos de formulário', () => {
  const {keyboard,event,sent,modes} = setup(); keyboard.toggleMode(); assert.equal(keyboard.isTyping(),true);
  assert.equal(event('F6'),false); assert.equal(event('F7'),false);
  assert.equal(event('KeyW','keydown',{target:{closest:()=>({})}}),false);
  keyboard.toggleMode(); assert.deepEqual(modes,[true,false]); assert.deepEqual(sent,[]);
});
test('keyup de tecla interceptada é liberado mesmo após mudar foco', () => {
  const {event,sent} = setup(); event('KeyW'); event('KeyW','keyup',{target:{closest:()=>({})}});
  assert.deepEqual(sent,[[265,true],[265,false]]);
});
