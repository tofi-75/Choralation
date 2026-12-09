/** The whole header and reading surface also support pulling down to dismiss. */
export function ReaderDismissHandle({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      className="reader-dismiss-handle"
      data-reader-dismiss
      aria-label="Close reader"
      title="Pull down to close"
      onClick={onClose}
    >
      <span aria-hidden="true" />
    </button>
  );
}
