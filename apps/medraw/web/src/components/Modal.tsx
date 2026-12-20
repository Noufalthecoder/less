import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

export function Modal({ title, onClose, children, footer }: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="hms-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="hms-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="hms-modal-header">
          <h2>{title}</h2>
          <button type="button" className="hms-btn-icon" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="hms-modal-body">{children}</div>
        {footer && <div className="hms-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
