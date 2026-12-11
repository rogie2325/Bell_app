import { route } from '../server/vercel-route.mjs';
import { handleRecordings } from '../server/recordings.mjs';

export default route(handleRecordings);
