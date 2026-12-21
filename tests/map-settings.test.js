import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountMapSettings } from '../src/ui/map-settings.js';
import { getSettings, setSetting } from '../src/lib/settings.js';

const change = (el, value) => { if (value !== undefined) el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); };

describe('map settings screen', () => {
  beforeEach(() => localStorage.clear());
  function setup() {
    const root = document.createElement('div');
    const onChange = vi.fn(); const onBack = vi.fn();
    mountMapSettings(root, { getSettings, setSetting, onChange, onBack });
    return { root, onChange, onBack };
  }
  it('has sensible defaults', () => {
    expect(getSettings()).toMatchObject({ mapBase: 'osm', mapZoom: 11, mapRadar: false, mapSea: false, mapCat: '', mapRadius: 4000, mapMaxPlaces: 60, mapClickWeather: true });
  });
  it('saves numeric and text choices', () => {
    const { root, onChange } = setup();
    change(root.querySelector('[data-set=mapBase]'), 'sat');
    change(root.querySelector('[data-set=mapZoom]'), '13');
    change(root.querySelector('[data-set=mapRadius]'), '8000');
    change(root.querySelector('[data-set=mapMaxPlaces]'), '20');
    change(root.querySelector('[data-set=mapCat]'), root.querySelector('[data-set=mapCat]').options[1].value);
    const s = getSettings();
    expect(s).toMatchObject({ mapBase: 'sat', mapZoom: 13, mapRadius: 8000, mapMaxPlaces: 20 });
    expect(s.mapCat).not.toBe('');
    expect(onChange).toHaveBeenCalledWith('mapZoom');
  });
  it('switches overlays and click-weather', () => {
    const { root } = setup();
    for (const k of ['mapRadar', 'mapSea', 'mapClickWeather']) {
      const b = root.querySelector(`[data-bool=${k}]`);
      b.checked = !b.checked; change(b);
    }
    expect(getSettings()).toMatchObject({ mapRadar: true, mapSea: true, mapClickWeather: false });
  });
  it('back button calls onBack', () => {
    const { root, onBack } = setup();
    root.querySelector('[data-act=back]').click();
    expect(onBack).toHaveBeenCalled();
  });
});
