// Which 3D scene a Bell Live slide shows: the one the cue names, or one that
// suits its kind. Plain data, so the call can check what it passes to guests.
export const SCENE_IDS = ['hero', 'lost', 'devices', 'steps', 'orbit', 'crowd', 'agent'];
const BY_KIND = { flow: 'steps', orbit: 'orbit', cta: 'hero', title: 'hero' };
export const sceneFor = (cue, kind) => (SCENE_IDS.includes(cue?.extra?.scene) ? cue.extra.scene : BY_KIND[kind] || 'hero');
