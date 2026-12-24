import React, { useEffect, useState } from 'react';

function formatCategories(supplier) {
  if (Array.isArray(supplier.categories) && supplier.categories.length > 0) {
    return supplier.categories.join(', ');
  }
  if (typeof supplier.categories === 'string' && supplier.categories.trim()) {
    return supplier.categories;
  }
  return supplier.category || '—';
}

function formatContact(supplier) {
  const contactParts = [
    supplier.contact_name,
    supplier.phone,
    supplier.email || supplier.contact_email,
  ].filter(Boolean);

  return contactParts.length > 0 ? contactParts.join(' · ') : '—';
}

function AdminSuppliersPage({
  serverUrl = 'http://localhost:8000',
  adminEmail = '',
  adminUserId = '',
  styles = {},
  onLogout,
}) {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const loadPendingSuppliers = async () => {
    setLoading(true);
    setMessage('');
    setIsError(false);

    try {
      const headers = {};
      if (adminUserId) {
        headers['x-user-id'] = String(adminUserId);
      }

      const response = await fetch(`${serverUrl}/api/admin/suppliers/pending`, {
        headers,
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);
      } else {
        setMessage(data.detail || 'אירעה שגיאה בטעינת בקשות הספקים');
        setIsError(true);
      }
    } catch (err) {
      setMessage('לא ניתן להתחבר לשרת');
      setIsError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPendingSuppliers();
  }, [serverUrl, adminUserId]);

  return (
    <div style={styles.container} dir="rtl">
      <div style={{ ...styles.card, maxWidth: '880px' }}>
        <div style={localStyles.topBar}>
          <div style={styles.brandBadge} translate="no">
            👑 WeddHub Admin
          </div>
          <button
            type="button"
            onClick={loadPendingSuppliers}
            disabled={loading}
            style={{
              ...styles.logoutButton,
              marginTop: 0,
              opacity: loading ? 0.7 : 1,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'טוען...' : 'רענון רשימה'}
          </button>
        </div>

        <h1 style={styles.title}>בקשות ספקים ממתינות לאישור</h1>
        <p style={styles.subtitle}>
          מחובר כמנהל: <strong>{adminEmail || 'מנהל מערכת'}</strong>
          {' · '}
          ממתינות: <strong>{loading ? '...' : suppliers.length}</strong>
        </p>

        {message && (
          <div
            style={{
              ...styles.alertBox,
              backgroundColor: isError ? '#fef2f2' : '#f0fdf4',
              color: isError ? '#b91c1c' : '#15803d',
              borderColor: isError ? '#fecaca' : '#bbf7d0',
            }}
          >
            {message}
          </div>
        )}

        {!loading && !isError && suppliers.length === 0 && (
          <div style={localStyles.emptyBox}>
            אין כרגע בקשות ספקים ממתינות לאישור.
          </div>
        )}

        {!loading && !isError && suppliers.length > 0 && (
          <div style={localStyles.tableWrap}>
            <table style={localStyles.table}>
              <thead>
                <tr>
                  <th style={localStyles.th}>מזהה</th>
                  <th style={localStyles.th}>שם עסק</th>
                  <th style={localStyles.th}>קטגוריות</th>
                  <th style={localStyles.th}>יצירת קשר</th>
                  <th style={localStyles.th}>סטטוס</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((supplier, index) => (
                  <tr key={supplier.id ?? supplier.supplier_id ?? index}>
                    <td style={localStyles.td}>
                      {supplier.id ?? supplier.supplier_id ?? '—'}
                    </td>
                    <td style={localStyles.td}>
                      {supplier.business_name || supplier.name || '—'}
                    </td>
                    <td style={localStyles.td}>{formatCategories(supplier)}</td>
                    <td style={localStyles.td}>{formatContact(supplier)}</td>
                    <td style={localStyles.td}>
                      <span style={localStyles.statusPill}>
                        {supplier.status || 'pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {onLogout && (
          <button
            type="button"
            style={styles.logoutButton}
            onClick={onLogout}
          >
            התנתקות מהמערכת
          </button>
        )}
      </div>
    </div>
  );
}

const localStyles = {
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap',
  },
  emptyBox: {
    backgroundColor: '#faf8fe',
    border: '1px dashed #d5cbed',
    borderRadius: '12px',
    padding: '24px',
    textAlign: 'center',
    color: '#5f5773',
    fontSize: '14px',
  },
  tableWrap: {
    width: '100%',
    overflowX: 'auto',
    border: '1px solid #e2daf5',
    borderRadius: '12px',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'right',
    fontSize: '14px',
  },
  th: {
    padding: '12px 14px',
    backgroundColor: '#f6f4fc',
    color: '#4c3882',
    fontWeight: '700',
    borderBottom: '1px solid #e2daf5',
    whiteSpace: 'nowrap',
  },
  td: {
    padding: '12px 14px',
    color: '#2c2247',
    borderBottom: '1px solid #efeaf9',
  },
  statusPill: {
    display: 'inline-block',
    padding: '4px 10px',
    borderRadius: '999px',
    backgroundColor: '#fffbeb',
    color: '#92400e',
    border: '1px solid #fde68a',
    fontSize: '12px',
    fontWeight: '600',
  },
};

export default AdminSuppliersPage;