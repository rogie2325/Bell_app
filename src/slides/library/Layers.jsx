// What the presenter changed by hand, on top of the template: pieces moved,
// resized or hidden (applied as scoped CSS on the pieces' data-part ids, so
// every template and library style takes them without changes), text pieces
// recoloured, and pieces they added (text, shape, image, icon), each with a
// ready-made entrance.
import React from 'react';
import { Img } from 'remotion';
import Icon from '../Icon';
import { ease, pop } from '../motion';
import { onColor, photoStyle } from '../templates/helpers';
import { CONDENSED, GROTESK, INTER, MONO, POPPINS, SERIF, TIMES } from '../fonts';

const SAFE_ID = /^[a-z0-9-]{1,24}$/;
const RADII = { square: 0, soft: 14, round: 34 };
// fonts a presenter can pick for any text (see TEXT_FONTS in presentation/look.js)
const FONT_FAMILY = { inter: INTER, grotesk: GROTESK, poppins: POPPINS, serif: SERIF, times: TIMES, condensed: CONDENSED, mono: MONO };
// a presenter's text style as CSS declarations (font, weight, italic, caps, alignment, spacing, line height)
function typeCss(p) {
  const d = [];
  if (FONT_FAMILY[p.font]) d.push(`font-family: ${FONT_FAMILY[p.font]} !important`);
  if (p.weight) d.push(`font-weight: ${p.weight} !important`);
  if (p.italic) d.push('font-style: italic !important');
  if (p.upper) d.push('text-transform: uppercase !important');
  if (p.align) d.push(`text-align: ${p.align} !important`, `justify-content: ${{ left: 'flex-start', center: 'center', right: 'flex-end' }[p.align]} !important`);
  if (p.track) d.push(`letter-spacing: ${p.track}em !important`);
  if (p.lh) d.push(`line-height: ${p.lh} !important`);
  return d.join('; ');
}

// CSS for moved, resized, hidden and recoloured pieces, limited to one slide.
export function PlacedStyles({ scope, look }) {
  const parts = look?.parts || {};
  const rules = [];
  // whole-slide tile color and corners reach every tile and card on any
  // template; a piece's own color or corners (set below) still win
  const S = `[data-scope="${scope}"]`;
  if (look?.color) {
    rules.push(`${S} [data-edit~="color"]:not([data-edit~="text"]):not([data-edit="layer"]) { background: ${look.color} !important; color: ${onColor(look.color)} !important; }`);
  }
  if (look?.shape) rules.push(`${S} [data-edit~="shape"]:not([data-edit="layer"]) { border-radius: ${RADII[look.shape]}px !important; }`);
  for (const [id, p] of Object.entries(parts)) {
    if (!SAFE_ID.test(id)) continue;
    const sel = p.sel ? `[data-scope="${scope}"] ${p.sel}` : `[data-scope="${scope}"] [data-part="${id}"]`;
    // single pricing cards move with their group, never on their own
    const locked = /^((plan|bar|step|chip)-\d+|hub|phone)$/.test(id);
    const moved = !locked && (p.x || p.y || (p.s && p.s !== 1));
    if (moved) rules.push(`${sel} { transform: translate(${p.x || 0}px, ${p.y || 0}px) scale(${p.s || 1}) !important; }`);
    if (p.hidden && !locked) rules.push(`${sel} { visibility: hidden !important; }`);
    const type = typeCss(p);
    if (type) rules.push(p.sel ? `${sel}, ${sel} * { ${type}; }` : `${sel}[data-edit~="text"], ${sel}[data-edit~="text"] * { ${type}; }`);
    if (!p.sel && p.shape && !locked) rules.push(`${sel}[data-edit~="shape"] { border-radius: ${RADII[p.shape]}px !important; }`);
    if (!p.sel && p.color && !locked) rules.push(`${sel}[data-edit~="color"]:not([data-edit~="text"]) { background: ${p.color} !important; color: ${onColor(p.color)} !important; }`);
    if (p.sel) {
      // words set inline cannot move or scale until they are their own box
      if (p.inl && (moved || p.shape)) rules.push(`${sel} { display: inline-block; }`);
      // an element picked by position: a box takes the colour as its fill, words as their colour
      if (p.color && p.fill) rules.push(`${sel} { background: ${p.color} !important; }`);
      if (p.color && !p.fill) rules.push(`${sel}, ${sel} * { color: ${p.color} !important; }`);
      if (p.shape) rules.push(`${sel} { border-radius: ${RADII[p.shape]}px !important; overflow: hidden; }`);
    } else if (p.color) {
      // a colour on a named text piece recolours its words
      rules.push(`${sel}[data-edit~="text"], ${sel}[data-edit~="text"] * { color: ${p.color} !important; }`);
    }
  }
  if (!rules.length) return null;
  return <style>{rules.join('\n')}</style>;
}

function entrance(anim, frame, delay) {
  if (anim === 'none') return {};
  if (anim === 'pop') return { scale: String(Math.max(0, pop(frame, delay, 22))), opacity: ease(frame, delay, 8) };
  const t = ease(frame, delay, 22);
  if (anim === 'fade') return { opacity: t };
  if (anim === 'slide') return { opacity: t, translate: `${(1 - t) * -60}px 0px` };
  return { opacity: t, translate: `0px ${(1 - t) * 34}px` };
}

const radiusFor = (shape, h) => (shape === 'circle' ? '50%' : shape === 'pill' ? h / 2 : 18);

// Pieces the presenter added, drawn above the slide in the template's fonts.
export function Layers({ layers, T, accent, frame }) {
  if (!layers?.length) return null;
  return layers.map((l) => {
    const box = { position: 'absolute', left: l.x, top: l.y, width: l.w, height: l.h, ...entrance(l.anim, frame, l.delay ?? 10), ...(l.hidden ? { visibility: 'hidden' } : {}) };
    const attrs = { 'data-part': l.id, 'data-edit': 'layer', 'data-label': { text: 'Your text', shape: 'Your shape', image: 'Your image', icon: 'Your icon' }[l.type] };
    if (l.type === 'text') {
      return (
        <div key={l.id} {...attrs} style={{ ...box, height: 'auto', minHeight: l.h, fontFamily: FONT_FAMILY[l.font] || (l.font === 'body' ? T.body : T.head), fontWeight: l.weight || (l.bold ? 700 : l.font === 'body' ? 400 : T.headWeight), fontStyle: l.italic ? 'italic' : 'normal', textTransform: l.upper ? 'uppercase' : 'none', letterSpacing: l.track ? `${l.track}em` : l.font === 'head' ? T.headTrack : 0, fontSize: l.size, lineHeight: l.lh || 1.15, color: l.color || T.ink, textAlign: l.align, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {l.text}
        </div>
      );
    }
    if (l.type === 'shape') {
      return <div key={l.id} {...attrs} style={{ ...box, borderRadius: radiusFor(l.shape, l.h), background: l.color || accent }} />;
    }
    if (l.type === 'image') {
      return (
        <div key={l.id} {...attrs} style={{ ...box, borderRadius: radiusFor(l.shape, l.h), overflow: 'hidden' }}>
          <Img src={l.photo} style={photoStyle(l.frame)} />
        </div>
      );
    }
    const c = l.color || accent;
    return (
      <div key={l.id} {...attrs} style={{ ...box, display: 'grid', placeItems: 'center', borderRadius: '50%', background: l.bare ? 'transparent' : c }}>
        <Icon id={l.icon} size={Math.round(Math.min(l.w, l.h) * (l.bare ? 0.9 : 0.5))} color={l.bare ? c : onColor(c)} strokeWidth={l.bare ? 1.6 : 1.8} />
      </div>
    );
  });
}
