import { route } from '../server/vercel-route.mjs';
import { handleNotes } from '../server/notetakers.mjs';

export default route(handleNotes);
