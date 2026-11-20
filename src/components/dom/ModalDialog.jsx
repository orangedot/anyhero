import React, { useEffect, useRef } from 'react';

/**
 * Native top-layer modal dialog wrapper supporting centered modal and bottom-sheet variants,
 * Esc/back-gesture dismissal, and click-outside light-dismiss fallback for Safari.
 */
export default function ModalDialog({
  isOpen = true,
  onClose,
  titleId,
  ariaLabel,
  variant = 'modal',
  className = '',
  children
}) {
  const dialogRef = useRef(null);

  // Sync open state with showModal() / close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Listen for native close event and reset returnValue to avoid stale state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (onClose) onClose();
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  // Light-dismiss fallback when <dialog closedby="any"> is unsupported (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      aria-label={titleId ? undefined : ariaLabel}
      className={`studio-dialog ${variant === 'sheet' ? 'is-sheet' : ''} ${className}`.trim()}
    >
      {children}
    </dialog>
  );
}
