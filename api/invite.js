import { route } from '../server/vercel-route.mjs';
import { handleInvite } from '../server/bell-token-core.mjs';

export default route(handleInvite);
