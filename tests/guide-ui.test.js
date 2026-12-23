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

describe('pharmacies', () => {
  const ph = (id, name, hours) => ({ id, name, hours, lat: 46.1, lon: 11.1, distanceM: 100, website: null, phone: '+39' });
  const open = async (over = {}) => {
    const s = setup({
      getLocation: vi.fn().mockResolvedValue({ lat: 46.14, lon: new Date(2026, 11, 21).getTimezoneOffset() * -0.25 }),
      fetchPlaces: vi.fn().mockResolvedValue([ph('1', 'closed one', 'Mo-Fr 14:00-15:00'), ph('2', 'no hours', null), ph('3', 'open one', 'Mo-Fr 08:00-20:00'), ph('4', 'all night', '24/7')]),
      countryFromLocation: vi.fn().mockResolvedValue({ code: 'IT', name: 'Italia' }),
      placeName: vi.fn().mockResolvedValue('Lavis\u060C Italia'),
      now: () => new Date(2026, 11, 21, 10, 0),
      ...over,
    });
    await flush();
    const sel = s.root.querySelector('#cat'); sel.value = 'pharmacy'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await flush(); await flush();
    return s;
  };
  const names = (root) => [...root.querySelectorAll('#places .place b')].map((b) => b.textContent);
  it('labels each pharmacy and filters to the open ones', async () => {
    const { root, deps } = await open();
    expect(root.querySelectorAll('.badge.closed')).toHaveLength(1);
    expect(root.querySelectorAll('.badge.unknown')).toHaveLength(1);
    root.querySelector('[data-act=open-now]').click();
    expect(names(root)).toEqual(['all night', 'open one', 'no hours']);
    root.querySelector('[data-act=open-now]').click();
    expect(names(root)).toHaveLength(4);
    expect(deps.fetchPlaces).toHaveBeenCalledTimes(2);
  });
  it('links the duty search in the country language', async () => {
    const { root, deps } = await open();
    expect(deps.placeName.mock.calls[0][2]).toBe('it');
    expect(root.querySelector('a.duty').getAttribute('href')).toBe('https://www.google.com/search?q=farmacia%20di%20turno%20Lavis');
  });
  it('no pharmacy bar for other categories', async () => {
    const { root } = setup(); await flush(); await flush();
    expect(root.querySelector('[data-act=open-now]')).toBeNull();
  });
});
