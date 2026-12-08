// Generated from iconSet.js: renders icon ids to SVG images for the 3D stage.
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import {
  Home as LHome,
  CloudLightning as LCloudLightning,
  Calendar as LCalendar,
  CalendarCheck as LCalendarCheck,
  Users as LUsers,
  User as LUser,
  Target as LTarget,
  TrendingUp as LTrendingUp,
  BarChart3 as LBarChart3,
  DollarSign as LDollarSign,
  Clock as LClock,
  Zap as LZap,
  ShieldCheck as LShieldCheck,
  Rocket as LRocket,
  Megaphone as LMegaphone,
  Mail as LMail,
  Phone as LPhone,
  MessageCircle as LMessageCircle,
  Search as LSearch,
  Settings as LSettings,
  Wrench as LWrench,
  Hammer as LHammer,
  Truck as LTruck,
  ShoppingCart as LShoppingCart,
  Store as LStore,
  Building2 as LBuilding2,
  MapPin as LMapPin,
  Globe as LGlobe,
  Smartphone as LSmartphone,
  Laptop as LLaptop,
  Camera as LCamera,
  Video as LVideo,
  Image as LImage,
  FileText as LFileText,
  ClipboardCheck as LClipboardCheck,
  CircleCheck as LCircleCheck,
  Star as LStar,
  Heart as LHeart,
  Award as LAward,
  Trophy as LTrophy,
  Gift as LGift,
  Lightbulb as LLightbulb,
  Brain as LBrain,
  Bot as LBot,
  Sparkles as LSparkles,
  Layers as LLayers,
  Workflow as LWorkflow,
  Repeat as LRepeat,
  RefreshCw as LRefreshCw,
  Filter as LFilter,
  Eye as LEye,
  Lock as LLock,
  Key as LKey,
  Handshake as LHandshake,
  Briefcase as LBriefcase,
  GraduationCap as LGraduationCap,
  Stethoscope as LStethoscope,
  Utensils as LUtensils,
  Car as LCar,
  Plane as LPlane,
  Leaf as LLeaf,
  Sun as LSun,
  Droplets as LDroplets,
  Flame as LFlame,
  Snowflake as LSnowflake,
  Wind as LWind,
  Umbrella as LUmbrella,
  Package as LPackage,
  Boxes as LBoxes,
  LineChart as LLineChart,
  PieChart as LPieChart,
  Percent as LPercent,
  Wallet as LWallet,
  CreditCard as LCreditCard,
  Receipt as LReceipt,
  Calculator as LCalculator,
  Headphones as LHeadphones,
  Mic as LMic,
  PenTool as LPenTool,
  Palette as LPalette,
  Code as LCode,
  Database as LDatabase,
  Cloud as LCloud,
  Server as LServer,
  Link as LLink,
  Share2 as LShare2,
  ThumbsUp as LThumbsUp,
  Bell as LBell,
  Flag as LFlag,
  Map as LMap,
  Compass as LCompass,
  Languages as LLanguages,
  Hourglass as LHourglass,
  Gauge as LGauge,
  Inbox as LInbox,
  Send as LSend,
  Timer as LTimer,
  TriangleAlert as LTriangleAlert,
  Ban as LBan,
  Scale as LScale,
  Sprout as LSprout,
  Factory as LFactory,
  HardHat as LHardHat,
  Paintbrush as LPaintbrush,
  Dumbbell as LDumbbell,
  Shirt as LShirt,
  Gem as LGem,
  Coffee as LCoffee,
  Baby as LBaby,
  Dog as LDog,
} from 'lucide-react';
import {
  siInstagram, siFacebook, siMeta, siGoogle, siGoogleads, siYoutube, siTiktok, siX, siHubspot, siShopify, siWordpress, siStripe, siGmail, siWhatsapp, siZoom, siMailchimp, siQuickbooks, siGoogleanalytics, siGooglemaps, siYelp, siPinterest, siSnapchat, siReddit, siApple, siAndroid, siNotion, siTrello, siAsana, siZapier, siAirtable, siFigma, siAnthropic, siSquarespace, siWix, siWebflow, siPaypal, siCalendly, siIntercom, siZendesk,
} from 'simple-icons';

// Aliased on import so names like Map never shadow JavaScript built-ins.
const LUCIDE = { Home: LHome, CloudLightning: LCloudLightning, Calendar: LCalendar, CalendarCheck: LCalendarCheck, Users: LUsers, User: LUser, Target: LTarget, TrendingUp: LTrendingUp, BarChart3: LBarChart3, DollarSign: LDollarSign, Clock: LClock, Zap: LZap, ShieldCheck: LShieldCheck, Rocket: LRocket, Megaphone: LMegaphone, Mail: LMail, Phone: LPhone, MessageCircle: LMessageCircle, Search: LSearch, Settings: LSettings, Wrench: LWrench, Hammer: LHammer, Truck: LTruck, ShoppingCart: LShoppingCart, Store: LStore, Building2: LBuilding2, MapPin: LMapPin, Globe: LGlobe, Smartphone: LSmartphone, Laptop: LLaptop, Camera: LCamera, Video: LVideo, Image: LImage, FileText: LFileText, ClipboardCheck: LClipboardCheck, CircleCheck: LCircleCheck, Star: LStar, Heart: LHeart, Award: LAward, Trophy: LTrophy, Gift: LGift, Lightbulb: LLightbulb, Brain: LBrain, Bot: LBot, Sparkles: LSparkles, Layers: LLayers, Workflow: LWorkflow, Repeat: LRepeat, RefreshCw: LRefreshCw, Filter: LFilter, Eye: LEye, Lock: LLock, Key: LKey, Handshake: LHandshake, Briefcase: LBriefcase, GraduationCap: LGraduationCap, Stethoscope: LStethoscope, Utensils: LUtensils, Car: LCar, Plane: LPlane, Leaf: LLeaf, Sun: LSun, Droplets: LDroplets, Flame: LFlame, Snowflake: LSnowflake, Wind: LWind, Umbrella: LUmbrella, Package: LPackage, Boxes: LBoxes, LineChart: LLineChart, PieChart: LPieChart, Percent: LPercent, Wallet: LWallet, CreditCard: LCreditCard, Receipt: LReceipt, Calculator: LCalculator, Headphones: LHeadphones, Mic: LMic, PenTool: LPenTool, Palette: LPalette, Code: LCode, Database: LDatabase, Cloud: LCloud, Server: LServer, Link: LLink, Share2: LShare2, ThumbsUp: LThumbsUp, Bell: LBell, Flag: LFlag, Map: LMap, Compass: LCompass, Languages: LLanguages, Hourglass: LHourglass, Gauge: LGauge, Inbox: LInbox, Send: LSend, Timer: LTimer, TriangleAlert: LTriangleAlert, Ban: LBan, Scale: LScale, Sprout: LSprout, Factory: LFactory, HardHat: LHardHat, Paintbrush: LPaintbrush, Dumbbell: LDumbbell, Shirt: LShirt, Gem: LGem, Coffee: LCoffee, Baby: LBaby, Dog: LDog };
const BRAND = { 'instagram': siInstagram, 'facebook': siFacebook, 'meta': siMeta, 'google': siGoogle, 'googleads': siGoogleads, 'youtube': siYoutube, 'tiktok': siTiktok, 'x': siX, 'hubspot': siHubspot, 'shopify': siShopify, 'wordpress': siWordpress, 'stripe': siStripe, 'gmail': siGmail, 'whatsapp': siWhatsapp, 'zoom': siZoom, 'mailchimp': siMailchimp, 'quickbooks': siQuickbooks, 'googleanalytics': siGoogleanalytics, 'googlemaps': siGooglemaps, 'yelp': siYelp, 'pinterest': siPinterest, 'snapchat': siSnapchat, 'reddit': siReddit, 'apple': siApple, 'android': siAndroid, 'notion': siNotion, 'trello': siTrello, 'asana': siAsana, 'zapier': siZapier, 'airtable': siAirtable, 'figma': siFigma, 'anthropic': siAnthropic, 'squarespace': siSquarespace, 'wix': siWix, 'webflow': siWebflow, 'paypal': siPaypal, 'calendly': siCalendly, 'intercom': siIntercom, 'zendesk': siZendesk };

const cache = new Map();

// Returns a loaded <img> for an icon id ('Rocket' or 'brand:instagram'), drawn in
// `color` (lucide) or the brand's own color (logos). Null for unknown ids.
export function iconImage(id, color = '#7c3aed') {
  const key = `${id}|${color}`;
  if (cache.has(key)) return cache.get(key);
  let svg = null;
  if (String(id).startsWith('brand:')) {
    const b = BRAND[id.slice(6)];
    if (b) svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96"><path fill="#${b.hex}" d="${b.path}"/></svg>`;
  } else if (LUCIDE[id]) {
    svg = renderToStaticMarkup(createElement(LUCIDE[id], { size: 96, color, strokeWidth: 2 }));
    if (!svg.includes('xmlns')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!svg) { cache.set(key, null); return null; }
  const promise = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  cache.set(key, promise);
  return promise;
}
