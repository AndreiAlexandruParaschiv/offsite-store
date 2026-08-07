import { useState } from 'react';
import { WRITE_AUDIT_TYPES, type AuditUrlItem, type WriteAuditType } from '../types';

interface EditAuditsDialogProps {
  item: AuditUrlItem;
  onClose: () => void;
  onSubmit: (url: string, audits: string[]) => Promise<void>;
}

export function EditAuditsDialog({ item, onClose, onSubmit }: EditAuditsDialogProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set(item.audits ?? []));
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

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      await onSubmit(item.url, [...selected]);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to update audits');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true">
      <div className="dialog">
        <h2>Edit audits</h2>
        <p className="dialog__hint">{item.url}</p>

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

        {error ? <div className="dialog__result dialog__result--error">{error}</div> : null}

        <div className="dialog__actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={submit} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
