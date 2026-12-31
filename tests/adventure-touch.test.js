import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { setViewAspect } from '../src/config/gameConfig.js';
import { TOUCH_ARROWS, TOUCH_BUTTONS, TOUCH_CONTROLS, TOUCH_HUD, TOUCH_ICONS, touchIcon } from '../src/data/adventure/touchButtons.js';
import { TUTORIAL_TIPS } from '../src/data/adventure/tutorial.js';
import { InputController } from '../src/input/InputController.js';
import { TouchFingers, nearestButton } from '../src/systems/adventure/touchFingers.js';
import { TouchMode } from '../src/systems/adventure/touchMode.js';
import { HudCorner, cornerPlace } from '../src/ui/hudCorner.js';
import { toGame } from '../src/ui/screenInsets.js';

const ids = TOUCH_BUTTONS.map((b) => b.id);
const pad = (onPress) => new TouchFingers({ slides: TOUCH_ARROWS, onPress });

describe('the fingers on the touch buttons', () => {
  it('hold several buttons at once: he runs, jumps and shoots together', () => {
    const presses = [];
    const fingers = pad((b) => presses.push(b));
    fingers.down(1, 'right');
    fingers.down(2, 'jump');
    fingers.down(3, 'fire');
    fingers.settle();
    for (const button of ['right', 'jump', 'fire']) expect(fingers.held(button)).toBe(true);
    fingers.up(2);
    expect(fingers.held('jump')).toBe(false);
    expect(fingers.held('right')).toBe(true);
    expect(presses).toEqual(['right', 'jump', 'fire']);
  });

  it('slide from one arrow to another without lifting, but not off the other buttons', () => {
    const fingers = pad();
    fingers.down(1, 'left');
    fingers.slide(1, 'right');
    fingers.settle();
    expect(fingers.held('left')).toBe(false);
    expect(fingers.held('right')).toBe(true);
    fingers.down(2, 'jump');
    fingers.slide(2, 'left');
    expect(fingers.held('jump')).toBe(true);
  });

  it('count a tap shorter than a frame, once', () => {
    const fingers = pad();
    fingers.down(1, 'fire');
    fingers.up(1);
    expect(fingers.held('fire') && fingers.tapped('fire')).toBe(true);
    fingers.settle();
    expect(fingers.held('fire') || fingers.tapped('fire')).toBe(false);
  });

  it('all let go when the game pauses', () => {
    const fingers = pad();
    fingers.down(1, 'right');
    fingers.release();
    expect(fingers.held('right')).toBe(false);
  });

  it('lose one the phone says is no longer there, though it never said it lifted', () => {
    const fingers = pad();
    fingers.down(7, 'fire');
    fingers.down(8, 'right');
    fingers.settle();
    fingers.keep([8]);
    expect(fingers.held('fire')).toBe(false);
    expect(fingers.held('right')).toBe(true);
    fingers.keep([]);
    expect(fingers.held('right')).toBe(false);
  });

  it('find the arrow nearest to a finger', () => {
    const spots = [{ button: 'left', x: 30, y: 50 }, { button: 'right', x: 130, y: 50 }, { button: 'down', x: 80, y: 110 }];
    expect(nearestButton(spots, 60, 40)).toBe('left');
    expect(nearestButton(spots, 200, 60)).toBe('right');
    expect(nearestButton(spots, 80, 140)).toBe('down');
  });
});

describe('the pad on the page', () => {
  // A stand-in for the page: each element keeps its listeners, and a touch goes to the window first, then the pad.
  const page = () => {
    const element = () => {
      const on = {}, classes = new Set();
      return {
        on, dataset: {}, style: {}, children: [], setAttribute() {}, append() {}, remove() {},
        addEventListener: (type, handle) => { (on[type] ??= []).push(handle); },
        classList: { toggle: (c, yes) => (yes ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) },
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 60, height: 60 }),
        closest() { return this.dataset.button ? this : null; },
      };
    };
    const win = element();
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', { ...element(), createElement: element, body: element() });
    return win;
  };
  const send = (win, root, type, touches, changedTouches) => {
    const event = { type, touches, changedTouches, preventDefault() {}, stopPropagation() {} };
    for (const target of [win, root].filter(Boolean)) for (const handle of target.on[type] ?? []) handle(event);
  };

  it('stops the gun when the finger lifts, even if the pad itself is never told', async () => {
    const win = page();
    const { AdventureTouchPad } = await import('../src/ui/AdventureTouchPad.js');
    const { touchMode } = await import('../src/systems/adventure/touchMode.js');
    touchMode.used('touch');
    const it = new AdventureTouchPad({ onPress() {} });
    const finger = (identifier, id) => ({ identifier, target: it.buttons[id], clientX: 0, clientY: 0 });
    const fire = finger(1, 'fire');
    send(win, it.root, 'touchstart', [fire], [fire]);
    it.settle();
    it.update({ playing: true, ladder: false, shooting: true, sidi: null });
    send(win, it.root, 'touchstart', [fire], [fire]);
    it.settle();
    it.update({ playing: true, ladder: false, shooting: false, sidi: null }); // out of rounds: its picture changes under the finger
    expect(it.held('fire')).toBe(true);
    send(win, null, 'touchend', [], [fire]); // only the window hears
    expect(it.held('fire')).toBe(false);
    // And one never told of at all: the next touch, anywhere, lets it go.
    send(win, it.root, 'touchstart', [fire], [fire]);
    const jump = finger(2, 'jump');
    send(win, it.root, 'touchstart', [jump], [jump]);
    it.settle();
    expect(it.held('fire')).toBe(false);
    expect(it.held('jump')).toBe(true);
    touchMode.used('key');
    vi.unstubAllGlobals();
  });
});

describe('playing by touch or by keys', () => {
  it('follows what the player uses, and tells of each change once', () => {
    const mode = new TouchMode(), heard = [];
    const stop = mode.onChange((on) => heard.push(on));
    for (const what of ['key', 'touch', 'touch', 'key']) mode.used(what);
    expect(heard).toEqual([true, false]);
    stop();
    mode.used('touch');
    expect(heard).toHaveLength(2);
    expect(new TouchMode({ coarse: true }).on).toBe(true);
    const forced = new TouchMode({ forced: true });
    forced.used('key');
    expect(forced.on).toBe(true);
  });

  it('steers by the arrows held, and leaves the rest of the screen no button', () => {
    const handlers = {}, held = new Set(), did = [];
    const touch = { on: true, held: (b) => held.has(b) };
    const controls = new InputController({ time: { now: 0 }, input: { on: (e, h) => { handlers[e] = h; }, keyboard: null } }, {
      onJump: () => did.push('jump'), onSlide: () => did.push('slide'), onPause() {}, touch, onTap: () => did.push('tap'),
    });
    held.add('right');
    expect(controls.steer).toBe(1);
    held.add('left');
    expect(controls.steer).toBe(0);
    handlers.pointerdown({ id: 1, y: 10 }, []);
    handlers.pointerup({ id: 1, y: 10 });
    controls.update(900);
    expect(did).toEqual(['tap']);
    touch.on = false; // with a mouse, as it always was
    handlers.pointerdown({ id: 1, y: 10 }, []);
    handlers.pointerup({ id: 1, y: 10 });
    expect(did).toEqual(['tap', 'jump']);
  });
});

describe('the touch buttons', () => {
  it('each have a picture and a place', () => {
    const css = readFileSync('src/ui/adventure-touch.css', 'utf8');
    for (const { id, icon } of TOUCH_BUTTONS) {
      expect(css, id).toContain(`.touch-${id} {`);
      if (icon) expect(TOUCH_ICONS[icon], id).toBeDefined();
    }
    expect(touchIcon('jump')).toContain('<svg');
    for (const { icons = [], words } of TOUCH_CONTROLS) {
      expect(icons.length || words).toBeTruthy();
      for (const icon of icons) expect(TOUCH_ICONS[icon]).toBeDefined();
    }
  });

  it('are taught by the same tips as the keys, with no key named', () => {
    for (const { id, touch } of TUTORIAL_TIPS) {
      for (const button of touch.buttons) expect([...ids, 'swap'], id).toContain(button);
      expect(touch.say, id).not.toMatch(/\b(X|Q|E|Shift|Space|key|keys)\b/);
    }
  });
});

describe('the screen\'s corner', () => {
  it('stays as it was on a computer, and is clear of the notch and bigger by touch', () => {
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    expect(cornerPlace(none, false)).toEqual({ x: 0, y: 0, s: 1 });
    expect(cornerPlace({ ...none, left: 90 }, true)).toEqual({ x: 90, y: 0, s: TOUCH_HUD.scale });
    vi.stubGlobal('document', undefined);
    const corner = new HudCorner();
    const icon = { x: 34, y: 36, scaleX: 0.75, setPosition(x, y) { Object.assign(this, { x, y }); return this; }, setScale(s) { this.scaleX = s; return this; } };
    corner.add(icon);
    expect([icon.x, icon.y, icon.scaleX]).toEqual([34, 36, 0.75]);
    corner.at = { x: 100, y: 0, s: 1.25 };
    corner.place(icon);
    corner.place(icon); // again: it doesn't grow
    expect([icon.x, icon.y, icon.scaleX]).toEqual([142.5, 45, 0.9375]);
    vi.unstubAllGlobals();
  });

  it('measures the notch in the game\'s pixels', () => {
    setViewAspect(844 / 390); // an iPhone on its side: 720 px of game on 390 of page
    expect(toGame({ left: 47 }, 844).left).toBe(87);
    setViewAspect(16 / 9);
  });
});

describe('the app on a phone\'s home screen', () => {
  it('has its name, its icons, and opens on its side', () => {
    const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
    expect(manifest).toMatchObject({ name: 'Adventure Paws', orientation: 'landscape', start_url: './' });
    for (const { src, sizes } of manifest.icons) expect(readFileSync(`public/${src}`).readUInt32BE(16)).toBe(Number(sizes.split('x')[0]));
  });
});
