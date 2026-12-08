import { route } from '../../server/vercel-route.mjs';
import { handleGenerate } from '../../server/demo-ai.mjs';

export default route(handleGenerate);
