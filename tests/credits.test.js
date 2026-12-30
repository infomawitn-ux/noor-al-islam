import { describe, it, expect, beforeEach } from 'vitest';
import { CREDITS } from '../src/lib/credits.js';
import { mountSettings } from '../src/ui/settings.js';
import { getSettings, setSetting, setAdhan } from '../src/lib/settings.js';

describe('in-app credits', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; });
  const mount = () => {
    const root = document.createElement('div'); document.body.appendChild(root);
    mountSettings(root, { getSettings, setSetting, setAdhan, onChange() {}, notif: null, searchCity: async () => [], saveLocation() {}, useGps: async () => null, getLabel: () => '', version: '1.0.0' });
    return root;
  };
  it('names every source whose licence asks for a credit, with its licence and a link', () => {
    const root = mount();
    const text = root.querySelector('.credits').textContent;
    for (const n of ['Tanzil', 'islamic.network', 'Open-Meteo', 'OpenStreetMap', 'Open Food Facts', 'CC BY 3.0', 'ODbL', 'إيهاب']) expect(text).toContain(n);
    expect(root.querySelectorAll('.credits a')).toHaveLength(CREDITS.filter((c) => c.url).length);
    root.querySelectorAll('.credits a').forEach((a) => expect(a.href).toMatch(/^https:\/\//));
  });
  it('every entry has a label and a name, and its link is https', () => {
    for (const c of CREDITS) { expect(c.label && c.name).toBeTruthy(); if (c.url) expect(c.url).toMatch(/^https:\/\//); }
  });
});
