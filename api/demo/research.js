import { route } from '../../server/vercel-route.mjs';
import { handleResearch } from '../../server/demo-research.mjs';
import { withAiLimit } from '../../server/ai-limit.mjs';

export default route(withAiLimit(handleResearch, 30));
