import { route } from '../server/vercel-route.mjs';
import { handleCalendar } from '../server/calendar.mjs';

export default route(handleCalendar);
