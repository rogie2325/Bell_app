import { route } from '../../server/vercel-route.mjs';
import { handleAssist } from '../../server/demo-ai.mjs';

export default route(handleAssist);
