// ============================================================
// CustomerInfo — lead/customer details shown during active call
// ============================================================

import { useEffect, useState } from 'react';
import { usePhone } from '../../hooks';
import { apiService } from '../../services';
import './CustomerInfo.css';

interface LeadData {
  found: boolean;
  leadId?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  address1?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  comments?: string;
  status?: string;
  lastCallTime?: string;
}

export function CustomerInfo() {
  const { currentCall } = usePhone();
  const [lead, setLead] = useState<LeadData | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    if (!currentCall?.remoteNumber) {
      setLead(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    apiService
      .getLeadInfo(currentCall.remoteNumber)
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setLead(res.data as LeadData);
        } else {
          setLead({ found: false, phone: currentCall.remoteNumber });
        }
      })
      .catch(() => {
        if (!cancelled) setLead({ found: false, phone: currentCall.remoteNumber });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [currentCall?.remoteNumber]);

  if (!currentCall) return null;

  return (
    <div className="customer-info">
      <div className="ci-header" onClick={() => setExpanded(!expanded)}>
        <span className="ci-icon">👤</span>
        <span className="ci-title">Customer Info</span>
        <span className={`ci-chevron ${expanded ? 'ci-expanded' : ''}`}>▸</span>
      </div>

      {expanded && (
        <div className="ci-body">
          {loading ? (
            <div className="ci-loading">Looking up customer…</div>
          ) : lead?.found ? (
            <div className="ci-fields">
              {lead.firstName || lead.lastName ? (
                <InfoRow label="Name" value={`${lead.firstName ?? ''} ${lead.lastName ?? ''}`.trim()} />
              ) : null}
              <InfoRow label="Phone" value={lead.phone} />
              {lead.email && <InfoRow label="Email" value={lead.email} />}
              {lead.city && (
                <InfoRow
                  label="Location"
                  value={[lead.city, lead.state, lead.country].filter(Boolean).join(', ')}
                />
              )}
              {lead.status && <InfoRow label="Status" value={lead.status} />}
              {lead.lastCallTime && <InfoRow label="Last Call" value={lead.lastCallTime} />}
              {lead.comments && (
                <div className="ci-comments">
                  <span className="ci-label">Notes</span>
                  <span className="ci-comment-text">{lead.comments}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="ci-not-found">
              <span>No customer record found for</span>
              <strong>{currentCall.remoteNumber}</strong>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="ci-row">
      <span className="ci-label">{label}</span>
      <span className="ci-value">{value}</span>
    </div>
  );
}
