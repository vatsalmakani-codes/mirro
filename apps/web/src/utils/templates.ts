import type { BoardObject } from '@mirro/shared';

export type TemplateId = 'blank' | 'retro' | 'journey' | 'system-design' | 'card-sorting';

export interface BoardTemplate {
  id: TemplateId;
  name: string;
  description: string;
  objects: () => Array<Partial<BoardObject> & { id: string }>;
}

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: 'blank',
    name: 'Blank Studio',
    description: 'Start with an open infinite canvas.',
    objects: () => [],
  },
  {
    id: 'retro',
    name: 'Sprint Retrospective',
    description: 'Three-column frame for Went Well, Improve, and Action Items.',
    objects: () => {
      const f1 = crypto.randomUUID();
      const f2 = crypto.randomUUID();
      const f3 = crypto.randomUUID();
      return [
        { id: f1, type: 'frame', x: 60, y: 80, w: 340, h: 440, text: 'What went well', color: 'rgba(220, 252, 231, 0.5)' },
        { id: f2, type: 'frame', x: 440, y: 80, w: 340, h: 440, text: 'To improve', color: 'rgba(254, 243, 199, 0.55)' },
        { id: f3, type: 'frame', x: 820, y: 80, w: 340, h: 440, text: 'Action items', color: 'rgba(219, 234, 254, 0.5)' },
        { id: crypto.randomUUID(), type: 'sticky', x: 90, y: 140, w: 200, h: 130, text: 'CRDT sync stayed rock-solid during load test', color: '#bbf7d0' },
        { id: crypto.randomUUID(), type: 'sticky', x: 470, y: 140, w: 200, h: 130, text: 'Need faster onboarding docs for new engineers', color: '#fde68a' },
        { id: crypto.randomUUID(), type: 'sticky', x: 850, y: 140, w: 200, h: 130, text: '@alex Publish architecture runbook by Friday', color: '#bfdbfe' },
      ];
    },
  },
  {
    id: 'journey',
    name: 'User Journey Map',
    description: 'Discover → Onboard → Collaborate → Export stages.',
    objects: () => {
      const stages = ['1. Discover', '2. Onboard', '3. Collaborate', '4. Share & Export'];
      const items: Array<Partial<BoardObject> & { id: string }> = [];
      let prevId: string | undefined;
      stages.forEach((label, idx) => {
        const boxId = crypto.randomUUID();
        const x = 80 + idx * 280;
        items.push({ id: boxId, type: 'rect', x, y: 120, w: 210, h: 90, text: label, color: '#e0f2fe', strokeColor: '#0284c7' });
        items.push({ id: crypto.randomUUID(), type: 'sticky', x: x + 15, y: 250, w: 180, h: 120, text: `Touchpoint notes for ${label}`, color: '#fef08a' });
        if (prevId) {
          items.push({ id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: prevId, toId: boxId, text: '' });
        }
        prevId = boxId;
      });
      return items;
    },
  },
  {
    id: 'system-design',
    name: 'System Architecture',
    description: 'Client → API Gateway → Sync Engine → Postgres & Redis.',
    objects: () => {
      const client = crypto.randomUUID();
      const api = crypto.randomUUID();
      const sync = crypto.randomUUID();
      const pg = crypto.randomUUID();
      const redis = crypto.randomUUID();
      return [
        { id: client, type: 'rect', x: 80, y: 200, w: 170, h: 90, text: 'Web Client\n(Canvas + Yjs)', color: '#fef3c7', strokeColor: '#d97706' },
        { id: api, type: 'rect', x: 340, y: 120, w: 180, h: 90, text: 'REST API\n(Auth & RBAC)', color: '#dbeafe', strokeColor: '#2563eb' },
        { id: sync, type: 'rect', x: 340, y: 280, w: 180, h: 90, text: 'Yjs Sync Server\n(WebSockets)', color: '#dcfce7', strokeColor: '#16a34a' },
        { id: pg, type: 'ellipse', x: 630, y: 120, w: 170, h: 95, text: 'PostgreSQL\nSnapshots', color: '#f3e8ff', strokeColor: '#9333ea' },
        { id: redis, type: 'ellipse', x: 630, y: 280, w: 170, h: 95, text: 'Redis\nPub/Sub & Queue', color: '#ffe4e6', strokeColor: '#e11d48' },
        { id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: client, toId: api, text: '' },
        { id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: client, toId: sync, text: '' },
        { id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: api, toId: pg, text: '' },
        { id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: sync, toId: pg, text: '' },
        { id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: sync, toId: redis, text: '' },
      ];
    },
  },
  {
    id: 'card-sorting',
    name: 'UX Card Sorting',
    description: 'Open / Closed / Hybrid information architecture sorting.',
    objects: () => {
      const f1 = crypto.randomUUID();
      const f2 = crypto.randomUUID();
      const f3 = crypto.randomUUID();
      return [
        { id: f1, type: 'frame', x: 60, y: 80, w: 300, h: 420, text: 'Category 1: Account & Profile', color: 'rgba(219, 234, 254, 0.5)' },
        { id: f2, type: 'frame', x: 390, y: 80, w: 300, h: 420, text: 'Category 2: Payments & Loans', color: 'rgba(220, 252, 231, 0.5)' },
        { id: f3, type: 'frame', x: 720, y: 80, w: 300, h: 420, text: 'Unsorted Cards (Drag here)', color: 'rgba(254, 243, 199, 0.5)' },
        { id: crypto.randomUUID(), type: 'sticky', x: 750, y: 140, w: 200, h: 100, text: 'My Loans', color: '#FEF08A' },
        { id: crypto.randomUUID(), type: 'sticky', x: 750, y: 260, w: 200, h: 100, text: 'Documents & KYC', color: '#FED7AA' },
        { id: crypto.randomUUID(), type: 'sticky', x: 750, y: 380, w: 200, h: 100, text: 'Payment History', color: '#BBF7D0' },
      ];
    },
  },
];
