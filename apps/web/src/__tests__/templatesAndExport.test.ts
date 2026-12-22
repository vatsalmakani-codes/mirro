import { describe, expect, it } from 'vitest';
import { BOARD_TEMPLATES } from '../utils/templates';
import { buildBoardSvg } from '../utils/exportBoard';

describe('Templates & SVG Export Security', () => {
  it('generates valid objects for all board templates', () => {
    for (const tpl of BOARD_TEMPLATES) {
      const objs = tpl.objects();
      expect(Array.isArray(objs)).toBe(true);
      if (tpl.id !== 'blank') {
        expect(objs.length).toBeGreaterThan(0);
      }
      for (const o of objs) {
        expect(o.id).toBeTruthy();
        expect(o.type).toBeTruthy();
      }
    }
  });

  it('escapes XSS payloads in SVG export', () => {
    const svg = buildBoardSvg([
      {
        id: 'xss-1',
        type: 'sticky',
        x: 10,
        y: 10,
        w: 180,
        h: 120,
        text: '<script>alert("xss")</script>',
      },
    ]);
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;');
  });
});
