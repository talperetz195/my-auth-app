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
  const [busySupplierId, setBusySupplierId] = useState(null);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  // סטייט לחלונית סיבת הדחייה
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [modalError, setModalError] = useState('');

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

  const openRejectModal = (supplier) => {
    setModalError('');
    setRejectionReason('');
    setRejectTarget(supplier);
  };

  const closeRejectModal = () => {
    const targetId = rejectTarget?.id ?? rejectTarget?.supplier_id;
    if (targetId !== undefined && busySupplierId === targetId) {
      return;
    }
    setRejectTarget(null);
    setRejectionReason('');
    setModalError('');
  };

  const handleDecision = async (supplier, decision, reason = null) => {
    const supplierId = supplier.id ?? supplier.supplier_id;
    if (supplierId === undefined || supplierId === null) {
      setMessage('חסר מזהה ספק לעדכון');
      setIsError(true);
      return;
    }

    if (!adminUserId) {
      setMessage('חסר מזהה מנהל (x-user-id) לביצוע הפעולה');
      setIsError(true);
      return;
    }

    setBusySupplierId(supplierId);
    setMessage('');
    setIsError(false);
    setModalError('');

    try {
      const body = { decision };
      if (decision === 'rejected') {
        body.rejection_reason = (reason || '').trim() || null;
      }

      const response = await fetch(
        `${serverUrl}/api/admin/suppliers/${supplierId}/decision`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': String(adminUserId),
          },
          body: JSON.stringify(body),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errText = data.detail || 'עדכון הסטטוס נכשל';
        if (decision === 'rejected' && rejectTarget) {
          setModalError(errText);
        } else {
          setMessage(errText);
          setIsError(true);
        }
        return;
      }

      setSuppliers((prev) =>
        prev.filter((item) => (item.id ?? item.supplier_id) !== supplierId)
      );

      const businessName = supplier.business_name || supplier.name || `#${supplierId}`;
      setMessage(
        decision === 'approved'
          ? `הספק "${businessName}" אושר והרשאתו עודכנה.`
          : `בקשת הספק "${businessName}" נדחתה.`
      );
      setIsError(false);
      setRejectTarget(null);
      setRejectionReason('');
    } catch (err) {
      const errText = 'לא ניתן להתחבר לשרת לעדכון הסטטוס';
      if (decision === 'rejected' && rejectTarget) {
        setModalError(errText);
      } else {
        setMessage(errText);
        setIsError(true);
      }
    } finally {
      setBusySupplierId(null);
    }
  };

  const handleConfirmReject = (e) => {
    e.preventDefault();
    if (!rejectTarget) return;

    const trimmed = rejectionReason.trim();
    if (!trimmed) {
      setModalError('נא להזין סיבת דחייה לפני האישור.');
      return;
    }

    handleDecision(rejectTarget, 'rejected', trimmed);
  };

  return (
    <div style={styles.container} dir="rtl">
      <div style={{ ...styles.card, maxWidth: '980px' }}>
        <div style={localStyles.topBar}>
          <div style={styles.brandBadge} translate="no">
            👑 WeddHub Admin
          </div>
          <button
            type="button"
            onClick={loadPendingSuppliers}
            disabled={loading || busySupplierId !== null}
            style={{
              ...styles.logoutButton,
              marginTop: 0,
              opacity: loading || busySupplierId !== null ? 0.7 : 1,
              cursor:
                loading || busySupplierId !== null ? 'not-allowed' : 'pointer',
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
                  <th style={localStyles.th}>פעולות</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((supplier, index) => {
                  const supplierId = supplier.id ?? supplier.supplier_id;
                  const isBusy =
                    supplierId !== undefined &&
                    supplierId !== null &&
                    busySupplierId === supplierId;

                  return (
                    <tr key={supplierId ?? index}>
                      <td style={localStyles.td}>{supplierId ?? '—'}</td>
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
                      <td style={localStyles.td}>
                        <div style={localStyles.actionsWrap}>
                          <button
                            type="button"
                            disabled={isBusy || busySupplierId !== null}
                            onClick={() => handleDecision(supplier, 'approved')}
                            style={{
                              ...localStyles.approveBtn,
                              opacity:
                                isBusy || busySupplierId !== null ? 0.65 : 1,
                              cursor:
                                isBusy || busySupplierId !== null
                                  ? 'not-allowed'
                                  : 'pointer',
                            }}
                          >
                            {isBusy ? 'מעדכן...' : 'אישור'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || busySupplierId !== null}
                            onClick={() => openRejectModal(supplier)}
                            style={{
                              ...localStyles.rejectBtn,
                              opacity:
                                isBusy || busySupplierId !== null ? 0.65 : 1,
                              cursor:
                                isBusy || busySupplierId !== null
                                  ? 'not-allowed'
                                  : 'pointer',
                            }}
                          >
                            דחייה
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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

      {rejectTarget && (
        <div style={localStyles.modalBackdrop} role="dialog" aria-modal="true">
          <div style={localStyles.modalCard}>
            <h2 style={localStyles.modalTitle}>דחיית בקשת ספק</h2>
            <p style={localStyles.modalSubtitle}>
              ספק:{' '}
              <strong>
                {rejectTarget.business_name ||
                  rejectTarget.name ||
                  `#${rejectTarget.id ?? rejectTarget.supplier_id}`}
              </strong>
            </p>

            <form onSubmit={handleConfirmReject}>
              <label
                htmlFor="rejection-reason-input"
                style={localStyles.modalLabel}
              >
                סיבת הדחייה
              </label>
              <textarea
                id="rejection-reason-input"
                rows={4}
                value={rejectionReason}
                onChange={(e) => {
                  setRejectionReason(e.target.value);
                  if (modalError) setModalError('');
                }}
                placeholder="לדוגמה: חסרים מסמכי רישוי או פרטי יצירת קשר אינם מלאים..."
                style={localStyles.textarea}
                disabled={busySupplierId !== null}
              />

              {modalError && (
                <div style={localStyles.modalError}>{modalError}</div>
              )}

              <div style={localStyles.modalActions}>
                <button
                  type="button"
                  onClick={closeRejectModal}
                  disabled={busySupplierId !== null}
                  style={localStyles.cancelBtn}
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  disabled={busySupplierId !== null}
                  style={{
                    ...localStyles.rejectBtn,
                    opacity: busySupplierId !== null ? 0.65 : 1,
                    cursor:
                      busySupplierId !== null ? 'not-allowed' : 'pointer',
                  }}
                >
                  {busySupplierId !== null ? 'שולח...' : 'אישור דחייה'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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
    verticalAlign: 'middle',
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
  actionsWrap: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
    flexWrap: 'nowrap',
  },
  approveBtn: {
    padding: '6px 12px',
    borderRadius: '8px',
    border: '1px solid #86efac',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    fontSize: '13px',
    fontWeight: '600',
    whiteSpace: 'nowrap',
  },
  rejectBtn: {
    padding: '6px 12px',
    borderRadius: '8px',
    border: '1px solid #fca5a5',
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '13px',
    fontWeight: '600',
    whiteSpace: 'nowrap',
  },
  modalBackdrop: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(24, 16, 48, 0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    zIndex: 1000,
  },
  modalCard: {
    width: '100%',
    maxWidth: '460px',
    backgroundColor: '#ffffff',
    borderRadius: '16px',
    padding: '24px',
    boxShadow: '0 20px 45px rgba(24, 16, 48, 0.25)',
    textAlign: 'right',
  },
  modalTitle: {
    margin: '0 0 6px',
    fontSize: '20px',
    color: '#2c2247',
  },
  modalSubtitle: {
    margin: '0 0 14px',
    fontSize: '14px',
    color: '#5f5773',
  },
  modalLabel: {
    display: 'block',
    marginBottom: '8px',
    fontSize: '14px',
    fontWeight: '600',
    color: '#4c3882',
  },
  textarea: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '10px 12px',
    borderRadius: '10px',
    border: '1px solid #d5cbed',
    fontSize: '14px',
    fontFamily: 'inherit',
    resize: 'vertical',
  },
  modalError: {
    marginTop: '8px',
    padding: '8px 12px',
    borderRadius: '8px',
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    fontSize: '13px',
  },
  modalActions: {
    marginTop: '16px',
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
  },
  cancelBtn: {
    padding: '8px 14px',
    borderRadius: '8px',
    border: '1px solid #d5cbed',
    backgroundColor: '#f6f4fc',
    color: '#4c3882',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
  },
};

export default AdminSuppliersPage;