import React, { useEffect, useRef, useState } from 'react';
import type { BoardObject, BoardRole, ObjectType } from '@mirro/shared';
import { canEdit } from '@mirro/shared';
import type { RemoteCursor } from '../yjs/useBoardSync';

export type ToolType = 'select' | 'hand' | ObjectType;

interface WhiteboardCanvasProps {
  objects: BoardObject[];
  cursors: RemoteCursor[];
  role: BoardRole;
  activeTool: ToolType;
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onToolUsed: () => void;
  onUpsertObject: (obj: Partial<BoardObject> & { id: string }) => void;
  onDeleteObjects: (ids: string[]) => void;
  onCursorMove: (x: number, y: number) => void;
  zoom: number;
  onZoomChange: (z: number) => void;
  pan: { x: number; y: number };
  onPanChange: (p: { x: number; y: number }) => void;
  canvasElementRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  darkMode?: boolean;
  canvasBg?: 'light' | 'grey' | 'dark';
  snapToGrid?: boolean;
  showGrid?: boolean;
}

const DEFAULT_COLORS: Record<ObjectType, string> = {
  sticky: '#fef08a',
  rect: '#dbeafe',
  ellipse: '#dcfce7',
  text: 'transparent',
  connector: '#777A91',
  frame: '#F4F5FF',
};

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const paragraphs = text.split('\n');
  let curY = y;
  for (const para of paragraphs) {
    const words = para.split(' ');
    let line = '';
    for (let n = 0; n < words.length; n++) {
      const testLine = line ? `${line} ${words[n]}` : words[n];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = words[n];
        curY += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
}

function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pan: { x: number; y: number },
  zoom: number,
  dotHex: string
) {
  const gridSize = 24 * zoom;
  if (gridSize < 8) return;
  ctx.fillStyle = dotHex;
  const offsetX = ((pan.x % gridSize) + gridSize) % gridSize;
  const offsetY = ((pan.y % gridSize) + gridSize) % gridSize;
  for (let gx = offsetX; gx < width; gx += gridSize) {
    for (let gy = offsetY; gy < height; gy += gridSize) {
      ctx.fillRect(gx - 0.75, gy - 0.75, 1.5, 1.5);
    }
  }
}

export const WhiteboardCanvas: React.FC<WhiteboardCanvasProps> = ({
  objects,
  cursors,
  role,
  activeTool,
  selectedIds,
  onSelectIds,
  onToolUsed,
  onUpsertObject,
  onDeleteObjects,
  onCursorMove,
  zoom,
  onZoomChange,
  pan,
  onPanChange,
  canvasElementRef,
  darkMode,
  canvasBg = 'light',
  snapToGrid = false,
  showGrid = true,
}) => {
  const snap = (v: number) => (snapToGrid ? Math.round(v / 24) * 24 : v);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [spacePressed, setSpacePressed] = useState(false);
  const [viewportTick, setViewportTick] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setViewportTick((t) => t + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const editable = canEdit(role);

  // Drag state stored in ref for 60fps pointer handling
  const dragRef = useRef<{
    mode: 'none' | 'pan' | 'move' | 'resize' | 'connect' | 'marquee';
    startScreenX: number;
    startScreenY: number;
    startPanX: number;
    startPanY: number;
    startWorldX: number;
    startWorldY: number;
    targetId?: string;
    resizeCorner?: 'nw' | 'ne' | 'sw' | 'se';
    initialPositions?: Map<string, { x: number; y: number; w: number; h: number }>;
    connectFromId?: string;
    marqueeRect?: { x: number; y: number; w: number; h: number };
  }>({
    mode: 'none',
    startScreenX: 0,
    startScreenY: 0,
    startPanX: 0,
    startPanY: 0,
    startWorldX: 0,
    startWorldY: 0,
  });

  const screenToWorld = (sx: number, sy: number) => ({
    x: (sx - pan.x) / zoom,
    y: (sy - pan.y) / zoom,
  });

  const objectMap = useRef<Map<string, BoardObject>>(new Map());
  useEffect(() => {
    const m = new Map<string, BoardObject>();
    for (const o of objects) m.set(o.id, o);
    objectMap.current = m;
  }, [objects]);

  const hitTest = (wx: number, wy: number): BoardObject | null => {
    // Search top-most first (frames last because they sit behind)
    const sorted = [...objects].sort((a, b) => {
      if (a.type === 'frame' && b.type !== 'frame') return -1;
      if (b.type === 'frame' && a.type !== 'frame') return 1;
      return (a.zIndex ?? 0) - (b.zIndex ?? 0);
    });
    for (let i = sorted.length - 1; i >= 0; i--) {
      const o = sorted[i];
      if (o.type === 'connector') continue;
      if (wx >= o.x && wx <= o.x + o.w && wy >= o.y && wy <= o.y + o.h) {
        return o;
      }
    }
    return null;
  };

  // Keyboard shortcuts (Space for pan, Delete/Backspace to remove)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingId) return;
      if (e.code === 'Space') {
        setSpacePressed(true);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && editable && selectedIds.length > 0) {
        e.preventDefault();
        onDeleteObjects(selectedIds);
        onSelectIds([]);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [editingId, editable, selectedIds, onDeleteObjects, onSelectIds]);

  // Main 2D Canvas render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvasElementRef) canvasElementRef.current = canvas;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = window.devicePixelRatio || 1;
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    const isDark = Boolean(darkMode) || canvasBg === 'dark';
    const bgHex = isDark ? '#09090B' : canvasBg === 'grey' ? '#ECEEF5' : '#F8FAFC';
    const dotHex = isDark
      ? 'rgba(255, 255, 255, 0.14)'
      : canvasBg === 'grey'
        ? '#cbd5e1'
        : 'rgba(15, 23, 42, 0.14)';
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, width, height);

    // Subtle dot grid
    if (showGrid) {
      drawDotGrid(ctx, width, height, pan, zoom, dotHex);
    }

    const disableShadows = dragRef.current.mode === 'pan' || objects.length > 400;

    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    // Viewport bounds in world space for culling (smooth at 2,000+ objects)
    const viewLeft = -pan.x / zoom - 100;
    const viewTop = -pan.y / zoom - 100;
    const viewRight = (width - pan.x) / zoom + 100;
    const viewBottom = (height - pan.y) / zoom + 100;

    const selectedSet = new Set(selectedIds);

    // Draw frames first, then connectors, then shapes/stickies/text
    const frames: BoardObject[] = [];
    const connectors: BoardObject[] = [];
    const foreground: BoardObject[] = [];
    for (const o of objects) {
      if (o.type === 'frame') frames.push(o);
      else if (o.type === 'connector') connectors.push(o);
      else foreground.push(o);
    }

    const drawObject = (o: BoardObject) => {
      if (o.type !== 'connector') {
        if (
          o.x + o.w < viewLeft ||
          o.x > viewRight ||
          o.y + o.h < viewTop ||
          o.y > viewBottom
        ) {
          return;
        }
      }

      if (o.type === 'frame') {
        ctx.fillStyle = o.color || (isDark ? 'rgba(38, 38, 45, 0.7)' : 'rgba(241, 245, 249, 0.7)');
        ctx.strokeStyle = selectedSet.has(o.id) ? '#5146C8' : isDark ? '#52525b' : '#94a3b8';
        ctx.lineWidth = selectedSet.has(o.id) ? 2.5 : 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.roundRect(o.x, o.y, o.w, o.h, 10);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = isDark ? '#e4e4e7' : '#334155';
        ctx.font = '600 14px Inter, system-ui, sans-serif';
        ctx.fillText(o.text || 'Frame', o.x + 12, o.y + 24);
      } else if (o.type === 'connector') {
        const fromObj = o.fromId ? objectMap.current.get(o.fromId) : undefined;
        const toObj = o.toId ? objectMap.current.get(o.toId) : undefined;
        const x1 = fromObj ? fromObj.x + fromObj.w / 2 : o.x;
        const y1 = fromObj ? fromObj.y + fromObj.h / 2 : o.y;
        const x2 = toObj ? toObj.x + toObj.w / 2 : o.x + o.w;
        const y2 = toObj ? toObj.y + toObj.h / 2 : o.y + o.h;

        ctx.strokeStyle = selectedSet.has(o.id)
          ? '#5146C8'
          : o.color || (isDark ? '#a1a1aa' : '#777A91');
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Arrowhead
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const headLen = 10;
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(
          x2 - headLen * Math.cos(angle - Math.PI / 6),
          y2 - headLen * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
          x2 - headLen * Math.cos(angle + Math.PI / 6),
          y2 - headLen * Math.sin(angle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
      } else if (o.type === 'sticky') {
        if (!disableShadows) {
          ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 4;
        }
        ctx.fillStyle = o.color || DEFAULT_COLORS.sticky;
        ctx.beginPath();
        ctx.roundRect(o.x, o.y, o.w, o.h, 6);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = selectedSet.has(o.id) ? '#5146C8' : 'rgba(0,0,0,0.08)';
        ctx.lineWidth = selectedSet.has(o.id) ? 2 : 1;
        ctx.stroke();

        if (o.text && editingId !== o.id) {
          ctx.fillStyle = '#1e293b';
          ctx.font = `${o.fontSize || 14}px Inter, system-ui, sans-serif`;
          wrapText(ctx, o.text, o.x + 12, o.y + 26, o.w - 24, 20);
        }
      } else if (o.type === 'rect') {
        ctx.fillStyle = o.color || DEFAULT_COLORS.rect;
        ctx.strokeStyle = selectedSet.has(o.id) ? '#5146C8' : o.strokeColor || '#3b82f6';
        ctx.lineWidth = selectedSet.has(o.id) ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.roundRect(o.x, o.y, o.w, o.h, 8);
        ctx.fill();
        ctx.stroke();
        if (o.text && editingId !== o.id) {
          ctx.fillStyle = '#17182D';
          ctx.font = `500 ${o.fontSize || 14}px Inter, system-ui, sans-serif`;
          wrapText(ctx, o.text, o.x + 12, o.y + 26, o.w - 24, 20);
        }
      } else if (o.type === 'ellipse') {
        ctx.fillStyle = o.color || DEFAULT_COLORS.ellipse;
        ctx.strokeStyle = selectedSet.has(o.id) ? '#5146C8' : o.strokeColor || '#16a34a';
        ctx.lineWidth = selectedSet.has(o.id) ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.ellipse(
          o.x + o.w / 2,
          o.y + o.h / 2,
          Math.max(1, o.w / 2),
          Math.max(1, o.h / 2),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.stroke();
        if (o.text && editingId !== o.id) {
          ctx.fillStyle = '#17182D';
          ctx.font = `500 ${o.fontSize || 14}px Inter, system-ui, sans-serif`;
          wrapText(ctx, o.text, o.x + 20, o.y + o.h / 2, o.w - 40, 20);
        }
      } else if (o.type === 'text') {
        if (selectedSet.has(o.id)) {
          ctx.strokeStyle = '#5146C8';
          ctx.lineWidth = 1;
          ctx.strokeRect(o.x, o.y, o.w, o.h);
        }
        if (editingId !== o.id) {
          ctx.fillStyle = isDark ? '#f4f4f5' : '#17182D';
          ctx.font = `500 ${o.fontSize || 16}px Inter, system-ui, sans-serif`;
          wrapText(ctx, o.text || 'Text', o.x + 6, o.y + 22, o.w - 12, 22);
        }
      }

      // 4-corner resize handles for single selected non-connector object
      if (selectedSet.has(o.id) && selectedSet.size === 1 && o.type !== 'connector' && editable) {
        ctx.fillStyle = isDark ? '#18181B' : '#ffffff';
        ctx.strokeStyle = isDark ? '#818CF8' : '#5146C8';
        ctx.lineWidth = 2;
        const corners = [
          [o.x, o.y],
          [o.x + o.w, o.y],
          [o.x, o.y + o.h],
          [o.x + o.w, o.y + o.h],
        ];
        for (const [cx, cy] of corners) {
          ctx.fillRect(cx - 5, cy - 5, 10, 10);
          ctx.strokeRect(cx - 5, cy - 5, 10, 10);
        }
      }
    };

    frames.forEach(drawObject);
    connectors.forEach(drawObject);
    foreground.forEach(drawObject);

    // Draw marquee selection box if active
    if (dragRef.current.mode === 'marquee' && dragRef.current.marqueeRect) {
      const m = dragRef.current.marqueeRect;
      ctx.fillStyle = 'rgba(37, 99, 235, 0.08)';
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 1;
      ctx.fillRect(m.x, m.y, m.w, m.h);
      ctx.strokeRect(m.x, m.y, m.w, m.h);
    }

    // Draw live remote cursors
    for (const c of cursors) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 16);
      ctx.lineTo(5, 12);
      ctx.lineTo(12, 12);
      ctx.closePath();
      ctx.fill();

      ctx.font = '600 11px Inter, system-ui, sans-serif';
      const labelW = ctx.measureText(c.name).width + 12;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.roundRect(10, 12, labelW, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(c.name, 16, 26);
      ctx.restore();
    }

    ctx.restore();
  }, [objects, cursors, pan, zoom, selectedIds, editingId, editable, darkMode, canvasBg, showGrid, viewportTick]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const world = screenToWorld(sx, sy);

    if (e.button === 1 || activeTool === 'hand' || spacePressed) {
      dragRef.current = {
        mode: 'pan',
        startScreenX: sx,
        startScreenY: sy,
        startPanX: pan.x,
        startPanY: pan.y,
        startWorldX: world.x,
        startWorldY: world.y,
      };
      return;
    }

    if (activeTool !== 'select' && editable) {
      if (activeTool === 'connector') {
        const fromHit = hitTest(world.x, world.y);
        dragRef.current = {
          mode: 'connect',
          startScreenX: sx,
          startScreenY: sy,
          startPanX: pan.x,
          startPanY: pan.y,
          startWorldX: world.x,
          startWorldY: world.y,
          connectFromId: fromHit?.id,
        };
        return;
      }

      const id = crypto.randomUUID();
      const w = activeTool === 'frame' ? 420 : activeTool === 'sticky' ? 180 : 160;
      const h = activeTool === 'frame' ? 300 : activeTool === 'sticky' ? 160 : 100;
      onUpsertObject({
        id,
        type: activeTool,
        x: snap(world.x - w / 2),
        y: snap(world.y - h / 2),
        w,
        h,
        text: activeTool === 'sticky' ? 'New note' : activeTool === 'frame' ? 'Frame' : '',
        color: DEFAULT_COLORS[activeTool],
        zIndex: objects.length + 1,
      });
      onSelectIds([id]);
      onToolUsed();
      return;
    }

    // Select mode: check 4 corner resize handles
    if (selectedIds.length === 1 && editable) {
      const sel = objectMap.current.get(selectedIds[0]);
      if (sel && sel.type !== 'connector') {
        const cornerDefs: Array<{ key: 'nw' | 'ne' | 'sw' | 'se'; cx: number; cy: number }> = [
          { key: 'nw', cx: sel.x, cy: sel.y },
          { key: 'ne', cx: sel.x + sel.w, cy: sel.y },
          { key: 'sw', cx: sel.x, cy: sel.y + sel.h },
          { key: 'se', cx: sel.x + sel.w, cy: sel.y + sel.h },
        ];
        const hitCorner = cornerDefs.find(
          (c) => Math.abs(world.x - c.cx) <= 10 && Math.abs(world.y - c.cy) <= 10
        );
        if (hitCorner) {
          const initialPositions = new Map([[sel.id, { x: sel.x, y: sel.y, w: sel.w, h: sel.h }]]);
          dragRef.current = {
            mode: 'resize',
            startScreenX: sx,
            startScreenY: sy,
            startPanX: pan.x,
            startPanY: pan.y,
            startWorldX: world.x,
            startWorldY: world.y,
            targetId: sel.id,
            resizeCorner: hitCorner.key,
            initialPositions,
          };
          return;
        }
      }
    }

    const hit = hitTest(world.x, world.y);
    if (hit) {
      const nextSelected = e.shiftKey
        ? selectedIds.includes(hit.id)
          ? selectedIds.filter((id) => id !== hit.id)
          : [...selectedIds, hit.id]
        : selectedIds.includes(hit.id)
          ? selectedIds
          : [hit.id];
      onSelectIds(nextSelected);

      if (editable) {
        const initialPositions = new Map<string, { x: number; y: number; w: number; h: number }>();
        for (const id of nextSelected) {
          const obj = objectMap.current.get(id);
          if (obj) initialPositions.set(id, { x: obj.x, y: obj.y, w: obj.w, h: obj.h });
        }
        dragRef.current = {
          mode: 'move',
          startScreenX: sx,
          startScreenY: sy,
          startPanX: pan.x,
          startPanY: pan.y,
          startWorldX: world.x,
          startWorldY: world.y,
          initialPositions,
        };
      }
    } else {
      onSelectIds([]);
      dragRef.current = {
        mode: 'marquee',
        startScreenX: sx,
        startScreenY: sy,
        startPanX: pan.x,
        startPanY: pan.y,
        startWorldX: world.x,
        startWorldY: world.y,
        marqueeRect: { x: world.x, y: world.y, w: 0, h: 0 },
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const world = screenToWorld(sx, sy);
    onCursorMove(world.x, world.y);

    const d = dragRef.current;
    if (d.mode === 'pan') {
      onPanChange({
        x: d.startPanX + (sx - d.startScreenX),
        y: d.startPanY + (sy - d.startScreenY),
      });
    } else if (d.mode === 'move' && d.initialPositions && editable) {
      const dx = world.x - d.startWorldX;
      const dy = world.y - d.startWorldY;
      d.initialPositions.forEach((init, id) => {
        onUpsertObject({ id, x: snap(init.x + dx), y: snap(init.y + dy) });
      });
    } else if (d.mode === 'resize' && d.targetId && d.initialPositions && editable) {
      const init = d.initialPositions.get(d.targetId);
      if (init) {
        const dx = world.x - d.startWorldX;
        const dy = world.y - d.startWorldY;
        const corner = d.resizeCorner ?? 'se';
        let nextX = init.x;
        let nextY = init.y;
        let nextW = init.w;
        let nextH = init.h;

        if (corner.includes('e')) nextW = Math.max(40, init.w + dx);
        if (corner.includes('s')) nextH = Math.max(40, init.h + dy);
        if (corner.includes('w')) {
          nextW = Math.max(40, init.w - dx);
          nextX = init.x + (init.w - nextW);
        }
        if (corner.includes('n')) {
          nextH = Math.max(40, init.h - dy);
          nextY = init.y + (init.h - nextH);
        }

        onUpsertObject({ id: d.targetId, x: nextX, y: nextY, w: nextW, h: nextH });
      }
    } else if (d.mode === 'marquee') {
      const x = Math.min(d.startWorldX, world.x);
      const y = Math.min(d.startWorldY, world.y);
      const w = Math.abs(world.x - d.startWorldX);
      const h = Math.abs(world.y - d.startWorldY);
      d.marqueeRect = { x, y, w, h };
      const hits = objects
        .filter((o) => o.type !== 'connector' && o.x >= x && o.y >= y && o.x + o.w <= x + w && o.y + o.h <= y + h)
        .map((o) => o.id);
      onSelectIds(hits);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (d.mode === 'connect' && editable) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = screenToWorld(sx, sy);
      const toHit = hitTest(world.x, world.y);
      const id = crypto.randomUUID();
      onUpsertObject({
        id,
        type: 'connector',
        x: d.startWorldX,
        y: d.startWorldY,
        w: world.x - d.startWorldX,
        h: world.y - d.startWorldY,
        fromId: d.connectFromId,
        toId: toHit && toHit.id !== d.connectFromId ? toHit.id : undefined,
        text: '',
      });
      onToolUsed();
    }
    dragRef.current.mode = 'none';
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!editable) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    const hit = hitTest(world.x, world.y);
    if (hit && hit.type !== 'connector') {
      setEditingId(hit.id);
      setEditingText(hit.text || '');
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const nextZoom = Math.min(4, Math.max(0.15, zoom * factor));
      const scaleChange = nextZoom / zoom;
      onPanChange({
        x: sx - (sx - pan.x) * scaleChange,
        y: sy - (sy - pan.y) * scaleChange,
      });
      onZoomChange(nextZoom);
    } else {
      onPanChange({
        x: pan.x - e.deltaX,
        y: pan.y - e.deltaY,
      });
    }
  };

  const editingObj = editingId ? objectMap.current.get(editingId) : undefined;

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[var(--bg-canvas)] select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        className={`block h-full w-full touch-none ${
          activeTool === 'hand' || spacePressed
            ? 'cursor-grab active:cursor-grabbing'
            : activeTool !== 'select'
              ? 'cursor-crosshair'
              : 'cursor-default'
        }`}
      />
      {editingObj && (
        <textarea
          autoFocus
          value={editingText}
          onChange={(e) => {
            setEditingText(e.target.value);
            onUpsertObject({ id: editingObj.id, text: e.target.value });
          }}
          onBlur={() => setEditingId(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setEditingId(null);
          }}
          style={{
            position: 'absolute',
            left: editingObj.x * zoom + pan.x + 8,
            top: editingObj.y * zoom + pan.y + 8,
            width: Math.max(100, editingObj.w * zoom - 16),
            height: Math.max(60, editingObj.h * zoom - 16),
            fontSize: `${(editingObj.fontSize || 14) * zoom}px`,
          }}
          className="resize-none rounded border-2 border-blue-500 bg-white/90 p-1.5 text-slate-900 shadow-lg outline-none"
        />
      )}
    </div>
  );
};
