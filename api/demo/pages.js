import { route } from '../../server/vercel-route.mjs';
import { handlePages } from '../../server/demo-ai.mjs';
import { withAiLimit } from '../../server/ai-limit.mjs';

export default route(withAiLimit(handlePages, 10));
