import { describe, it, expect } from 'vitest';
import { mountAi, PLATFORMS } from '../src/ui/ai.js';

describe('AI directory', () => {
  it('lists every platform with an https link that opens outside, and the warning', () => {
    const root = document.createElement('div');
    mountAi(root);
    const links = [...root.querySelectorAll('a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(PLATFORMS.map((p) => p.url));
    links.forEach((a) => { expect(a.href.startsWith('https://')).toBe(true); expect(a.target).toBe('_blank'); });
    expect(root.querySelector('.ai-warn')).not.toBeNull();
  });
});
