import * as Y from 'yjs';

export type BoardRole = 'owner' | 'editor' | 'commenter' | 'viewer';

export type ObjectType =
  | 'sticky'
  | 'rect'
  | 'ellipse'
  | 'text'
  | 'connector'
  | 'frame';

export interface BoardObject {
  id: string;
  type: ObjectType;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  color?: string;
  strokeColor?: string;
  fontSize?: number;
  fromId?: string;
  toId?: string;
  zIndex?: number;
  frameId?: string;
  createdBy?: string;
  updatedAt?: number;
}

export const ROLE_RANK: Record<BoardRole, number> = {
  viewer: 1,
  commenter: 2,
  editor: 3,
  owner: 4,
};

export function hasMinRole(role: BoardRole | null | undefined, minRole: BoardRole): boolean {
  if (!role) return false;
  return ROLE_RANK[role] >= ROLE_RANK[minRole];
}

export function canView(role: BoardRole | null | undefined): boolean {
  return hasMinRole(role, 'viewer');
}

export function canComment(role: BoardRole | null | undefined): boolean {
  return hasMinRole(role, 'commenter');
}

export function canEdit(role: BoardRole | null | undefined): boolean {
  return hasMinRole(role, 'editor');
}

export function canAdmin(role: BoardRole | null | undefined): boolean {
  return hasMinRole(role, 'owner');
}

export const Y_OBJECTS_KEY = 'objects';
export const Y_META_KEY = 'meta';

export function getObjectsMap(doc: Y.Doc): Y.Map<Y.Map<unknown>> {
  return doc.getMap<Y.Map<unknown>>(Y_OBJECTS_KEY);
}

export function yMapToBoardObject(id: string, yObj: Y.Map<unknown>): BoardObject {
  return {
    id,
    type: (yObj.get('type') as ObjectType) ?? 'sticky',
    x: Number(yObj.get('x') ?? 0),
    y: Number(yObj.get('y') ?? 0),
    w: Number(yObj.get('w') ?? 160),
    h: Number(yObj.get('h') ?? 120),
    text: String(yObj.get('text') ?? ''),
    color: yObj.get('color') as string | undefined,
    strokeColor: yObj.get('strokeColor') as string | undefined,
    fontSize: yObj.get('fontSize') !== undefined ? Number(yObj.get('fontSize')) : undefined,
    fromId: yObj.get('fromId') as string | undefined,
    toId: yObj.get('toId') as string | undefined,
    zIndex: yObj.get('zIndex') !== undefined ? Number(yObj.get('zIndex')) : undefined,
    frameId: yObj.get('frameId') as string | undefined,
    createdBy: yObj.get('createdBy') as string | undefined,
    updatedAt: yObj.get('updatedAt') !== undefined ? Number(yObj.get('updatedAt')) : undefined,
  };
}

export function writeObjectToYMap(
  yObj: Y.Map<unknown>,
  data: Partial<BoardObject> & { id?: string }
): void {
  const fields: (keyof BoardObject)[] = [
    'type',
    'x',
    'y',
    'w',
    'h',
    'text',
    'color',
    'strokeColor',
    'fontSize',
    'fromId',
    'toId',
    'zIndex',
    'frameId',
    'createdBy',
    'updatedAt',
  ];
  for (const key of fields) {
    if (data[key] !== undefined) {
      yObj.set(key, data[key]);
    }
  }
}

export function docToObjectsArray(doc: Y.Doc): BoardObject[] {
  const objectsMap = getObjectsMap(doc);
  const result: BoardObject[] = [];
  objectsMap.forEach((yObj, id) => {
    if (yObj instanceof Y.Map) {
      result.push(yMapToBoardObject(id, yObj));
    }
  });
  result.sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
  return result;
}
