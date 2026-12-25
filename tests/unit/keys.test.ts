import { describe, expect, it } from 'vitest';
import { bindable, bindKey, standardKeys, validKeys } from '../../src/input/keys';
import { STANDARD } from '../../src/input/gamepad';
import { bindPad, dpadSteers, spareDrift } from '../../src/input/types';
import { validate } from '../../src/save/storage';

describe('key bindings', () => {
  it('swaps a key that is already used', () => {
    const m = standardKeys();
    expect(bindKey(m, 'boost', 0, 'Space')).toBe('drift');
    expect(m.boost).toEqual(['Space', 'ShiftRight']);
    expect(m.drift).toEqual(['ShiftLeft', '']);
    expect(validKeys(m)).toEqual(m);
  });
  it('clears a second key and leaves no gap when a first key is taken', () => {
    const m = standardKeys();
    expect(bindKey(m, 'accelerate', 1, '')).toBeNull();
    expect(m.accelerate).toEqual(['KeyW', '']);
    expect(bindKey(m, 'drift', 1, 'KeyS')).toBe('brake');
    expect(m.brake).toEqual(['ArrowDown', '']);
  });
  it('refuses keys the browser or the menus need', () => {
    for (const k of ['Escape', 'Tab', 'F5', 'F11', 'ControlLeft', 'AltRight', 'MetaLeft', 'Backspace', '']) expect(bindable(k), k).toBe(false);
    for (const k of ['KeyQ', 'Digit1', 'Numpad8', 'Enter', 'Space', 'ShiftLeft', 'Semicolon']) expect(bindable(k), k).toBe(true);
  });
  it('keeps a good saved layout and replaces a broken or missing one', () => {
    const keys = standardKeys();
    bindKey(keys, 'camera', 0, 'KeyQ');
    expect(validate({ version: 1, keys }).keys).toEqual(keys);
    const twice = { ...standardKeys(), boost: ['Space', ''] };
    for (const bad of [undefined, null, 5, {}, twice, { ...keys, drift: ['Escape', ''] }]) expect(validate({ version: 1, keys: bad }).keys).toEqual(standardKeys());
  });
});

describe('controller bindings', () => {
  it('swaps buttons, and frees RB and the D-pad when they are given another job', () => {
    const m = structuredClone(STANDARD);
    expect(spareDrift(m) && dpadSteers(m)).toBe(true);
    expect(bindPad(m, 'boost', { type: 'button', index: 0 })).toBe('drift');
    expect(m.drift).toEqual({ type: 'button', index: 2 });
    expect(bindPad(m, 'camera', { type: 'button', index: 5 })).toBeNull();
    expect(spareDrift(m)).toBe(false);
    bindPad(m, 'lookBack', { type: 'button', index: 14 });
    expect(dpadSteers(m)).toBe(false);
  });
});
