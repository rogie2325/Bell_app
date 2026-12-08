import { route } from '../../server/vercel-route.mjs';
import { handleResearch } from '../../server/demo-research.mjs';

export default route(handleResearch);
