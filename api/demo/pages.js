import { route } from '../../server/vercel-route.mjs';
import { handlePages } from '../../server/demo-ai.mjs';


export default route(handlePages);
