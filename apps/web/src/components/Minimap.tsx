import React from 'react';
import type { BoardObject } from '@mirro/shared';

interface MinimapProps {
  objects: BoardObject[];
  pan: { x: number; y: number };
  zoom: number;
  onPanTo: (worldX: number, worldY: number) => void;
}

export const Minimap: React.FC<MinimapProps> = ({ objects, pan, zoom, onPanTo }) => {
  const width = 164;
  const height = 104;

  let minX = -400;
  let minY = -300;
  let maxX = 1200;
  let maxY = 900;

  for (const o of objects) {
    if (o.type === 'connector') continue;
    minX = Math.min(minX, o.x - 100);
    minY = Math.min(minY, o.y - 100);
    maxX = Math.max(maxX, o.x + o.w + 100);
    maxY = Math.max(maxY, o.y + o.h + 100);
  }

  const worldW = Math.max(1, maxX - minX);
  const worldH = Math.max(1, maxY - minY);
  const scale = Math.min(width / worldW, height / worldH);

  const viewX = -pan.x / zoom;
  const viewY = -pan.y / zoom;
  const viewW = window.innerWidth / zoom;
  const viewH = window.innerHeight / zoom;

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const wx = minX + sx / scale;
    const wy = minY + sy / scale;
    onPanTo(wx, wy);
  };

  return (
    <div className="studio-panel hidden sm:block rounded-xl p-1.5">
      <svg
        width={width}
        height={height}
        onClick={handleClick}
        className="cursor-pointer rounded-lg bg-[#F6F4EF]"
      >
        {objects.map((o) => {
          if (o.type === 'connector') return null;
          return (
            <rect
              key={o.id}
              x={(o.x - minX) * scale}
              y={(o.y - minY) * scale}
              width={Math.max(2, o.w * scale)}
              height={Math.max(2, o.h * scale)}
              rx={1.5}
              fill={o.type === 'frame' ? '#E2DFD7' : o.color || '#FDE047'}
              stroke="#161618"
              strokeOpacity={0.2}
              strokeWidth={0.5}
            />
          );
        })}
        <rect
          x={(viewX - minX) * scale}
          y={(viewY - minY) * scale}
          width={Math.max(8, viewW * scale)}
          height={Math.max(8, viewH * scale)}
          fill="rgba(217, 78, 40, 0.08)"
          stroke="#D94E28"
          strokeWidth={1.25}
          rx={2}
        />
      </svg>
    </div>
  );
};
