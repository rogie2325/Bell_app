// Icons the AI may assign to cues, steps, and orbit items. Plain data so both
// the server (prompt + validation) and the browser (rendering) can import it.
// Lucide names render as outline icons; "brand:<slug>" renders a real logo.
export const ICONS = (
  'Home CloudLightning Calendar CalendarCheck Users User Target TrendingUp BarChart3 DollarSign Clock Zap ShieldCheck '
  + 'Rocket Megaphone Mail Phone MessageCircle Search Settings Wrench Hammer Truck ShoppingCart Store Building2 MapPin '
  + 'Globe Smartphone Laptop Camera Video Image FileText ClipboardCheck CircleCheck Star Heart Award Trophy Gift '
  + 'Lightbulb Brain Bot Sparkles Layers Workflow Repeat RefreshCw Filter Eye Lock Key Handshake Briefcase '
  + 'GraduationCap Stethoscope Utensils Car Plane Leaf Sun Droplets Flame Snowflake Wind Umbrella Package Boxes '
  + 'LineChart PieChart Percent Wallet CreditCard Receipt Calculator Headphones Mic PenTool Palette Code Database '
  + 'Cloud Server Link Share2 ThumbsUp Bell Flag Map Compass Languages Hourglass Gauge Inbox Send Timer TriangleAlert '
  + 'Ban Scale Sprout Factory HardHat Paintbrush Dumbbell Shirt Gem Coffee Baby Dog'
).split(' ');

export const BRANDS = (
  'instagram facebook meta google googleads youtube tiktok x hubspot shopify wordpress stripe gmail whatsapp zoom '
  + 'mailchimp quickbooks googleanalytics googlemaps yelp pinterest snapchat reddit apple android notion trello asana '
  + 'zapier airtable figma anthropic squarespace wix webflow paypal calendly intercom zendesk'
).split(' ');

const ICON_SET = new Set(ICONS);
const BRAND_SET = new Set(BRANDS);

// Accepts "Rocket" or "brand:instagram"; returns a valid id or ''.
export function cleanIcon(v) {
  const s = String(v || '').trim();
  if (s.startsWith('brand:')) return BRAND_SET.has(s.slice(6).toLowerCase()) ? `brand:${s.slice(6).toLowerCase()}` : '';
  return ICON_SET.has(s) ? s : '';
}

export const KIND_DEFAULT_ICON = { title: 'Sparkles', stat: 'TrendingUp', flow: 'Workflow', bars: 'BarChart3', orbit: 'Layers', cta: 'Rocket' };
