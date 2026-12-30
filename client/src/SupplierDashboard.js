import React, { useState, useEffect, useCallback } from 'react';
import BrandLogo from './BrandLogo';

// תרגום תחומים ואזורים לעברית. ערך לא מוכר מוצג כמו שהוא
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

const STATUS_LABELS = {
  booked: 'משוריין',
  blocked: 'חסום',
};

// YYYY-MM-DD → DD/MM/YYYY, מהטקסט עצמו (בלי Date, כדי שאזור הזמן לא יזיז יום)
const formatDate = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso || '';
};

const COMING_SOON = [
  { icon: '🏷️', title: 'ניהול פרופיל העסק', text: 'עריכת פרטי העסק, התיאור, החבילות והגלריה.' },
  { icon: '📩', title: 'בקשות שריון', text: 'צפייה בפניות מזוגות, ואישור או דחייה של בקשות שריון.' },
  { icon: '🗓️', title: 'יומן זמינות', text: 'חסימת תאריכים וניהול התאריכים התפוסים ביומן.' },
];

function SupplierDashboard({ userEmail, userId, serverUrl, styles, onLogout }) {
  const [supplier, setSupplier] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSupplier = useCallback(async () => {
    setLoading(true);
    setError('');
    if (!userId) {
      setError('יש להתנתק ולהתחבר מחדש');
      setLoading(false);
      return;
    }
    try {
      const response = await fetch(`${serverUrl}/api/suppliers/me`, {
        headers: { 'x-user-id': String(userId) },
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setSupplier(data);
      } else {
        setError(typeof data.detail === 'string' ? data.detail : 'אירעה שגיאה בטעינת פרטי העסק');
      }
    } catch {
      setError('לא ניתן להתחבר לשרת כרגע');
    } finally {
      setLoading(false);
    }
  }, [serverUrl, userId]);

  useEffect(() => {
    loadSupplier();
  }, [loadSupplier]);

  const categories = Array.isArray(supplier?.categories) ? supplier.categories : [];
  const upcoming = Array.isArray(supplier?.upcoming_unavailable) ? supplier.upcoming_unavailable : [];
  const regionText = supplier?.region ? REGION_LABELS[supplier.region] || supplier.region : '';
  const locationText = [regionText, supplier?.city].filter(Boolean).join(' • ');

  return (
    <div style={s.pageWrapper}>
      {/* פוקוס מקלדת גלוי (אי אפשר להגדיר :focus-visible ב-inline style) */}
      <style>{`.sd-focus:focus-visible { outline: 3px solid #775BBE; outline-offset: 2px; }`}</style>

      <header style={s.navbar}>
        <div style={s.navRight}>
          <BrandLogo size="small" />
          <span style={s.roleTag}>מרחב ספק</span>
        </div>

        <nav style={s.navLinks} aria-label="ניווט ראשי">
          <span style={{ ...s.navItem, ...s.navItemActive }} aria-current="page">דף הבית</span>
        </nav>

        <div style={s.navLeft}>
          <span style={s.userEmailText} dir="ltr">{userEmail}</span>
          <button type="button" className="sd-focus" style={s.navLogoutBtn} onClick={onLogout}>
            התנתקות
          </button>
        </div>
      </header>

      <main style={s.mainContent}>
        {loading ? (
          <div style={s.stateBox} role="status">⏳ טוען את פרטי העסק...</div>
        ) : error ? (
          <div style={s.errorCard} role="alert">
            <p style={s.errorText}>{error}</p>
            <button type="button" className="sd-focus" style={s.primaryBtn(styles)} onClick={loadSupplier}>
              ניסיון חוזר
            </button>
          </div>
        ) : (
          <>
            {/* 1. כרטיס פתיחה */}
            <section style={s.heroCard}>
              <span style={s.approvedBadge}>✔ ספק מאושר</span>
              <h1 style={s.heroTitle}>
                {supplier?.contact_name ? `שלום ${supplier.contact_name}` : 'שלום'} ✨
              </h1>
              {supplier?.business_name && <p style={s.businessName}>{supplier.business_name}</p>}

              {categories.length > 0 && (
                <div style={s.chipsRow}>
                  {categories.map((cat) => (
                    <span key={cat} style={s.catChip}>{CATEGORY_LABELS[cat] || cat}</span>
                  ))}
                </div>
              )}

              {(locationText || supplier?.phone) && (
                <div style={s.chipsRow}>
                  {locationText && <span style={s.infoChip}>📍 {locationText}</span>}
                  {supplier?.phone && (
                    <span style={s.infoChip}>
                      📞 <span dir="ltr">{supplier.phone}</span>
                    </span>
                  )}
                </div>
              )}
            </section>

            {/* 2. תאריכים תפוסים קרובים */}
            <section style={s.sectionCard}>
              <h2 style={s.sectionTitle}>🗓️ תאריכים תפוסים קרובים</h2>
              {upcoming.length === 0 ? (
                <div style={s.stateBox}>אין תאריכים תפוסים קרובים</div>
              ) : (
                <ul style={s.datesList}>
                  {upcoming.map((item) => (
                    <li key={`${item.event_date}-${item.status}`} style={s.dateRow}>
                      <span style={s.dateText}>{formatDate(item.event_date)}</span>
                      <span style={item.status === 'blocked' ? s.blockedTag : s.bookedTag}>
                        {STATUS_LABELS[item.status] || item.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {/* 3. בקרוב: כרטיסים לא לחיצים */}
        <section style={s.cardsGrid}>
          {COMING_SOON.map((card) => (
            <div key={card.title} style={s.featureCard}>
              <div style={s.featureIcon} aria-hidden="true">{card.icon}</div>
              <h3 style={s.featureTitle}>{card.title}</h3>
              <p style={s.featureText}>{card.text}</p>
              <span style={s.comingSoonTag}>בקרוב</span>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

// אותה שפה עיצובית כמו CoupleDashboard (צבעים, פינות, צללים, מרווחים)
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
  navItem: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#6b647d',
    padding: '6px 10px',
    borderRadius: '8px',
  },
  navItemActive: { backgroundColor: '#f3effb', color: '#775BBE' },
  navLeft: { display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', minWidth: 0 },
  userEmailText: { fontSize: '14px', color: '#6b647d', overflowWrap: 'anywhere' },
  navLogoutBtn: {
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
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '12px',
  },
  approvedBadge: {
    padding: '6px 14px',
    borderRadius: '999px',
    border: '1px solid #bbf7d0',
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    fontSize: '14px',
    fontWeight: '600',
  },
  heroTitle: { margin: 0, fontSize: '28px', fontWeight: '700', color: '#2c2247', overflowWrap: 'anywhere' },
  businessName: { margin: 0, fontSize: '18px', fontWeight: '600', color: '#5f469e', overflowWrap: 'anywhere' },
  chipsRow: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
  catChip: {
    fontSize: '14px',
    backgroundColor: '#ffffff',
    border: '1px solid #d5cbed',
    color: '#4c3882',
    padding: '4px 12px',
    borderRadius: '999px',
    fontWeight: '600',
  },
  infoChip: {
    backgroundColor: '#faf8fe',
    border: '1px solid #e2daf5',
    borderRadius: '10px',
    padding: '8px 12px',
    fontSize: '14px',
    color: '#3f3852',
    overflowWrap: 'anywhere',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    border: '1px solid #e2daf5',
    padding: '24px',
    boxShadow: '0 8px 24px rgba(119, 91, 190, 0.08)',
  },
  sectionTitle: { margin: '0 0 16px 0', fontSize: '20px', fontWeight: '700', color: '#2c2247' },
  datesList: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' },
  dateRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    backgroundColor: '#faf8fe',
    border: '1px solid #e2daf5',
    borderRadius: '12px',
    padding: '12px 16px',
  },
  dateText: { fontSize: '16px', fontWeight: '700', color: '#2c2247' },
  bookedTag: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#5f469e',
    backgroundColor: '#efeaf9',
    padding: '4px 12px',
    borderRadius: '999px',
  },
  blockedTag: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#b91c1c',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    padding: '4px 12px',
    borderRadius: '999px',
  },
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
    textAlign: 'center',
  },
  errorText: { margin: 0, color: '#b91c1c', fontSize: '15px', fontWeight: '600' },
  // הכפתור הראשי מהסגנונות המשותפים ב-App.js, בגובה 44px לפחות
  primaryBtn: (styles) => ({ ...styles.button, marginTop: 0, minHeight: '44px', padding: '10px 24px' }),
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
    gap: '18px',
  },
  featureCard: {
    backgroundColor: '#ffffff',
    borderRadius: '18px',
    border: '1px solid #e2daf5',
    padding: '22px',
    boxShadow: '0 6px 20px rgba(119, 91, 190, 0.07)',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    alignItems: 'flex-start',
  },
  featureIcon: { fontSize: '26px', backgroundColor: '#f3effb', padding: '10px 12px', borderRadius: '12px' },
  featureTitle: { margin: 0, fontSize: '18px', fontWeight: '700', color: '#2c2247' },
  featureText: { margin: 0, fontSize: '14px', color: '#6b647d', lineHeight: '1.5' },
  comingSoonTag: {
    marginTop: 'auto',
    fontSize: '14px',
    fontWeight: '600',
    color: '#775BBE',
    backgroundColor: '#f3effb',
    padding: '4px 12px',
    borderRadius: '999px',
  },
};

export default SupplierDashboard;
