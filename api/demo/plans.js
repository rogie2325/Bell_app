import { route } from '../../server/vercel-route.mjs';
import { handlePlans } from '../../server/demo-ai.mjs';

export default route(handlePlans);
