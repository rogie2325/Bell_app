import { route } from '../../server/vercel-route.mjs';
import { handleGenerate } from '../../server/demo-ai.mjs';
import { withAiLimit } from '../../server/ai-limit.mjs';

export default route(withAiLimit(handleGenerate, 10));
