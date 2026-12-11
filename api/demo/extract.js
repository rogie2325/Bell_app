import { route } from '../../server/vercel-route.mjs';
import { handleExtract } from '../../server/demo-ai.mjs';
import { withAiLimit } from '../../server/ai-limit.mjs';

export default route(withAiLimit(handleExtract, 3));
