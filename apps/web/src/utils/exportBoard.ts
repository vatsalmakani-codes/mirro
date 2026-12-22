import type { BoardObject } from '@mirro/shared';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildBoardSvg(objects: BoardObject[]): string {
  if (objects.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="#F6F4EF"/></svg>`;
  }

  const byId = new Map(objects.map((o) => [o.id, o]));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const o of objects) {
    if (o.type === 'connector') continue;
    minX = Math.min(minX, o.x);
    minY = Math.min(minY, o.y);
    maxX = Math.max(maxX, o.x + o.w);
    maxY = Math.max(maxY, o.y + o.h);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 800;
    maxY = 600;
  }

  const pad = 48;
  const vx = minX - pad;
  const vy = minY - pad;
  const vw = Math.max(400, maxX - minX + pad * 2);
  const vh = Math.max(300, maxY - minY + pad * 2);

  const elements: string[] = [
    `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#F6F4EF"/>`,
  ];

  const sorted = [
    ...objects.filter((o) => o.type === 'frame'),
    ...objects.filter((o) => o.type === 'connector'),
    ...objects.filter((o) => o.type !== 'frame' && o.type !== 'connector'),
  ];

  for (const o of sorted) {
    if (o.type === 'connector') {
      const f = o.fromId ? byId.get(o.fromId) : undefined;
      const t = o.toId ? byId.get(o.toId) : undefined;
      const x1 = f ? f.x + f.w / 2 : o.x;
      const y1 = f ? f.y + f.h / 2 : o.y;
      const x2 = t ? t.x + t.w / 2 : o.x + o.w;
      const y2 = t ? t.y + t.h / 2 : o.y + o.h;
      elements.push(
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${escapeXml(o.color || '#475569')}" stroke-width="2" marker-end="url(#arrow)"/>`
      );
    } else if (o.type === 'ellipse') {
      elements.push(
        `<ellipse cx="${o.x + o.w / 2}" cy="${o.y + o.h / 2}" rx="${o.w / 2}" ry="${o.h / 2}" fill="${escapeXml(o.color || '#dcfce7')}" stroke="${escapeXml(o.strokeColor || '#16a34a')}" stroke-width="1.5"/>`
      );
      if (o.text) {
        elements.push(
          `<text x="${o.x + 20}" y="${o.y + o.h / 2 + 4}" font-family="sans-serif" font-size="14" fill="#161618">${escapeXml(o.text.split('\n')[0])}</text>`
        );
      }
    } else {
      const fill = o.type === 'text' ? 'transparent' : o.color || '#fef08a';
      const stroke =
        o.type === 'frame'
          ? '#94a3b8'
          : o.type === 'text'
            ? 'none'
            : o.strokeColor || 'rgba(0,0,0,0.12)';
      elements.push(
        `<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="8" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="1.5"/>`
      );
      if (o.text) {
        elements.push(
          `<text x="${o.x + 12}" y="${o.y + 26}" font-family="sans-serif" font-size="${o.fontSize || 14}" fill="#161618">${escapeXml(o.text.split('\n')[0])}</text>`
        );
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
  </defs>
  ${elements.join('\n  ')}
</svg>`;
}

export function downloadSvg(objects: BoardObject[], title: string): void {
  const svg = buildBoardSvg(objects);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.replace(/\s+/g, '-').toLowerCase()}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadPng(canvas: HTMLCanvasElement | null, title: string): void {
  if (!canvas) return;
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.replace(/\s+/g, '-').toLowerCase()}.png`;
  a.click();
}

export function exportPdf(objects: BoardObject[], title: string): void {
  const svg = buildBoardSvg(objects);
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!doctype html><html><head><title>${escapeXml(title)}</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff}svg{max-width:100%;height:auto}</style></head><body>${svg}<script>window.onload=()=>{window.print();}</script></body></html>`);
  win.document.close();
}
