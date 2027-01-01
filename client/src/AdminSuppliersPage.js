import React, { useState, useEffect, useCallback } from 'react';
import BrandLogo from './BrandLogo';

// תרגום תחומים ואזורים לעברית
const CATEGORY_LABELS = {
  photography: 'צילום',
  dj: 'DJ ומוזיקה',
  design: 'עיצוב אירועים',
  makeup: 'איפור',
  hair: 'עיצוב שיער',
  venue: 'אולם / גן אירועים',
  bride_guidance: 'הדרכת כלות',
  groom_guidance: 'הדרכת חתנים',
  bridal_dresses: 'סטודיו לשמלות כלה',
};

const REGION_LABELS = {
  north: 'צפון',
  sharon: 'שרון',
  center: 'מרכז',
  jerusalem: 'ירושלים',
  shfela: 'שפלה',
  south: 'דרום',
};

// תחום שלא ברשימה הוא טקסט חופשי שהספק כתב תחת "אחר"
const categoryLabel = (cat) => CATEGORY_LABELS[cat] || `אחר: ${cat}`;

function AdminSuppliersPage({ serverUrl, adminEmail, adminUserId, styles, onLogout }) {
  const [pending, setPending] = useState([]);
  const [approved, setApproved] = useState([]);
  const [couplesCount, setCouplesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('pending');

  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [modalError, setModalError] = useState('');

  const isBusy = busyId !== null;

  // טעינת כל נתוני המסך בבקשה אחת
  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setMessage('');
    if (!adminUserId) {
      setLoadError('יש להתנתק ולהתחבר מחדש');
      setLoading(false);
      return;
    }
    try {
      const response = await fetch(`${serverUrl}/api/admin/suppliers/overview`, {
        headers: { 'x-user-id': String(adminUserId) },
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setPending(data.pending || []);
        setApproved(data.approved || []);
        setCouplesCount(data.couples_count || 0);
      } else {
        setLoadError(typeof data.detail === 'string' ? data.detail : 'אירעה שגיאה בטעינת הנתונים');
      }
    } catch {
      setLoadError('לא ניתן להתחבר לשרת כרגע');
    } finally {
      setLoading(false);
    }
  }, [serverUrl, adminUserId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const openRejectModal = (supplier) => {
    setRejectTarget(supplier);
    setRejectionReason('');
    setModalError('');
  };

  // אישור או דחייה של ספק
  const sendDecision = async (supplier, decision, reason = null) => {
    // שגיאת דחייה מוצגת בתוך החלון, שגיאת אישור מוצגת במסך
    const showError = (text) => {
      if (decision === 'rejected') {
        setModalError(text);
      } else {
        setMessage(text);
        setIsError(true);
      }
    };

    setBusyId(supplier.id);
    setMessage('');
    setModalError('');
    try {
      const response = await fetch(`${serverUrl}/api/admin/suppliers/${supplier.id}/decision`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': String(adminUserId),
        },
        body: JSON.stringify({ decision, rejection_reason: reason }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        showError(typeof data.detail === 'string' ? data.detail : 'עדכון הסטטוס נכשל');
        return;
      }

      // עדכון הרשימות והמספרים בלי לטעון מחדש
      setPending((prev) => prev.filter((item) => item.id !== supplier.id));
      if (decision === 'approved') {
        setApproved((prev) => [...prev, { ...supplier, status: 'approved' }]);
      }
      setMessage(
        decision === 'approved'
          ? `הספק "${supplier.business_name}" אושר ומופיע בקטלוג.`
          : `בקשת הספק "${supplier.business_name}" נדחתה.`
      );
      setIsError(false);
      setRejectTarget(null);
    } catch {
      showError('לא ניתן להתחבר לשרת כרגע');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = (e) => {
    e.preventDefault();
    const reason = rejectionReason.trim();
    if (!reason) {
      setModalError('נא להזין סיבת דחייה');
      return;
    }
    sendDecision(rejectTarget, 'rejected', reason);
  };

  const stats = [
    { icon: '⏳', label: 'בקשות ספקים ממתינות', value: pending.length, warn: pending.length > 0 },
    { icon: '✅', label: 'ספקים מאושרים בקטלוג', value: approved.length },
    { icon: '💍', label: 'זוגות רשומים במערכת', value: couplesCount },
  ];

  const tabs = [
    { key: 'pending', label: 'בקשות ספקים לאישור', count: pending.length },
    { key: 'approved', label: 'כל הספקים המאושרים', count: approved.length },
  ];

  const visibleSuppliers = activeTab === 'pending' ? pending : approved;

  return (
    <div style={s.pageWrapper}>
      {/* פוקוס מקלדת גלוי (אי אפשר להגדיר :focus-visible ב-inline style) */}
      <style>{`.ad-focus:focus-visible { outline: 3px solid #775BBE; outline-offset: 2px; }`}</style>

      <header style={s.navbar}>
        <div style={s.navRight}>
          <BrandLogo size="small" />
          <span style={s.roleTag}>מרחב מנהל</span>
        </div>

        <nav style={s.navLinks} aria-label="ניווט ראשי">
          <span style={{ ...s.navItem, ...s.navItemActive }} aria-current="page">דף הבית</span>
        </nav>

        <div style={s.navLeft}>
          <span style={s.userEmailText} dir="ltr">{adminEmail}</span>
          <button type="button" className="ad-focus" style={s.secondaryBtn} onClick={onLogout}>
            התנתקות
          </button>
        </div>
      </header>

      <main style={s.mainContent}>
        {/* 1. כרטיס פתיחה */}
        <section style={s.heroCard}>
          <div>
            <h1 style={s.heroTitle}>שלום, מנהל המערכת ✨</h1>
            <p style={s.heroSubtitle}>כאן אפשר לאשר ספקים חדשים ולעקוב אחרי הנעשה ב-WeddHub.</p>
          </div>
          <button
            type="button"
            className="ad-focus"
            style={{ ...s.secondaryBtn, opacity: loading || isBusy ? 0.6 : 1 }}
            onClick={loadDashboard}
            disabled={loading || isBusy}
          >
            {loading ? 'טוען...' : '🔄 רענון נתונים'}
          </button>
        </section>

        {loading ? (
          <div style={s.stateBox} role="status">⏳ טוען את נתוני המערכת...</div>
        ) : loadError ? (
          <div style={s.errorCard} role="alert">
            <p style={s.errorText}>{loadError}</p>
            <button type="button" className="ad-focus" style={s.primaryBtn(styles)} onClick={loadDashboard}>
              ניסיון חוזר
            </button>
          </div>
        ) : (
          <>
            {/* 2. קוביות נתונים */}
            <section style={s.statsGrid} aria-label="נתוני המערכת">
              {stats.map((stat) => (
                <div key={stat.label} style={s.statCard}>
                  <div style={s.statTop}>
                    <span style={s.statIcon} aria-hidden="true">{stat.icon}</span>
                    {stat.warn && <span style={s.warnTag}>דורש טיפול</span>}
                  </div>
                  <div style={s.statValue}>{stat.value}</div>
                  <div style={s.statLabel}>{stat.label}</div>
                </div>
              ))}
            </section>

            {/* 3. לשוניות ורשימת ספקים */}
            <section style={s.sectionCard}>
              <div style={s.tabsRow}>
                {tabs.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className="ad-focus"
                    aria-pressed={activeTab === tab.key}
                    style={{ ...s.tab, ...(activeTab === tab.key ? s.tabActive : {}) }}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    {tab.label} ({tab.count})
                  </button>
                ))}
              </div>

              {message && (
                <div style={isError ? s.messageError : s.messageSuccess} role={isError ? 'alert' : 'status'}>
                  {message}
                </div>
              )}

              {visibleSuppliers.length === 0 ? (
                <div style={s.stateBox}>
                  {activeTab === 'pending'
                    ? 'אין כרגע בקשות שממתינות לאישור 🎉'
                    : 'אין עדיין ספקים מאושרים בקטלוג'}
                </div>
              ) : (
                <div style={s.suppliersGrid}>
                  {visibleSuppliers.map((supplier) => {
                    const location = [REGION_LABELS[supplier.region] || supplier.region, supplier.city]
                      .filter(Boolean)
                      .join(' • ');
                    return (
                      <article key={supplier.id} style={s.supplierCard}>
                        <div style={s.supplierTop}>
                          <h3 style={s.supplierName}>{supplier.business_name}</h3>
                          <span style={activeTab === 'pending' ? s.warnTag : s.approvedTag}>
                            {activeTab === 'pending' ? 'ממתין' : '✔ מאושר'}
                          </span>
                        </div>

                        <div style={s.chipsRow}>
                          {(supplier.categories || []).map((cat) => (
                            <span key={cat} style={s.catChip}>{categoryLabel(cat)}</span>
                          ))}
                        </div>

                        <div style={s.details}>
                          <span>👤 {supplier.contact_name}</span>
                          <span>📞 <span dir="ltr">{supplier.phone}</span></span>
                          {location && <span>📍 {location}</span>}
                          {supplier.website && (
                            <span>🌐 <span dir="ltr">{supplier.website}</span></span>
                          )}
                        </div>

                        {supplier.description && <p style={s.supplierDesc}>{supplier.description}</p>}

                        {activeTab === 'pending' && (
                          <div style={s.actionsRow}>
                            <button
                              type="button"
                              className="ad-focus"
                              style={{ ...s.primaryBtn(styles), flex: 1, opacity: isBusy ? 0.6 : 1 }}
                              disabled={isBusy}
                              onClick={() => sendDecision(supplier, 'approved')}
                            >
                              {busyId === supplier.id ? 'מעדכן...' : 'אישור'}
                            </button>
                            <button
                              type="button"
                              className="ad-focus"
                              style={{ ...s.rejectBtn, flex: 1, opacity: isBusy ? 0.6 : 1 }}
                              disabled={isBusy}
                              onClick={() => openRejectModal(supplier)}
                            >
                              דחייה
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* חלון סיבת דחייה */}
      {rejectTarget && (
        <div style={s.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="reject-title">
          <form style={s.modalCard} onSubmit={handleConfirmReject}>
            <h2 id="reject-title" style={s.modalTitle}>דחיית הבקשה של "{rejectTarget.business_name}"</h2>
            <label htmlFor="rejection-reason" style={styles.label}>סיבת הדחייה</label>
            <textarea
              id="rejection-reason"
              className="ad-focus"
              rows={4}
              autoFocus
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="לדוגמה: חסרים פרטי יצירת קשר"
              style={{ ...styles.input, fontFamily: 'inherit', resize: 'vertical' }}
              disabled={isBusy}
            />
            {modalError && <div style={s.messageError} role="alert">{modalError}</div>}
            <div style={s.actionsRow}>
              <button type="submit" className="ad-focus" style={{ ...s.rejectBtn, flex: 1 }} disabled={isBusy}>
                {isBusy ? 'שולח...' : 'אישור דחייה'}
              </button>
              <button
                type="button"
                className="ad-focus"
                style={{ ...s.secondaryBtn, flex: 1 }}
                onClick={() => setRejectTarget(null)}
                disabled={isBusy}
              >
                ביטול
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// אותה שפה עיצובית כמו CoupleDashboard ו-SupplierDashboard
const messageBase = {
  border: '1px solid',
  borderRadius: '10px',
  padding: '10px 14px',
  marginBottom: '16px',
  textAlign: 'center',
  fontSize: '14px',
  fontWeight: '600',
};

const tagBase = {
  fontSize: '13px',
  fontWeight: '600',
  padding: '4px 10px',
  borderRadius: '999px',
  border: '1px solid',
  whiteSpace: 'nowrap',
};

const s = {
  pageWrapper: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #f6f4fc 0%, #eae4f7 100%)',
    fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    direction: 'rtl',
    color: '#2c2247',
    overflowX: 'hidden',
  },
  navbar: {
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2daf5',
    padding: '12px 20px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    boxShadow: '0 4px 16px rgba(119, 91, 190, 0.06)',
  },
  navRight: { display: 'flex', alignItems: 'center', gap: '12px' },
  roleTag: { fontSize: '14px', color: '#6b647d', fontWeight: '600' },
  navLinks: { display: 'flex', alignItems: 'center', gap: '12px' },
  navItem: { fontSize: '14px', fontWeight: '600', color: '#6b647d', padding: '6px 10px', borderRadius: '8px' },
  navItemActive: { backgroundColor: '#f3effb', color: '#775BBE' },
  navLeft: { display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', minWidth: 0 },
  userEmailText: { fontSize: '14px', color: '#6b647d', overflowWrap: 'anywhere' },
  secondaryBtn: {
    minHeight: '44px',
    padding: '8px 16px',
    backgroundColor: '#f3effb',
    color: '#5f469e',
    border: '1px solid #d5cbed',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  // הכפתור הראשי מהסגנונות המשותפים ב-App.js
  primaryBtn: (styles) => ({ ...styles.button, marginTop: 0, minHeight: '44px', padding: '8px 20px' }),
  rejectBtn: {
    minHeight: '44px',
    padding: '8px 20px',
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    borderRadius: '10px',
    fontSize: '16px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  mainContent: {
    maxWidth: '1060px',
    margin: '0 auto',
    padding: '24px 16px 48px',
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
    boxSizing: 'border-box',
  },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    border: '1px solid #e2daf5',
    padding: '24px',
    boxShadow: '0 10px 30px rgba(119, 91, 190, 0.1)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
  },
  heroTitle: { margin: 0, fontSize: '28px', fontWeight: '700', color: '#2c2247' },
  heroSubtitle: { margin: '8px 0 0', fontSize: '15px', color: '#6b647d', lineHeight: '1.6' },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
    gap: '18px',
  },
  statCard: {
    backgroundColor: '#ffffff',
    borderRadius: '18px',
    border: '1px solid #e2daf5',
    padding: '20px 22px',
    boxShadow: '0 6px 20px rgba(119, 91, 190, 0.07)',
  },
  statTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' },
  statIcon: { fontSize: '22px', backgroundColor: '#f3effb', padding: '8px 10px', borderRadius: '12px' },
  statValue: { fontSize: '36px', fontWeight: '800', color: '#775BBE', marginTop: '10px', lineHeight: '1.2' },
  statLabel: { fontSize: '14px', fontWeight: '600', color: '#6b647d' },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    border: '1px solid #e2daf5',
    padding: '24px',
    boxShadow: '0 8px 24px rgba(119, 91, 190, 0.08)',
  },
  tabsRow: { display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '20px' },
  tab: {
    minHeight: '44px',
    padding: '8px 18px',
    backgroundColor: '#faf8fe',
    color: '#5f469e',
    border: '1px solid #d5cbed',
    borderRadius: '999px',
    fontSize: '15px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  tabActive: { backgroundColor: '#775BBE', border: '1px solid #775BBE', color: '#ffffff' },
  suppliersGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))',
    gap: '16px',
  },
  supplierCard: {
    backgroundColor: '#faf8fe',
    border: '1px solid #e2daf5',
    borderRadius: '16px',
    padding: '18px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  supplierTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' },
  supplierName: { margin: 0, fontSize: '18px', fontWeight: '700', color: '#2c2247', overflowWrap: 'anywhere' },
  chipsRow: { display: 'flex', flexWrap: 'wrap', gap: '6px' },
  catChip: {
    fontSize: '13px',
    backgroundColor: '#ffffff',
    border: '1px solid #d5cbed',
    color: '#4c3882',
    padding: '3px 10px',
    borderRadius: '999px',
    fontWeight: '600',
  },
  details: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontSize: '14px',
    color: '#3f3852',
    overflowWrap: 'anywhere',
  },
  supplierDesc: { margin: 0, fontSize: '14px', color: '#6b647d', lineHeight: '1.5', overflowWrap: 'anywhere' },
  actionsRow: { display: 'flex', gap: '10px', marginTop: 'auto' },
  warnTag: { ...tagBase, backgroundColor: '#fefce8', color: '#854d0e', borderColor: '#fde047' },
  approvedTag: { ...tagBase, backgroundColor: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0' },
  messageSuccess: { ...messageBase, backgroundColor: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0' },
  messageError: { ...messageBase, backgroundColor: '#fef2f2', color: '#b91c1c', borderColor: '#fecaca' },
  stateBox: {
    backgroundColor: '#faf8fe',
    border: '1px dashed #d5cbed',
    borderRadius: '12px',
    padding: '22px',
    textAlign: 'center',
    color: '#5f469e',
    fontSize: '15px',
    fontWeight: '600',
  },
  errorCard: {
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '16px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
  },
  errorText: { margin: 0, color: '#b91c1c', fontSize: '15px', fontWeight: '600' },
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
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    padding: '24px',
    boxShadow: '0 20px 45px rgba(24, 16, 48, 0.25)',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  modalTitle: { margin: 0, fontSize: '20px', fontWeight: '700', color: '#2c2247', overflowWrap: 'anywhere' },
};

export default AdminSuppliersPage;