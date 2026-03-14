// ============================================================
// VoicemailDrop — button + template picker panel
// ============================================================

import { useState, useEffect } from 'react';
import { apiService } from '../../services';
import { tenantApi } from '../../services/tenantApiService';
import './VoicemailDrop.css';

interface Template {
  id: number;
  name: string;
  file_url: string;
  duration_secs: number;
}

export function VoicemailDrop() {
  const [open, setOpen] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [dropping, setDropping] = useState(false);
  const [result, setResult] = useState<'ok' | 'err' | null>(null);

  useEffect(() => {
    if (open && templates.length === 0) {
      tenantApi.listVoicemailTemplates().then((res) => {
        if (res.success && res.data) setTemplates(res.data.templates);
      });
    }
  }, [open]);

  const handleDrop = async (t: Template) => {
    setDropping(true);
    setResult(null);
    const res = await apiService.dropVoicemail(t.id);
    setDropping(false);
    setResult(res.success ? 'ok' : 'err');
    if (res.success) setTimeout(() => { setResult(null); setOpen(false); }, 1500);
  };

  return (
    <div className="vm-drop">
      <button
        className={`btn ${open ? 'btn-active' : ''}`}
        onClick={() => setOpen(!open)}
        title="Drop voicemail"
      >
        VM Drop
      </button>

      {open && (
        <div className="vm-drop-panel">
          <div className="vm-drop-header">
            <span>Select voicemail</span>
            {result === 'ok' && <span className="vm-ok">Dropped!</span>}
            {result === 'err' && <span className="vm-err">Failed</span>}
          </div>

          {templates.length === 0 ? (
            <div className="vm-empty">No templates — add in Admin &gt; Voicemail</div>
          ) : (
            templates.map((t) => (
              <button
                key={t.id}
                className="vm-template-btn"
                disabled={dropping}
                onClick={() => handleDrop(t)}
              >
                <span>{t.name}</span>
                {t.duration_secs > 0 && (
                  <span className="vm-duration">{t.duration_secs}s</span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
