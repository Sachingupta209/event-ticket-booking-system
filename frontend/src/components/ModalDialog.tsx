import { ReactNode, useEffect, useRef } from 'react';

interface ModalDialogProps {
  open: boolean;
  labelledBy: string;
  onClose: () => void;
  canClose?: boolean;
  children: ReactNode;
}

/**
 * Reusable native <dialog> wrapper that manages showModal/close lifecycle
 * and Escape cancellation cleanly.
 */
export function ModalDialog({
  open,
  labelledBy,
  onClose,
  canClose = true,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        if (canClose) onClose();
      }}
      className={
        open
          ? 'm-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl text-slate-900'
          : 'hidden'
      }
    >
      {open ? children : null}
    </dialog>
  );
}
