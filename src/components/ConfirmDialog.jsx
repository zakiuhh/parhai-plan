import { useEffect, useRef } from 'react'
import { Button } from './Button'

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null)
  const confirmingRef = useRef(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  function handleClose() {
    if (!confirmingRef.current) onCancel?.()
    confirmingRef.current = false
  }

  function handleConfirm() {
    confirmingRef.current = true
    onConfirm?.()
    dialogRef.current?.close()
  }

  return (
    <dialog className="confirm-dialog" ref={dialogRef} onClose={handleClose}>
      <div className="confirm-dialog__body">
        <h2>{title}</h2>
        <p>{message}</p>
        <div className="confirm-dialog__actions">
          <Button variant="outline" onClick={() => dialogRef.current?.close()}>{cancelLabel}</Button>
          <Button onClick={handleConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  )
}
