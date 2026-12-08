// Edits that apply to one or many selected pieces at once: template pieces
// (look.parts, found by name or by position) and pieces the presenter added
// (look.layers). The bar chart ("chart") is edited through its numbers only.
import { cleanLook } from '../presentation/look';

export const identityOf = (p) => (p?.sel ? { sel: p.sel, fill: p.fill || undefined, inl: p.inl || undefined, name: p.label } : {});
export const isLayer = (look, part) => (look?.layers || []).some((l) => l.id === part);
// locked components (a chart, steps, connections) change through their fields only
export const editable = (p) => p && !['chart', 'steps', 'links'].includes(p.part);

// fn(current, piece, isLayer) returns the patch for each piece.
export function patchPieces(look, pieces, fn) {
  const cur = look || {};
  const list = pieces.filter(editable);
  const layerIds = new Set(list.filter((p) => isLayer(cur, p.part)).map((p) => p.part));
  const layers = (cur.layers || []).map((l) => {
    if (!layerIds.has(l.id)) return l;
    const piece = list.find((p) => p.part === l.id);
    return { ...l, ...fn(l, piece, true) };
  });
  const parts = { ...(cur.parts || {}) };
  for (const p of list) {
    if (layerIds.has(p.part)) continue;
    const now = parts[p.part] || {};
    parts[p.part] = { ...identityOf(p), ...now, ...fn(now, p, false) };
  }
  return cleanLook({ ...cur, layers, parts });
}

// Removes added pieces and takes template pieces off the slide.
export function deletePieces(look, pieces) {
  const cur = look || {};
  const ids = new Set(pieces.map((p) => p.part));
  const kept = { ...cur, layers: (cur.layers || []).filter((l) => !ids.has(l.id)) };
  return patchPieces(kept, pieces.filter((p) => !isLayer(cur, p.part)), () => ({ hidden: true }));
}

export const groupOf = (look, part) => (look?.groups || []).find((g) => g.members.some((m) => m.part === part)) || null;

export function groupPieces(look, pieces) {
  const cur = look || {};
  const ids = new Set(pieces.map((p) => p.part));
  // a piece belongs to one group at a time
  const others = (cur.groups || []).map((g) => ({ ...g, members: g.members.filter((m) => !ids.has(m.part)) })).filter((g) => g.members.length > 1);
  const id = `g${Math.random().toString(36).slice(2, 8)}`;
  const members = pieces.filter(editable).map((p) => ({ part: p.part, label: p.label, caps: p.caps, ...identityOf(p) }));
  return cleanLook({ ...cur, groups: [...others, { id, members }] });
}

export function ungroupPieces(look, pieces) {
  const cur = look || {};
  const ids = new Set(pieces.map((p) => p.part));
  return cleanLook({ ...cur, groups: (cur.groups || []).filter((g) => !g.members.some((m) => ids.has(m.part))) });
}
