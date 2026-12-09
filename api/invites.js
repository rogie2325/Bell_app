import { route } from '../server/vercel-route.mjs';
import { handleInvites } from '../server/invites.mjs';

export default route(handleInvites);
