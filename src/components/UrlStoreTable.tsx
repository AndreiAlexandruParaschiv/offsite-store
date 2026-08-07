import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import type { AuditUrlItem } from '../types';
import type { SortKey, SortOrder } from '../utils/urlStore';

interface UrlStoreTableProps {
  items: AuditUrlItem[];
  sortKey: SortKey;
  sortOrder: SortOrder;
  onSort: (key: SortKey) => void;
  onEdit: (item: AuditUrlItem) => void;
  onDelete: (item: AuditUrlItem) => void;
}

const formatDate = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
};

function SortHeader({
  label,
  column,
  sortKey,
  sortOrder,
  onSort,
}: {
  label: string;
  column: SortKey;
  sortKey: SortKey;
  sortOrder: SortOrder;
  onSort: (key: SortKey) => void;
}) {
  const active = sortKey === column;
  return (
    <th>
      <button type="button" className="th-sort" onClick={() => onSort(column)}>
        {label}
        {active ? (sortOrder === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : null}
      </button>
    </th>
  );
}

export function UrlStoreTable({
  items,
  sortKey,
  sortOrder,
  onSort,
  onEdit,
  onDelete,
}: UrlStoreTableProps) {
  return (
    <div className="table-shell">
      <table>
        <thead>
          <tr>
            <SortHeader label="URL" column="url" sortKey={sortKey} sortOrder={sortOrder} onSort={onSort} />
            <th>Audits</th>
            <th>Source</th>
            <SortHeader label="Updated" column="updatedAt" sortKey={sortKey} sortOrder={sortOrder} onSort={onSort} />
            <th>Updated by</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td className="empty-cell" colSpan={6}>
                No URLs
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr key={item.url}>
                <td className="url-cell" title={item.url}>
                  <a href={item.url} target="_blank" rel="noreferrer">
                    {item.url}
                  </a>
                </td>
                <td>
                  <span className="chips">
                    {(item.audits ?? []).map((audit) => (
                      <span key={audit} className="chip">
                        {audit}
                      </span>
                    ))}
                  </span>
                </td>
                <td>
                  <span className={`pill pill--${item.byCustomer ? 'customer' : 'system'}`}>
                    {item.byCustomer ? 'customer' : 'system'}
                  </span>
                </td>
                <td>{formatDate(item.updatedAt)}</td>
                <td>{item.updatedBy}</td>
                <td>
                  <span className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Edit audits"
                      onClick={() => onEdit(item)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title={
                        item.byCustomer
                          ? 'Delete URL'
                          : 'Only customer-added URLs can be deleted'
                      }
                      disabled={!item.byCustomer}
                      onClick={() => onDelete(item)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
