// ============================================================
// LoginPanel — two-step agent login with campaign picker
// ============================================================

import { useState, useEffect, type FormEvent } from 'react';
import { usePhone } from '../../hooks';
import { apiService } from '../../services';
import type { CampaignInfo } from '../../types';
import {
  requestMicrophonePermission,
  queryMicrophonePermission,
  isMediaSupported,
  type PermissionStatus,
} from '../../services/mediaPermissions';
import './LoginPanel.css';

type Step = 'credentials' | 'campaign';

export function LoginPanel() {
  const { login, error } = usePhone();

  // Step 1 fields
  const [agentId, setAgentId] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');

  // Step 2 fields
  const [step, setStep] = useState<Step>('credentials');
  const [campaigns, setCampaigns] = useState<CampaignInfo[]>([]);
  const [selectedCampaign, setSelectedCampaign] = useState('');
  const [campaignSearch, setCampaignSearch] = useState('');

  // Loading / UX
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [micStatus, setMicStatus] = useState<PermissionStatus>('prompt');

  // Check microphone status on mount
  useEffect(() => {
    if (!isMediaSupported()) {
      setMicStatus('unsupported');
      return;
    }
    queryMicrophonePermission().then(setMicStatus);
  }, []);

  // Step 1 → fetch campaigns and move to step 2
  const handleNext = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFetchError(null);

    const res = await apiService.fetchCampaigns(agentId);
    setLoading(false);

    if (!res.success || !res.data) {
      setFetchError(res.error ?? 'Failed to fetch campaigns');
      return;
    }

    const list = res.data.campaigns;

    if (list.length === 0) {
      // No campaigns found — let ViciDial resolve it
      setFetchError(null);
      await doLogin();
      return;
    }

    // Always show campaign picker so agent can confirm their choice
    setCampaigns(list);
    setSelectedCampaign(list[0].id);
    setStep('campaign');
  };

  // Step 2 → login with selected campaign
  const handleCampaignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCampaign) return;
    await doLogin(selectedCampaign);
  };

  const doLogin = async (campaignId?: string) => {
    setLoading(true);

    // Check for tab conflict
    try {
      const checkConflict = (window as any).__checkTabConflict;
      if (checkConflict) {
        const hasConflict = await checkConflict();
        if (hasConflict) {
          setLoading(false);
          return;
        }
      }
    } catch {
      // ignore
    }

    // Request microphone permission if needed
    if (micStatus !== 'granted' && isMediaSupported()) {
      const result = await requestMicrophonePermission();
      setMicStatus(result);
      if (result === 'denied') {
        setLoading(false);
        return;
      }
    }

    await login({
      agentId,
      password,
      campaign: campaignId || undefined,
      phone: phone || undefined,
    });
    setLoading(false);
  };

  const goBack = () => {
    setStep('credentials');
    setCampaigns([]);
    setSelectedCampaign('');
    setCampaignSearch('');
    setFetchError(null);
  };

  const filteredCampaigns = campaigns.filter(
    (c) =>
      c.name.toLowerCase().includes(campaignSearch.toLowerCase()) ||
      c.id.toLowerCase().includes(campaignSearch.toLowerCase()),
  );

  return (
    <div className="login-panel">
      <h2>ASIS Connect</h2>
      <p className="login-subtitle">ViciDial WebRTC Agent Login</p>

      {/* Microphone warnings */}
      {micStatus === 'denied' && (
        <div className="login-mic-warning">
          <span>&#128263;</span> Microphone access is blocked. Enable it in your browser
          settings (click the lock icon in the address bar), then reload the page.
        </div>
      )}
      {micStatus === 'unsupported' && (
        <div className="login-mic-warning">
          <span>&#128266;</span> This browser does not support microphone access.
          Please use Chrome, Firefox, or Edge.
        </div>
      )}

      {/* Step indicator */}
      <div className="login-steps">
        <div className={`login-step ${step === 'credentials' ? 'active' : 'done'}`}>
          <span className="step-num">{step === 'credentials' ? '1' : '✓'}</span>
          <span className="step-label">Credentials</span>
        </div>
        <div className="step-connector" />
        <div className={`login-step ${step === 'campaign' ? 'active' : ''}`}>
          <span className="step-num">2</span>
          <span className="step-label">Campaign</span>
        </div>
      </div>

      {/* ── Step 1: Credentials ── */}
      {step === 'credentials' && (
        <form onSubmit={handleNext}>
          <label>
            Agent ID
            <input
              type="text"
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              required
              autoFocus
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>

          <label>
            Phone Extension
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 8001"
              required
            />
          </label>

          <button
            type="submit"
            disabled={loading || !agentId || !password || !phone || micStatus === 'denied'}
          >
            {loading ? 'Loading…' : 'Next →'}
          </button>
        </form>
      )}

      {/* ── Step 2: Campaign Picker ── */}
      {step === 'campaign' && (
        <form onSubmit={handleCampaignSubmit}>
          <div className="campaign-picker-header">
            <button type="button" className="back-btn" onClick={goBack}>
              ← Back
            </button>
            <span className="campaign-agent-badge">🧑‍💼 {agentId}</span>
          </div>

          <label>
            Select Campaign
            {campaigns.length > 4 && (
              <input
                type="text"
                className="campaign-search"
                value={campaignSearch}
                onChange={(e) => setCampaignSearch(e.target.value)}
                placeholder="🔍 Search campaigns…"
              />
            )}
          </label>

          <div className="campaign-list">
            {filteredCampaigns.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`campaign-card ${selectedCampaign === c.id ? 'selected' : ''}`}
                onClick={() => setSelectedCampaign(c.id)}
              >
                <div className="campaign-card-top">
                  <span className="campaign-card-name">{c.name}</span>
                  {selectedCampaign === c.id && <span className="campaign-check">✓</span>}
                </div>
                <div className="campaign-card-meta">
                  <span className="campaign-card-id">{c.id}</span>
                  <span className="campaign-card-dial">{c.dialMethod}</span>
                </div>
              </button>
            ))}
            {filteredCampaigns.length === 0 && (
              <div className="campaign-empty">No matching campaigns</div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !selectedCampaign}
          >
            {loading
              ? 'Logging in…'
              : micStatus === 'prompt'
              ? 'Allow Mic & Login'
              : `Login to ${selectedCampaign}`}
          </button>
        </form>
      )}

      {(error || fetchError) && (
        <p className="login-error">{error || fetchError}</p>
      )}
    </div>
  );
}
