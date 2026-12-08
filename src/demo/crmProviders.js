import { siHubspot, siZoho } from 'simple-icons';

// CRM providers shown in the import picker. HubSpot and Salesforce connect through Nango.
// Brands without an official mark in simple-icons use a monogram in brand color.
export const CRM_PROVIDERS = [
  { id: 'hubspot', name: 'HubSpot', icon: siHubspot, color: '#FF7A59', available: true },
  { id: 'salesforce', name: 'Salesforce', mono: 'S', color: '#00A1E0', available: true },
  { id: 'pipedrive', name: 'Pipedrive', mono: 'P', color: '#1B1B1B' },
  { id: 'zoho', name: 'Zoho CRM', icon: siZoho, color: '#E42527' },
];
