import { ReactNode, useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

const sizes = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

/**
 * Native modal dialog: the browser supplies the focus trap, Escape, the inert
 * page behind it, and focus return. Clicking the backdrop deliberately does
 * nothing, because these dialogs hold forms and a stray click would close them.
 */
export function Modal({ isOpen, onClose, title, children, size = 'md' }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (isOpen && dialog && !dialog.open) {
      dialog.showModal();
      // React drops the `autofocus` attribute, so the browser would otherwise
      // land on the close button.
      dialog.querySelector<HTMLElement>('input, select, textarea')?.focus();
    }
    if (!isOpen && dialog?.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className={`dialog ${sizes[size]}`}
    >
      <div className="flex items-center justify-between gap-4 pl-6 pr-4 pt-5">
        <h1 id={titleId} className="text-xl font-semibold text-surface-50">
          {title}
        </h1>
        <button type="button" onClick={onClose} className="icon-button" aria-label="Close">
          <X size={18} />
        </button>
      </div>
      <div className="px-6 pt-4 pb-6">{children}</div>
    </dialog>
  );
}
