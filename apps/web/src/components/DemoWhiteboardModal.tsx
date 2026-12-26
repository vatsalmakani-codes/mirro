import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Circle,
  Frame,
  Hand,
  Moon,
  MousePointer2,
  RotateCcw,
  Sparkles,
  Square,
  StickyNote,
  Sun,
  Type,
  X,
} from 'lucide-react';
import type { BoardObject } from '@mirro/shared';
import { WhiteboardCanvas, type ToolType } from './WhiteboardCanvas';
import { Tooltip } from './ui';
import { MindoraLogo } from './MindoraLogo';

const INITIAL_DEMO_OBJECTS = (): BoardObject[] => [
  {
    id: 'demo-frame',
    type: 'frame',
    x: 80,
    y: 70,
    w: 580,
    h: 360,
    text: 'Live Sandbox · Try dragging, editing, or adding shapes!',
    color: 'rgba(219, 234, 254, 0.35)',
    zIndex: 0,
  },
  {
    id: 'demo-n1',
    type: 'rect',
    x: 120,
    y: 140,
    w: 170,
    h: 85,
    text: 'Web Canvas\n(React + 2D)',
    color: '#DBEAFE',
    strokeColor: '#2563EB',
    zIndex: 1,
  },
  {
    id: 'demo-n2',
    type: 'rect',
    x: 380,
    y: 140,
    w: 170,
    h: 85,
    text: 'Yjs CRDT Sync\n(Zero Conflicts)',
    color: '#DCFCE7',
    strokeColor: '#16A34A',
    zIndex: 2,
  },
  {
    id: 'demo-conn',
    type: 'connector',
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    fromId: 'demo-n1',
    toId: 'demo-n2',
    text: '',
    zIndex: 1,
  },
  {
    id: 'demo-s1',
    type: 'sticky',
    x: 120,
    y: 265,
    w: 190,
    h: 125,
    text: 'Double-click any note or shape to edit text!',
    color: '#FEF08A',
    zIndex: 3,
  },
  {
    id: 'demo-s2',
    type: 'sticky',
    x: 350,
    y: 265,
    w: 190,
    h: 125,
    text: 'Preview mode only — nothing is saved to server.',
    color: '#FED7AA',
    zIndex: 4,
  },
];

interface DemoWhiteboardModalProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSignUp: () => void;
  onClose: () => void;
}

export const DemoWhiteboardModal: React.FC<DemoWhiteboardModalProps> = ({
  darkMode,
  onToggleDarkMode,
  onSignUp,
  onClose,
}) => {
  const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
  const [objects, setObjects] = useState<BoardObject[]>(INITIAL_DEMO_OBJECTS);
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zoom, setZoom] = useState(() => (isNarrow ? 0.56 : 1));
  const [pan, setPan] = useState(() => (isNarrow ? { x: -16, y: 24 } : { x: 0, y: 0 }));

  const upsertObject = (patch: Partial<BoardObject> & { id: string }) => {
    setObjects((prev) => {
      const idx = prev.findIndex((o) => o.id === patch.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...patch };
        return next;
      }
      return [
        ...prev,
        {
          id: patch.id,
          type: patch.type ?? 'sticky',
          x: patch.x ?? 120,
          y: patch.y ?? 120,
          w: patch.w ?? 180,
          h: patch.h ?? 140,
          text: patch.text ?? '',
          color: patch.color,
          strokeColor: patch.strokeColor,
          fromId: patch.fromId,
          toId: patch.toId,
          zIndex: patch.zIndex ?? prev.length + 1,
        },
      ];
    });
  };

  const deleteObjects = (ids: string[]) => {
    setObjects((prev) => prev.filter((o) => !ids.includes(o.id)));
  };

  const tools: { id: ToolType; label: string; icon: React.ReactNode }[] = [
    { id: 'select', label: 'Select', icon: <MousePointer2 className="h-4 w-4" /> },
    { id: 'hand', label: 'Pan', icon: <Hand className="h-4 w-4" /> },
    { id: 'sticky', label: 'Sticky Note', icon: <StickyNote className="h-4 w-4" /> },
    { id: 'rect', label: 'Rectangle', icon: <Square className="h-4 w-4" /> },
    { id: 'ellipse', label: 'Ellipse', icon: <Circle className="h-4 w-4" /> },
    { id: 'text', label: 'Text', icon: <Type className="h-4 w-4" /> },
    { id: 'connector', label: 'Connector', icon: <ArrowRight className="h-4 w-4" /> },
    { id: 'frame', label: 'Frame', icon: <Frame className="h-4 w-4" /> },
  ];

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#F4F5FF]">
      {/* Top Demo Banner */}
      <header className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7F2] bg-white px-4 py-2.5">
        <div className="flex items-center gap-3">
          <MindoraLogo size="sm" />
          <span className="h-4 w-px bg-[#E5E7F2]" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8E9FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#5146C8]">
            <Sparkles className="h-3 w-3" />
            Interactive Preview (No Login · Not Saved)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Tooltip label="Reset Demo">
            <button
              type="button"
              aria-label="Reset demo canvas"
              onClick={() => {
                const narrow = window.innerWidth < 640;
                setObjects(INITIAL_DEMO_OBJECTS());
                setSelectedIds([]);
                setZoom(narrow ? 0.56 : 1);
                setPan(narrow ? { x: -16, y: 24 } : { x: 0, y: 0 });
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7F2] px-2.5 py-1.5 text-xs font-medium text-[#17182D] hover:bg-[#E8E9FF]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </Tooltip>
          <Tooltip label={darkMode ? 'Light Mode' : 'Dark Mode'}>
            <button
              type="button"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={onToggleDarkMode}
              className="rounded-xl border border-[#E5E7F2] p-1.5 text-[#17182D] hover:bg-[#E8E9FF]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </Tooltip>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSignUp();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5146C8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4439B0]"
          >
            Create Free Account to Save
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close demo"
            className="rounded-xl p-1.5 text-[#777A91] hover:bg-[#E8E9FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Canvas */}
      <div className="relative flex-1 overflow-hidden">
        <WhiteboardCanvas
          objects={objects}
          cursors={[]}
          role="owner"
          activeTool={activeTool}
          selectedIds={selectedIds}
          onSelectIds={setSelectedIds}
          onToolUsed={() => setActiveTool('select')}
          onUpsertObject={upsertObject}
          onDeleteObjects={deleteObjects}
          onCursorMove={() => {}}
          zoom={zoom}
          onZoomChange={setZoom}
          pan={pan}
          onPanChange={setPan}
          darkMode={darkMode}
          canvasBg={darkMode ? 'dark' : 'light'}
        />

        {/* Bottom Dock */}
        <nav className="studio-panel absolute bottom-4 left-1/2 z-20 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
          {tools.map((t) => (
            <Tooltip key={t.id} label={t.label}>
              <button
                type="button"
                aria-label={t.label}
                title={t.label}
                onClick={() => setActiveTool(t.id)}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                  activeTool === t.id
                    ? 'bg-[#5146C8] text-white shadow-sm'
                    : 'text-[#17182D] hover:bg-[#E8E9FF]'
                }`}
              >
                {t.icon}
              </button>
            </Tooltip>
          ))}
        </nav>
      </div>
    </div>,
    document.body
  );
};
