import { useLocale } from '../../i18n/useLocale';
import { t } from '../../i18n/core';
import { categoryName } from '../../i18n/categories';
/** Shared saved classification labels; inactive relationships remain visible. */
import type { Category } from '../../api/library';
import { useState } from 'react';

export function CategoryChips({ categories }: { categories: Category[] }) {
  useLocale();
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? categories : categories.slice(0, 3);
  return (
    <span className="chip-list">
      {shown.map((item) => (
        <span key={item.id} className={`chip ${item.is_active ? '' : 'inactive'}`} dir="auto">
          {categoryName(item)}
          {!item.is_active && t(' (inactive)')}
        </span>
      ))}
      {!categories.length && <span className="muted">—</span>}
      {categories.length > 3 && (
        <button
          type="button"
          className="text-button chip-expander"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? t('Show fewer')
            : t('Show {{value0}} more', { value0: categories.length - 3 })}
        </button>
      )}
    </span>
  );
}
