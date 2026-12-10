import { route } from '../server/vercel-route.mjs';
import { handleTeam } from '../server/team.mjs';

export default route(handleTeam);
