import { route } from '../../server/vercel-route.mjs';
import { handleAssist } from '../../server/demo-ai.mjs';
import { withAiLimit } from '../../server/ai-limit.mjs';

export default route(withAiLimit(handleAssist, 1));
