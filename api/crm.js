import { route } from '../server/vercel-route.mjs';
import { handleCrm } from '../server/crm.mjs';

export default route(handleCrm);
