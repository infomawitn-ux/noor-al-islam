import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { hijriOf, hijriMonthStart, shiftHijri, monthModel, weekdayNames } from '../src/lib/calendar.js';
import { mountCalendar } from '../src/ui/calendar.js';
import { mountDashboard } from '../src/ui/dashboard.js';
import { liveVideoId, embedUrl, LIVE_DEFAULT_ID, LIVE_PAGE } from '../src/lib/live.js';
import { setSetting } from '../src/lib/settings.js';

describe('calendar maths', () => {
  it('converts to Hijri (Umm al-Qura)', () => {
    expect(hijriOf(new Date(2026, 2, 20))).toMatchObject({ y: 1447, m: 10 }); // 1 Shawwal 1447 ~ 20 Mar 2026
    const h = hijriOf(new Date(2026, 11, 21));
    expect(h.y).toBe(1448);
    expect(h.m).toBe(7);
  });
  it('day correction shifts the Hijri date', () => {
    const d = new Date(2026, 11, 21);
    expect(hijriOf(d, 1).d).toBe(hijriOf(new Date(2026, 11, 22)).d);
  });
  it('month start and month shifting land on day 1', () => {
    const d = new Date(2026, 11, 21);
    const s = hijriMonthStart(d);
    expect(hijriOf(s).d).toBe(1);
    const n = shiftHijri(s, 0, 1); const p = shiftHijri(s, 0, -1);
    expect(hijriOf(n).d).toBe(1); expect(hijriOf(p).d).toBe(1);
    expect(hijriOf(n).m).toBe(hijriOf(s).m % 12 + 1);
    expect(hijriOf(shiftHijri(s, 0, 12)).d).toBe(1);
    expect(hijriOf(shiftHijri(s, 0, -12)).y).toBe(hijriOf(s).y - 1);
  });
  it('gregorian month grid', () => {
    const m = monthModel('greg', { y: 2026, m: 1 }, 1); // Feb 2026 starts on Sunday, week starts Monday
    expect(m.days).toHaveLength(28);
    expect(m.lead).toBe(6);
    expect(monthModel('greg', { y: 2024, m: 1 }, 0).days).toHaveLength(29);
  });
  it('hijri month grid has 29 or 30 days', () => {
    const s = hijriMonthStart(new Date(2026, 11, 21));
    const m = monthModel('hijri', { anchor: s, adj: 0 }, 6);
    expect([29, 30]).toContain(m.days.length);
    expect(m.days[0].n).toBe(1);
  });
  it('weekday names start where asked', () => {
    expect(weekdayNames(6)).toHaveLength(7);
    expect(weekdayNames(0)[0]).not.toBe(weekdayNames(1)[0]);
  });
});

describe('calendar screens', () => {
  beforeEach(() => localStorage.clear());
  const now = () => new Date(2026, 11, 21, 10, 0);
  it('gregorian: highlights today, moves by month and year, selects a day', () => {
    const root = document.createElement('div');
    const c = mountCalendar(root, 'greg', { now });
    expect(root.querySelectorAll('.cal-d')).toHaveLength(31);
    expect(root.querySelector('.cal-d.today').textContent).toBe('21');
    root.querySelector('[data-act="month+"]').click();
    expect(c.ref).toEqual({ y: 2027, m: 0 });
    root.querySelector('[data-act="year-"]').click();
    expect(c.ref).toEqual({ y: 2026, m: 0 });
    root.querySelector('[data-day]').click();
    expect(root.querySelector('.cal-d.sel').textContent).toBe('1');
    expect(root.querySelector('.cal-info').textContent).toMatch(/1[0-9]{3}/); // shows the Hijri conversion
    root.querySelector('[data-act=today]').click();
    expect(c.ref).toEqual({ y: 2026, m: 11 });
  });
  it('year view shows 12 months and a tap opens that month', () => {
    const root = document.createElement('div');
    const c = mountCalendar(root, 'greg', { now });
    root.querySelector('[data-act=view]').click();
    expect(root.querySelectorAll('.cal-mini')).toHaveLength(12);
    root.querySelectorAll('.cal-mini')[2].click();
    expect(c.view).toBe('month');
    expect(c.ref.m).toBe(2);
  });
  it('hijri: starts on the current Hijri month, navigates, and shows a whole year', () => {
    const root = document.createElement('div');
    const c = mountCalendar(root, 'hijri', { now });
    expect([29, 30]).toContain(root.querySelectorAll('.cal-d').length);
    expect(root.querySelector('.cal-d.today')).not.toBeNull();
    const before = c.ref.anchor.getTime();
    root.querySelector('[data-act="month+"]').click();
    expect(c.ref.anchor.getTime()).toBeGreaterThan(before);
    root.querySelector('[data-act=view]').click();
    expect(root.querySelectorAll('.cal-mini')).toHaveLength(12);
  });
  it('week start can be changed', () => {
    const root = document.createElement('div');
    mountCalendar(root, 'greg', { now });
    const first = root.querySelector('.cal-h').textContent;
    const sel = root.querySelector('[data-week]'); sel.value = '1'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(root.querySelector('.cal-h').textContent).not.toBe(first);
  });
});

describe('dashboard calendars', () => {
  beforeEach(() => { localStorage.clear(); });
  it('two calendar icons sit right under the clock, above the feature tiles', () => {
    const root = document.createElement('div');
    const open = vi.fn();
    const d = mountDashboard(root, { open, getData: () => null });
    const kids = [...root.children].map((e) => e.className.split(' ')[0]);
    expect(kids.slice(0, 3)).toEqual(['hero', 'cals', 'tiles']);
    const cals = [...root.querySelectorAll('.cal-tile')];
    expect(cals.map((c) => c.dataset.open)).toEqual(['cal-greg', 'cal-hijri']);
    cals.forEach((c) => expect(c.querySelector('svg')).not.toBeNull());
    expect(cals[0].querySelector('svg').innerHTML).not.toBe(cals[1].querySelector('svg').innerHTML);
    cals[1].click();
    expect(open).toHaveBeenCalledWith('cal-hijri');
    d.stop();
  });
});

describe('live stream', () => {
  beforeEach(() => localStorage.clear());
  const ok = (videoId) => vi.fn().mockResolvedValue({ ok: true, json: async () => ({ videoId }) });
  it('takes the id from the fixable file, validates it, falls back to the built-in id', async () => {
    expect(await liveVideoId(ok('abcDEF12345'))).toBe('abcDEF12345');
    localStorage.clear();
    expect(await liveVideoId(ok('bad id!'))).toBe(LIVE_DEFAULT_ID);
    localStorage.clear();
    expect(await liveVideoId(vi.fn().mockRejectedValue(new Error('off')))).toBe(LIVE_DEFAULT_ID);
  });
  it('embeds the video itself (not the old live_stream URL) and always offers the YouTube link', async () => {
    expect(embedUrl('abcDEF12345')).toContain('/embed/abcDEF12345?');
    expect(embedUrl('abcDEF12345')).not.toContain('live_stream');
    expect(LIVE_PAGE).toContain('/live');
    const root = document.createElement('div');
    const d = mountDashboard(root, { open() {}, getData: () => null });
    expect(root.querySelector('a.live-yt').href).toBe(LIVE_PAGE);
    d.stop();
  });
  it('play puts the iframe with a referrer policy in the live box', async () => {
    vi.stubGlobal('fetch', ok('abcDEF12345'));
    const root = document.createElement('div');
    const d = mountDashboard(root, { open() {}, getData: () => null });
    root.querySelector('[data-act=live]').click();
    await vi.waitFor(() => expect(root.querySelector('iframe')).not.toBeNull());
    expect(root.querySelector('iframe').getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin');
    expect(root.querySelector('iframe').src).toContain('abcDEF12345');
    d.stop(); vi.unstubAllGlobals();
  });
});
