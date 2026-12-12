import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';

const PdfSheet = lazy(() => import('./PdfSheet'));

function Preview({ url, title }: { url: string; title: string }) {
  useLocale();
  const [failed, setFailed] = useState(false);
  const onFailure = useCallback(() => setFailed(true), []);
  return failed ? (
    <p className="notice" role="alert">
      {t(
        'This PDF is unavailable or could not be read. Select a replacement below; the existing attachment stays unchanged until you save.',
      )}
    </p>
  ) : (
    <Suspense fallback={<p role="status">{t('Loading PDF preview…')}</p>}>
      <PdfSheet url={url} title={title} onFailure={onFailure} />
    </Suspense>
  );
}

export function PdfAttachmentPreview({
  file,
  existingUrl,
  title,
}: {
  file: File | null;
  existingUrl?: string;
  title: string;
}) {
  useLocale();
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const url = file ? (preview?.file === file ? preview.url : undefined) : existingUrl;
  return url ? (
    <div className="pdf-edit-preview" aria-label={t('PDF attachment preview')}>
      <Preview key={url} url={url} title={title} />
    </div>
  ) : null;
}
