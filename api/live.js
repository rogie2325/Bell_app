import { route } from '../server/vercel-route.mjs';
import { handleLive } from '../server/live.mjs';

export default route(handleLive);
