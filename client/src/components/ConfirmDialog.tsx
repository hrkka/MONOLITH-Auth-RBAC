import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onCancel();
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="modal-header">
        <h1 id={titleId}>{title}</h1>
        <button
          type="button"
          className="card-menu-trigger"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>
      </div>
      <div className="modal-body">
        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
          {description}
        </p>
      </div>
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          autoFocus
          onClick={() => dialogRef.current?.close()}
        >
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={loading}
          onClick={onConfirm}
        >
          {loading ? 'Deleting...' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
