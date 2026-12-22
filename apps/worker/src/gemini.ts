import type { BoardObject } from '@mirro/shared';

export interface ClusterResult {
  clusters: Array<{
    theme: string;
    color: string;
    itemIds: string[];
  }>;
}

export interface DiagramResult {
  nodes: Array<{
    key: string;
    type: 'rect' | 'ellipse' | 'sticky';
    label: string;
    color: string;
    col: number;
    row: number;
  }>;
  edges: Array<{
    fromKey: string;
    toKey: string;
  }>;
}

export interface SummaryResult {
  summary: string;
  actionItems: string[];
}

export interface CritiqueResult {
  critiques: Array<{
    objectId: string | null;
    comment: string;
  }>;
}

const CLUSTER_COLORS = [
  'rgba(219, 234, 254, 0.55)',
  'rgba(220, 252, 231, 0.55)',
  'rgba(254, 243, 199, 0.55)',
  'rgba(243, 232, 255, 0.55)',
];

async function callGeminiJson<T>(prompt: string): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3,
      },
    }),
  });

  if (!res.ok) {
    console.warn(`[Worker] Gemini API error ${res.status}: ${await res.text()}`);
    return null;
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;

  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function runClusterStickies(stickies: BoardObject[]): Promise<ClusterResult> {
  const input = stickies.map((s) => ({ id: s.id, text: s.text }));
  const prompt = `Group these sticky notes into 2 to 4 concise, meaningful themes.
Return JSON strictly matching: {"clusters": [{"theme": "string", "itemIds": ["id"]}]}
Sticky notes: ${JSON.stringify(input)}`;

  const ai = await callGeminiJson<{ clusters: Array<{ theme: string; itemIds: string[] }> }>(prompt);
  if (ai?.clusters && ai.clusters.length > 0) {
    return {
      clusters: ai.clusters.map((c, idx) => ({
        theme: c.theme,
        color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length],
        itemIds: c.itemIds,
      })),
    };
  }

  // Deterministic keyword-based clustering fallback
  const buckets: Record<string, string[]> = {
    'Architecture & Infra': [],
    'Product & UX': [],
    'Action Items & Ops': [],
  };
  for (const s of stickies) {
    const t = s.text.toLowerCase();
    if (t.includes('api') || t.includes('db') || t.includes('sync') || t.includes('cache') || t.includes('scale')) {
      buckets['Architecture & Infra'].push(s.id);
    } else if (t.includes('ui') || t.includes('ux') || t.includes('user') || t.includes('design')) {
      buckets['Product & UX'].push(s.id);
    } else {
      buckets['Action Items & Ops'].push(s.id);
    }
  }
  const clusters = Object.entries(buckets)
    .filter(([, ids]) => ids.length > 0)
    .map(([theme, itemIds], idx) => ({
      theme,
      color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length],
      itemIds,
    }));
  return { clusters };
}

export async function runTextToDiagram(promptText: string): Promise<DiagramResult> {
  const prompt = `Convert this request into a clean system/flow diagram with 4 to 7 nodes arranged on a grid (col 0..3, row 0..2) and directed edges.
Return JSON strictly matching:
{"nodes":[{"key":"id","type":"rect|ellipse","label":"short label","col":0,"row":0}],"edges":[{"fromKey":"id1","toKey":"id2"}]}
Request: "${promptText}"`;

  const ai = await callGeminiJson<{
    nodes: Array<{ key: string; type?: 'rect' | 'ellipse'; label: string; col: number; row: number }>;
    edges: Array<{ fromKey: string; toKey: string }>;
  }>(prompt);

  if (ai?.nodes && ai.nodes.length > 0) {
    return {
      nodes: ai.nodes.map((n) => ({
        key: n.key,
        type: n.type === 'ellipse' ? 'ellipse' : 'rect',
        label: n.label,
        color: n.type === 'ellipse' ? '#dcfce7' : '#dbeafe',
        col: n.col ?? 0,
        row: n.row ?? 0,
      })),
      edges: ai.edges ?? [],
    };
  }

  // Deterministic fallback for common prompts (e.g. URL shortener)
  const lower = promptText.toLowerCase();
  if (lower.includes('url') || lower.includes('shortener')) {
    return {
      nodes: [
        { key: 'client', type: 'rect', label: 'Client Browser', color: '#fef3c7', col: 0, row: 1 },
        { key: 'lb', type: 'rect', label: 'API Gateway / LB', color: '#dbeafe', col: 1, row: 1 },
        { key: 'write', type: 'rect', label: 'Shorten Service\n(Base62)', color: '#dbeafe', col: 2, row: 0 },
        { key: 'read', type: 'rect', label: 'Redirect Service\n(302)', color: '#dbeafe', col: 2, row: 2 },
        { key: 'redis', type: 'ellipse', label: 'Redis Cache\n(Hot URLs)', color: '#ffe4e6', col: 3, row: 2 },
        { key: 'db', type: 'ellipse', label: 'Postgres / NoSQL\n(URL Store)', color: '#dcfce7', col: 3, row: 0 },
      ],
      edges: [
        { fromKey: 'client', toKey: 'lb' },
        { fromKey: 'lb', toKey: 'write' },
        { fromKey: 'lb', toKey: 'read' },
        { fromKey: 'write', toKey: 'db' },
        { fromKey: 'read', toKey: 'redis' },
        { fromKey: 'redis', toKey: 'db' },
      ],
    };
  }

  return {
    nodes: [
      { key: 'n1', type: 'rect', label: 'Client / Input', color: '#fef3c7', col: 0, row: 0 },
      { key: 'n2', type: 'rect', label: 'API Service', color: '#dbeafe', col: 1, row: 0 },
      { key: 'n3', type: 'rect', label: 'Async Worker', color: '#dcfce7', col: 2, row: 0 },
      { key: 'n4', type: 'ellipse', label: 'Database', color: '#f3e8ff', col: 2, row: 1 },
    ],
    edges: [
      { fromKey: 'n1', toKey: 'n2' },
      { fromKey: 'n2', toKey: 'n3' },
      { fromKey: 'n2', toKey: 'n4' },
      { fromKey: 'n3', toKey: 'n4' },
    ],
  };
}

export async function runBoardSummary(objects: BoardObject[]): Promise<SummaryResult> {
  const texts = objects
    .filter((o) => o.text && o.text.trim().length > 0)
    .map((o) => `[${o.type}] ${o.text.trim()}`)
    .slice(0, 80);

  const prompt = `Summarize this whiteboard session and extract concrete action items.
Return JSON strictly matching: {"summary": "2-3 sentence summary", "actionItems": ["item 1", "item 2"]}
Board items: ${JSON.stringify(texts)}`;

  const ai = await callGeminiJson<SummaryResult>(prompt);
  if (ai?.summary) return ai;

  return {
    summary: `Board contains ${objects.length} objects across ${
      objects.filter((o) => o.type === 'frame').length
    } frames and ${objects.filter((o) => o.type === 'sticky').length} sticky notes.`,
    actionItems:
      texts.length > 0
        ? texts.slice(0, 4).map((t) => `Follow up on: ${t.slice(0, 60)}`)
        : ['Add sticky notes or shapes to generate detailed action items.'],
  };
}

export async function runCritiqueDesign(objects: BoardObject[]): Promise<CritiqueResult> {
  const nodes = objects
    .filter((o) => o.type !== 'connector' && o.text.trim().length > 0)
    .map((o) => ({ id: o.id, type: o.type, text: o.text.trim() }))
    .slice(0, 40);

  const prompt = `Act as a Principal Staff Engineer reviewing this system design whiteboard. Leave 2 to 4 constructive, specific critique comments referencing object IDs.
Return JSON strictly matching: {"critiques": [{"objectId": "id-or-null", "comment": "concise technical critique"}]}
Nodes: ${JSON.stringify(nodes)}`;

  const ai = await callGeminiJson<CritiqueResult>(prompt);
  if (ai?.critiques && ai.critiques.length > 0) return ai;

  const targetId = nodes[0]?.id ?? null;
  return {
    critiques: [
      {
        objectId: targetId,
        comment:
          'Consider adding rate limiting, backpressure, and a dead-letter queue between the API and downstream persistence.',
      },
      {
        objectId: nodes[1]?.id ?? targetId,
        comment:
          'Single-region storage could become a bottleneck; evaluate read replicas or cache invalidation strategy.',
      },
    ],
  };
}
