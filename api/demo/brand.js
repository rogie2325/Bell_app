import { route } from '../../server/vercel-route.mjs';
import { handleBrand } from '../../server/brand.mjs';

export default route(handleBrand);
