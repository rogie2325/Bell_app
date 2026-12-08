import React from 'react';
import { CRM_PROVIDERS } from './crmProviders';

export function CrmLogo({ provider, size = 30 }) {
  return (
    <span className="bd-crm-logo" style={{ width: size, height: size }} title={provider.name}>
      {provider.icon ? (
        <svg viewBox="0 0 24 24" width={size * 0.56} height={size * 0.56} aria-hidden="true">
          <path d={provider.icon.path} fill={provider.color} />
        </svg>
      ) : (
        <span className="bd-crm-mono" style={{ color: provider.color, fontSize: size * 0.46 }}>{provider.mono}</span>
      )}
    </span>
  );
}

// Overlapping avatar-style stack: first three logos, then "+N".
export function CrmLogoStack({ size = 24 }) {
  const shown = CRM_PROVIDERS.slice(0, 3);
  const rest = CRM_PROVIDERS.length - shown.length;
  return (
    <span className="bd-crm-stack" aria-hidden="true">
      {shown.map((p) => <CrmLogo key={p.id} provider={p} size={size} />)}
      {rest > 0 && <span className="bd-crm-logo more" style={{ width: size, height: size, fontSize: size * 0.42 }}>+{rest}</span>}
    </span>
  );
}
