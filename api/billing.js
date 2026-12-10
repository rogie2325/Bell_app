import { route } from '../server/vercel-route.mjs';
import { handleBilling } from '../server/billing.mjs';

export default route(handleBilling);
