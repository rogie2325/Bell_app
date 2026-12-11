import { route } from '../server/vercel-route.mjs';
import { handleNotes } from '../server/notetakers.mjs';
import { withAiLimit } from '../server/ai-limit.mjs';

// only reading a meeting uses AI
export default route(withAiLimit(handleNotes, 5, (body) => body?.action === 'use'));
