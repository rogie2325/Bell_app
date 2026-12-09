import { route } from '../server/vercel-route.mjs';
import { handleRoom } from '../server/bell-token-core.mjs';

export default route(handleRoom);
