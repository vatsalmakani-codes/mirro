import type { BoardObject } from '@mirro/shared';

const THEME_RULES: Array<{ label: string; color: string; regex: RegExp }> = [
  {
    label: 'UX & Design',
    color: 'rgba(219, 234, 254, 0.55)',
    regex: /\b(ui|ux|design|nav|menu|screen|wireframe|user|flow|tree|card|prototype|dark|theme|layout)\b/i,
  },
  {
    label: 'Engineering & Sync',
    color: 'rgba(220, 252, 231, 0.55)',
    regex: /\b(api|db|database|redis|crdt|yjs|sync|bug|fix|server|cache|latency|scale|deploy|test)\b/i,
  },
  {
    label: 'Action Items',
    color: 'rgba(254, 243, 199, 0.6)',
    regex: /\b(todo|action|ship|publish|create|build|add|update|review|schedule|by |@)\b/i,
  },
];

/**
 * Zero-cost offline/fallback sticky note clustering by keyword theme.
 * Produces normal CRDT-compatible object patches (frames + repositioned stickies).
 */
export function clusterStickiesLocally(
  objects: BoardObject[],
  selectedIds: string[]
): { patches: Array<Partial<BoardObject> & { id: string }>; clustersCount: number } {
  const candidates = objects.filter((o) =>
    selectedIds.length > 0 ? selectedIds.includes(o.id) && o.type === 'sticky' : o.type === 'sticky'
  );
  if (candidates.length === 0) return { patches: [], clustersCount: 0 };

  const buckets = new Map<string, { color: string; items: BoardObject[] }>();
  for (const sticky of candidates) {
    const text = sticky.text || '';
    const match = THEME_RULES.find((r) => r.regex.test(text));
    const label = match ? match.label : 'General Ideas';
    const color = match ? match.color : 'rgba(233, 213, 255, 0.5)';
    const existing = buckets.get(label) ?? { color, items: [] };
    existing.items.push(sticky);
    buckets.set(label, existing);
  }

  const patches: Array<Partial<BoardObject> & { id: string }> = [];
  let colIdx = 0;
  buckets.forEach((group, label) => {
    const fx = 60 + colIdx * 320;
    const fy = 80;
    const fh = Math.max(280, 90 + group.items.length * 145);
    patches.push({
      id: crypto.randomUUID(),
      type: 'frame',
      x: fx,
      y: fy,
      w: 280,
      h: fh,
      text: `${label} (${group.items.length})`,
      color: group.color,
      zIndex: 0,
    });
    group.items.forEach((item, rowIdx) => {
      patches.push({
        id: item.id,
        x: fx + 35,
        y: fy + 56 + rowIdx * 140,
        zIndex: rowIdx + 2,
      });
    });
    colIdx += 1;
  });

  return { patches, clustersCount: buckets.size };
}

export function summarizeBoardLocally(objects: BoardObject[]): {
  summary: string;
  actionItems: string[];
} {
  const stickies = objects.filter((o) => o.type === 'sticky');
  const shapes = objects.filter((o) => o.type === 'rect' || o.type === 'ellipse');
  const frames = objects.filter((o) => o.type === 'frame');
  const actionItems = stickies
    .filter((s) => /\b(todo|action|ship|fix|add|update|@)\b/i.test(s.text || ''))
    .slice(0, 4)
    .map((s) => s.text.trim());

  return {
    summary: `Offline summary: ${objects.length} total objects (${stickies.length} sticky notes, ${shapes.length} shapes, ${frames.length} frames).`,
    actionItems:
      actionItems.length > 0
        ? actionItems
        : ['Review sticky notes and group into themes', 'Assign owners to top priorities'],
  };
}

export function generateLocalDiagram(
  prompt: string
): Array<Partial<BoardObject> & { id: string }> {
  const client = crypto.randomUUID();
  const api = crypto.randomUUID();
  const db = crypto.randomUUID();
  return [
    {
      id: client,
      type: 'rect',
      x: 100,
      y: 160,
      w: 170,
      h: 85,
      text: `Client\n(${prompt.slice(0, 24) || 'App'})`,
      color: '#DBEAFE',
      strokeColor: '#2563EB',
    },
    {
      id: api,
      type: 'rect',
      x: 350,
      y: 160,
      w: 170,
      h: 85,
      text: 'API & Sync\n(Server)',
      color: '#DCFCE7',
      strokeColor: '#16A34A',
    },
    {
      id: db,
      type: 'ellipse',
      x: 600,
      y: 160,
      w: 160,
      h: 85,
      text: 'Database\n(Storage)',
      color: '#FEF3C7',
      strokeColor: '#D97706',
    },
    { id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: client, toId: api, text: '' },
    { id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: api, toId: db, text: '' },
  ];
}
