import type { BoardObject } from '@mirro/shared';

export type TemplateId =
  | 'blank'
  | 'retro'
  | 'journey'
  | 'system-design'
  | 'card-sorting'
  | 'wireframe'
  | 'prototype'
  | 'usability-test';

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
  {
    id: 'wireframe',
    name: '04 · Wireframing Kit',
    description: 'Low-fidelity screen frames, navigation header, cards & CTAs.',
    objects: () => {
      const shell = crypto.randomUUID();
      const nav = crypto.randomUUID();
      const hero = crypto.randomUUID();
      const c1 = crypto.randomUUID();
      const c2 = crypto.randomUUID();
      return [
        { id: shell, type: 'frame', x: 80, y: 60, w: 720, h: 480, text: 'Mobile / Web Screen Wireframe', color: 'rgba(244, 245, 255, 0.8)' },
        { id: nav, type: 'rect', x: 110, y: 110, w: 660, h: 52, text: 'Top Nav: Dashboard | My Loans | Payments | Documents | Profile', color: '#FFFFFF', strokeColor: '#64748B' },
        { id: hero, type: 'rect', x: 110, y: 185, w: 660, h: 130, text: 'Hero Summary Card (Active Loan Balance & Next EMI Due)', color: '#F1F5F9', strokeColor: '#94A3B8' },
        { id: c1, type: 'rect', x: 110, y: 340, w: 315, h: 160, text: 'Panel A: Quick Actions (Pay EMI, Download Statement)', color: '#FFFFFF', strokeColor: '#94A3B8' },
        { id: c2, type: 'rect', x: 455, y: 340, w: 315, h: 160, text: 'Panel B: Recent Payment History', color: '#FFFFFF', strokeColor: '#94A3B8' },
      ];
    },
  },
  {
    id: 'prototype',
    name: '05 · Interactive Prototype Flow',
    description: 'Connected multi-screen flow for click-through validation.',
    objects: () => {
      const s1 = crypto.randomUUID();
      const s2 = crypto.randomUUID();
      const s3 = crypto.randomUUID();
      const s4 = crypto.randomUUID();
      return [
        { id: s1, type: 'rect', x: 60, y: 160, w: 200, h: 140, text: 'Screen 1: Dashboard\n[Click: Payments]', color: '#DBEAFE', strokeColor: '#2563EB' },
        { id: s2, type: 'rect', x: 330, y: 160, w: 200, h: 140, text: 'Screen 2: Payments Hub\n[Click: Payment History]', color: '#E0E7FF', strokeColor: '#4F46E5' },
        { id: s3, type: 'rect', x: 600, y: 90, w: 200, h: 120, text: 'Screen 3A: EMI Receipts\n[Download PDF]', color: '#DCFCE7', strokeColor: '#16A34A' },
        { id: s4, type: 'rect', x: 600, y: 250, w: 200, h: 120, text: 'Screen 3B: Pay EMI\n[Confirm UPI / Bank]', color: '#FEF3C7', strokeColor: '#D97706' },
        { id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: s1, toId: s2, text: '' },
        { id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: s2, toId: s3, text: '' },
        { id: crypto.randomUUID(), type: 'connector', x: 0, y: 0, w: 0, h: 0, fromId: s2, toId: s4, text: '' },
      ];
    },
  },
  {
    id: 'usability-test',
    name: '06 · Usability Test Board',
    description: 'Capture task observations, friction points, and UX fixes.',
    objects: () => {
      const f1 = crypto.randomUUID();
      const f2 = crypto.randomUUID();
      const f3 = crypto.randomUUID();
      return [
        { id: f1, type: 'frame', x: 60, y: 80, w: 320, h: 420, text: 'Task Observations', color: 'rgba(219, 234, 254, 0.5)' },
        { id: f2, type: 'frame', x: 410, y: 80, w: 320, h: 420, text: 'Friction & Confusion', color: 'rgba(254, 226, 226, 0.5)' },
        { id: f3, type: 'frame', x: 760, y: 80, w: 320, h: 420, text: 'UX Fixes to Ship', color: 'rgba(220, 252, 231, 0.5)' },
        { id: crypto.randomUUID(), type: 'sticky', x: 90, y: 140, w: 220, h: 110, text: 'P1 found Payment History in 3.2s directly', color: '#DBEAFE' },
        { id: crypto.randomUUID(), type: 'sticky', x: 440, y: 140, w: 220, h: 110, text: 'Users looked under Documents for Loan Statements instead of My Loans', color: '#FECDD3' },
        { id: crypto.randomUUID(), type: 'sticky', x: 790, y: 140, w: 220, h: 110, text: 'Add Loan Statements shortcut in Documents & re-run Tree Test', color: '#BBF7D0' },
      ];
    },
  },
];
