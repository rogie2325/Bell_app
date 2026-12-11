import { route } from '../server/vercel-route.mjs';
import { handleSendLink } from '../server/send-link.mjs';

export default route(handleSendLink);
