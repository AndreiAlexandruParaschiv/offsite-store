import { useState } from 'react';
import { WRITE_AUDIT_TYPES, type WriteAuditType } from '../types';

interface AddUrlsDialogProps {
  onClose: () => void;
  onSubmit: (
    entries: { url: string; audits: string[]; byCustomer: boolean }[],
  ) => Promise<void>;
}

export function AddUrlsDialog({ onClose, onSubmit }: AddUrlsDialogProps) {
  const [urlsText, setUrlsText] = useState('');
  const [selected, setSelected] = useState<Set<WriteAuditType>>(new Set());
  const [byCustomer, setByCustomer] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggleAudit = (audit: WriteAuditType) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(audit)) {
        next.delete(audit);
      } else {
        next.add(audit);
      }
      return next;
    });
  };

  const parsedUrls = urlsText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const canSubmit = !busy && parsedUrls.length > 0;

  const submit = async () => {
    setError('');
    const audits = [...selected];
    const entries = parsedUrls.map((url) => ({ url, audits, byCustomer }));
    setBusy(true);
    try {
      await onSubmit(entries);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to add URLs');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true">
      <div className="dialog">
        <h2>Add URLs</h2>
        <p className="dialog__hint">One URL per line. This writes to live production data.</p>

        <div className="dialog__field">
          <label htmlFor="add-urls">URLs</label>
          <textarea
            id="add-urls"
            value={urlsText}
            onChange={(event) => setUrlsText(event.target.value)}
            placeholder={'https://example.com/page-a\nhttps://example.com/page-b'}
          />
        </div>

        <div className="dialog__field">
          <span>Audit types</span>
          <div className="checkbox-row">
            {WRITE_AUDIT_TYPES.map((audit) => (
              <label key={audit}>
                <input
                  type="checkbox"
                  checked={selected.has(audit)}
                  onChange={() => toggleAudit(audit)}
                />
                {audit}
              </label>
            ))}
          </div>
        </div>

        <div className="dialog__field">
          <div className="checkbox-row">
            <label>
              <input
                type="checkbox"
                checked={byCustomer}
                onChange={(event) => setByCustomer(event.target.checked)}
              />
              byCustomer (customer-added)
            </label>
          </div>
        </div>

        {error ? <div className="dialog__result dialog__result--error">{error}</div> : null}

        <div className="dialog__actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={submit} disabled={!canSubmit}>
            {busy ? 'Adding…' : `Add ${parsedUrls.length || ''} URL${parsedUrls.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
