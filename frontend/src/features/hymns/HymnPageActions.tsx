import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
import { Link, NavLink, useNavigate } from 'react-router';

export function HymnPageActions({ confirmLeave }: { confirmLeave?: () => Promise<boolean> }) {
  useLocale();
  const navigate = useNavigate();
  return (
    <div className="hymn-page-actions">
      <Link
        className="button secondary"
        to="/hymns/mine"
        onClick={async (event) => {
          if (!confirmLeave) return;
          event.preventDefault();
          if (await confirmLeave()) navigate('/hymns/mine');
        }}
      >
        {t('My hymns')}
      </Link>
      <NavLink className="button primary" to="/hymns/new" end>
        {t('Add hymn')}
      </NavLink>
    </div>
  );
}
