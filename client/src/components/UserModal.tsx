import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, X } from 'lucide-react';
import type { RoleName, User, UserStatus } from '../types';

interface UserModalProps {
  open: boolean;
  editingUser: User | null;
  actorRole: RoleName;
  onClose: () => void;
  onSubmit: (data: {
    fullName: string;
    email: string;
    password?: string;
    role: RoleName;
    jobTitle: string;
    department: string;
    phone: string;
    status: UserStatus;
  }) => Promise<void>;
}

export function UserModal({
  open,
  editingUser,
  actorRole,
  onClose,
  onSubmit,
}: UserModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RoleName>('member');
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<UserStatus>('active');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setError(null);
      if (editingUser) {
        setFullName(editingUser.fullName);
        setEmail(editingUser.email);
        setPassword('');
        setRole(editingUser.role);
        setJobTitle(editingUser.jobTitle);
        setDepartment(editingUser.department);
        setPhone(editingUser.phone);
        setStatus(editingUser.status);
      } else {
        setFullName('');
        setEmail('');
        setPassword('');
        setRole('member');
        setJobTitle('Software Engineer');
        setDepartment('Engineering');
        setPhone('+1 (415) 555-0190');
        setStatus('active');
      }
    }
  }, [open, editingUser]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Progressive enhancement fallback for browsers lacking <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        fullName,
        email,
        ...(editingUser ? {} : { password }),
        role,
        jobTitle,
        department,
        phone,
        status,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save user.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="modal-header">
        <h1 id={titleId}>{editingUser ? 'Edit User' : 'Add New User'}</h1>
        <button
          type="button"
          className="card-menu-trigger"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="modal-body">
          {error && (
            <div className="alert-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="field">
            <label htmlFor="modal-fullname">Full name *</label>
            <input
              id="modal-fullname"
              className="input"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              autoFocus
            />
          </div>

          {!editingUser && (
            <div className="field-row-2">
              <div className="field">
                <label htmlFor="modal-email">Email address *</label>
                <input
                  id="modal-email"
                  className="input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="modal-password">Temporary password *</label>
                <input
                  id="modal-password"
                  className="input"
                  type="password"
                  placeholder="Min 8 chars, # & !"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div className="field-row-2">
            <div className="field">
              <label htmlFor="modal-title">Job title</label>
              <input
                id="modal-title"
                className="input"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="modal-dept">Department</label>
              <select
                id="modal-dept"
                className="select"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              >
                <option value="Engineering">Engineering</option>
                <option value="Design">Design</option>
                <option value="Security">Security</option>
                <option value="Operations">Operations</option>
                <option value="Product">Product</option>
                <option value="General">General</option>
              </select>
            </div>
          </div>

          <div className="field-row-2">
            <div className="field">
              <label htmlFor="modal-role">Role</label>
              <select
                id="modal-role"
                className="select"
                value={role}
                onChange={(e) => setRole(e.target.value as RoleName)}
              >
                <option value="member">Member</option>
                <option value="manager">Manager</option>
                {actorRole === 'admin' && <option value="admin">Admin</option>}
              </select>
            </div>
            <div className="field">
              <label htmlFor="modal-status">Status</label>
              <select
                id="modal-status"
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value as UserStatus)}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="modal-phone">Phone</label>
            <input
              id="modal-phone"
              className="input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : editingUser ? 'Save changes' : 'Create user'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
