import { describe, it, expect, vi } from 'vitest';
import { mountGuide } from '../src/ui/guide.js';

const flush = () => new Promise((r) => setTimeout(r, 0));
function setup(over = {}) {
  const root = document.createElement('div');
  const deps = {
    getLocation: vi.fn().mockResolvedValue({ lat: 33.5, lon: -7.6 }),
    fetchPlaces: vi.fn().mockResolvedValue([
      { id: 'node/1', name: 'مسجد الحسن', lat: 33.5, lon: -7.6, distanceM: 300, website: 'javascript:alert(1)', phone: '+2125', hours: null },
    ]),
    countryFromLocation: vi.fn().mockResolvedValue({ code: 'MA', name: 'المغرب' }),
    emergencyFor: vi.fn().mockReturnValue({ police: '190', ambulance: '150', fire: '150', fallback: false }),
    ...over,
  };
  mountGuide(root, deps);
  return { root, deps };
}

describe('guide ui', () => {
  it('shows emergency numbers as tel links', async () => {
    const { root } = setup(); await flush(); await flush();
    expect(root.querySelector('a[href="tel:190"]')).not.toBeNull();
    expect(root.textContent).toContain('المغرب');
  });
  it('lists places with directions and blocks non-http website links', async () => {
    const { root, deps } = setup(); await flush(); await flush();
    expect(deps.fetchPlaces).toHaveBeenCalledWith('mosque', 33.5, -7.6, 3000);
    expect(root.textContent).toContain('مسجد الحسن');
    expect(root.querySelector('a[href^="https://www.google.com/maps/dir"]')).not.toBeNull();
    expect(root.querySelector('a[href^="javascript"]')).toBeNull();
  });
  it('changing category refetches', async () => {
    const { root, deps } = setup(); await flush(); await flush();
    const sel = root.querySelector('#cat'); sel.value = 'hospital'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    expect(deps.fetchPlaces).toHaveBeenLastCalledWith('hospital', 33.5, -7.6, 3000);
  });
  it('empty result and error messages', async () => {
    const a = setup({ fetchPlaces: vi.fn().mockResolvedValue([]) }); await flush(); await flush();
    expect(a.root.textContent).toContain('لا نتائج');
    const b = setup({ fetchPlaces: vi.fn().mockRejectedValue(new Error('تعذر جلب الأماكن. تحقق من الاتصال بالإنترنت.')) }); await flush(); await flush();
    expect(b.root.textContent).toContain('تعذر جلب الأماكن');
  });
  it('no location shows a message', async () => {
    const { root } = setup({ getLocation: vi.fn().mockRejectedValue(new Error('x')) }); await flush(); await flush();
    expect(root.textContent).toContain('تعذر تحديد موقعك');
  });
});
