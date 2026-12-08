import { route } from '../server/vercel-route.mjs';
import { handleToken } from '../server/bell-token-core.mjs';

export default route(handleToken);
