import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
/** The whole header and reading surface also support pulling down to dismiss. */
export function ReaderDismissHandle({ onClose }: { onClose: () => void }) {
  useLocale();
  return (
    <button
      type="button"
      className="reader-dismiss-handle"
      data-reader-dismiss
      aria-label={t('Close reader')}
      title={t('Pull down to close')}
      onClick={onClose}
    >
      <span aria-hidden="true" />
    </button>
  );
}
