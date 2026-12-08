import { route } from '../../server/vercel-route.mjs';
import { handleExtract } from '../../server/demo-ai.mjs';

export default route(handleExtract);
