import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import BrandLogo from './BrandLogo';

const SECTORS = [
  { value: 'haredi', label: 'חרדי' },
  { value: 'religious', label: 'דתי לאומי' },
  { value: 'traditional', label: 'מסורתי' },
  { value: 'secular', label: 'חילוני' },
  { value: 'other', label: 'מעורב / אחר' },
];

const REGIONS_MAP = {
  north: 'צפון',
  sharon: 'שרון',
  center: 'מרכז',
  jerusalem: 'ירושלים',
  shfela: 'שפלה',
  south: 'דרום',
};

const sectorLabel = (val) => SECTORS.find((s) => s.value === val)?.label || val || 'טרם נקבע';

function CoupleDashboard({ userEmail, userId, serverUrl, styles, onLogout }) {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const todayStr = new Date().toISOString().split('T')[0];

  const [searchText, setSearchText] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedSector, setSelectedSector] = useState('all');
  const [selectedRegion, setSelectedRegion] = useState('all');

  const [suppliers, setSuppliers] = useState([]);
  const [loadingSuppliers, setLoadingSuppliers] = useState(false);
  const [suppliersError, setSuppliersError] = useState('');
  const [activeFilterDate, setActiveFilterDate] = useState('');

  const fetchSuppliers = useCallback(
    async (dateParam = '') => {
      setLoadingSuppliers(true);
      setSuppliersError('');
      try {
        const url = dateParam
          ? `${serverUrl}/api/suppliers?date=${encodeURIComponent(dateParam)}`
          : `${serverUrl}/api/suppliers`;

        const response = await fetch(url);
        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          const list = Array.isArray(data) ? data : data.suppliers || [];
          setSuppliers(list);
          setActiveFilterDate(dateParam);
        } else {
          setSuppliersError(
            typeof data.detail === 'string' ? data.detail : 'אירעה שגיאה בטעינת הספקים'
          );
          setSuppliers([]);
        }
      } catch {
        setSuppliersError('לא ניתן להתחבר לשרת כרגע');
        setSuppliers([]);
      } finally {
        setLoadingSuppliers(false);
      }
    },
    [serverUrl]
  );

  useEffect(() => {
    const fetchProfile = async () => {
      if (!userId) {
        setLoading(false);
        return;
      }
      try {
        const response = await fetch(`${serverUrl}/api/couple-profile`, {
          headers: { 'x-user-id': String(userId) },
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok) {
          if (!data.profile) {
            navigate('/couple-profile', { replace: true });
            return;
          }
          setProfile(data.profile);
          if (data.profile.sector) setSelectedSector(data.profile.sector);
        }
      } catch {
        // במקרה של שגיאת רשת מציג ערכי ברירת מחדל
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [serverUrl, userId, navigate]);

  useEffect(() => {
    fetchSuppliers('');
  }, [fetchSuppliers]);

  const partner1 = profile?.partner1_name || 'זוג';
  const partner2 = profile?.partner2_name || 'מאורס';
  const weddingDate = profile?.wedding_date || '';
  const city = profile?.city || 'טרם נקבע';
  const guestsCount = profile?.guest_count || 'טרם נקבע';
  const partner2Email = profile?.partner2_email || null;
  const partner2Linked = Boolean(profile?.partner2_user_id);

  const calculateDaysLeft = () => {
    if (!weddingDate) return null;
    const target = new Date(weddingDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffTime = target - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 ? diffDays : 0;
  };

  const daysLeft = calculateDaysLeft();

  const handleQuickSearch = (e) => {
    e.preventDefault();
    if (selectedDate && selectedDate < todayStr) {
      setSuppliersError('לא ניתן לבחור תאריך בעבר');
      return;
    }
    fetchSuppliers(selectedDate);
  };

  const handleClearFilter = () => {
    setSelectedDate('');
    setSearchText('');
    setSelectedRegion('all');
    setSelectedCategory('all');
    setSelectedSector('all');
    fetchSuppliers('');
  };

  const filteredSuppliers = suppliers.filter((sup) => {
    if (selectedRegion !== 'all' && sup.region !== selectedRegion) return false;
    if (selectedCategory !== 'all') {
      const cats = Array.isArray(sup.categories) ? sup.categories : [];
      if (!cats.includes(selectedCategory)) return false;
    }
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      const nameMatch = (sup.business_name || '').toLowerCase().includes(q);
      const cityMatch = (sup.city || '').toLowerCase().includes(q);
      const descMatch = (sup.description || '').toLowerCase().includes(q);
      if (!nameMatch && !cityMatch && !descMatch) return false;
    }
    return true;
  });
  return (
    <div style={dashStyles.pageWrapper}>
      <header style={dashStyles.navbar}>
        <div style={dashStyles.navRight}>
          <BrandLogo size="small" />
          <span style={dashStyles.roleTag}>מרחב זוג מאורס</span>
        </div>

        <nav style={dashStyles.navLinks}>
          <span style={{ ...dashStyles.navItem, ...dashStyles.navItemActive }}>דף הבית</span>
          <span style={dashStyles.navItem} onClick={() => navigate('/couple-profile')}>
            פרופיל זוג
          </span>
          <span style={dashStyles.navItem}>קטלוג ספקים</span>
          <span style={dashStyles.navItem}>תקציב והזמנות</span>
        </nav>

        <div style={dashStyles.navLeft}>
          <span style={dashStyles.userEmailText} dir="ltr">{userEmail}</span>
          <button type="button" style={dashStyles.navLogoutBtn} onClick={onLogout}>
            התנתקות
          </button>
        </div>
      </header>

      <main style={dashStyles.mainContent}>
        <section style={dashStyles.heroCard}>
          <div style={dashStyles.heroInfo}>
            <div style={dashStyles.topBadgesRow}>
              <span
                style={{
                  ...dashStyles.sharePill,
                  backgroundColor: partner2Linked
                    ? '#f0fdf4'
                    : partner2Email
                    ? '#fefce8'
                    : '#f3effb',
                  color: partner2Linked
                    ? '#15803d'
                    : partner2Email
                    ? '#854d0e'
                    : '#5f469e',
                  borderColor: partner2Linked
                    ? '#bbf7d0'
                    : partner2Email
                    ? '#fde047'
                    : '#d5cbed',
                }}
              >
                {partner2Linked
                  ? `✅ ניהול משותף פעיל: ${partner1} & ${partner2} מחוברים`
                  : partner2Email
                  ? `⏳ ניהול משותף: ממתין להצטרפות של ${partner2} (${partner2Email})`
                  : '👤 פרופיל אישי (ניתן להוסיף בן/בת זוג בעריכה)'}
              </span>
            </div>

            <h1 style={dashStyles.heroTitle}>
              {loading ? 'טוען נתונים...' : `שלום ${partner1} & ${partner2} ✨`}
            </h1>
            <p style={dashStyles.heroSubtitle}>
              כאן תוכלו לתכנן את החתונה יחד, לחפש ספקים פנויים לתאריך שלכם ולעקוב אחרי כל הפרטים במקום אחד.
            </p>

            <div style={dashStyles.eventSummaryStrip}>
              <div style={dashStyles.summaryChip}>
                📅 תאריך: <strong>{weddingDate || 'טרם נקבע'}</strong>
              </div>
              <div style={dashStyles.summaryChip}>
                ✨ מגזר: <strong>{sectorLabel(profile?.sector)}</strong>
              </div>
              <div style={dashStyles.summaryChip}>
                📍 אזור: <strong>{city}</strong>
              </div>
              <div style={dashStyles.summaryChip}>
                👥 מוזמנים: <strong>{guestsCount}</strong>
              </div>
            </div>

            <div style={dashStyles.heroActions}>
              <button
                type="button"
                style={styles.button}
                onClick={() => navigate('/couple-profile')}
              >
                {profile ? '✏️ עריכת פרטי פרופיל ושיתוף' : '➕ השלמת פרטי פרופיל זוג'}
              </button>
            </div>
          </div>

          <div style={dashStyles.countdownBox}>
            <span style={dashStyles.countdownLabel}>ספירה לאחור לחתונה</span>
            <div style={dashStyles.countdownNumber}>
              {daysLeft !== null ? daysLeft : '—'}
            </div>
            <span style={dashStyles.countdownUnit}>
              {daysLeft !== null ? 'ימים נותרו לאירוע!' : 'בחרו תאריך בפרופיל'}
            </span>
          </div>
        </section>
        <section style={dashStyles.sectionCard}>
          <div style={dashStyles.sectionHeader}>
            <h2 style={dashStyles.sectionTitle}>🔍 חיפוש ספקים זמינים לאירוע שלכם</h2>
            <p style={dashStyles.sectionDesc}>
              סננו ספקים לפי תאריך פנוי, תחום שירות ואזור בארץ
            </p>
          </div>

          <form style={dashStyles.filterGrid} onSubmit={handleQuickSearch}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>תאריך פנוי</label>
              <input
                style={styles.input}
                type="date"
                min={todayStr}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>חיפוש חופשי</label>
              <input
                style={styles.input}
                type="text"
                placeholder="שם עסק, צלם, דיג'יי..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>אזור בארץ</label>
              <select
                style={styles.input}
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
              >
                <option value="all">כל הארץ</option>
                <option value="north">צפון</option>
                <option value="sharon">שרון</option>
                <option value="center">מרכז</option>
                <option value="jerusalem">ירושלים</option>
                <option value="shfela">שפלה</option>
                <option value="south">דרום</option>
              </select>
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>קטגוריית ספק</label>
              <select
                style={styles.input}
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="all">כל הקטגוריות</option>
                <option value="photography">צילום</option>
                <option value="dj">DJ ומוזיקה</option>
                <option value="design">עיצוב אירועים</option>
                <option value="makeup">איפור</option>
                <option value="hair">עיצוב שיער</option>
                <option value="venue">אולם / גן אירועים</option>
                <option value="bridal_dresses">שמלות כלה</option>
              </select>
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>סגנון / מגזר</label>
              <select
                style={styles.input}
                value={selectedSector}
                onChange={(e) => setSelectedSector(e.target.value)}
              >
                <option value="all">כל הסגנונות</option>
                {SECTORS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
              <button
                type="submit"
                disabled={loadingSuppliers}
                style={{ ...styles.button, flex: 1, marginTop: 0 }}
              >
                {loadingSuppliers ? 'מסנן...' : 'סינון'}
              </button>
              <button
                type="button"
                disabled={loadingSuppliers}
                onClick={handleClearFilter}
                style={{ ...styles.logoutButton, marginTop: 0, padding: '13px 14px' }}
              >
                ניקוי סינון
              </button>
            </div>
          </form>

          <div style={{ marginTop: '20px' }}>
            {loadingSuppliers ? (
              <div style={dashStyles.stateBox}>⏳ טוען ספקים זמינים מהשרת...</div>
            ) : suppliersError ? (
              <div
                style={{
                  ...styles.alertBox,
                  backgroundColor: '#fef2f2',
                  color: '#b91c1c',
                  borderColor: '#fecaca',
                }}
              >
                {suppliersError}
              </div>
            ) : filteredSuppliers.length === 0 ? (
              <div style={dashStyles.stateBox}>אין ספקים פנויים בתאריך שנבחר</div>
            ) : (
              <div>
                <p style={dashStyles.resultsCount}>
                  מציג <strong>{filteredSuppliers.length}</strong> ספקים מאושרים
                  {activeFilterDate ? ` הפנויים בתאריך ${activeFilterDate}` : ''}:
                </p>

                <div style={dashStyles.suppliersGrid}>
                  {filteredSuppliers.map((sup) => (
                    <div key={sup.id} style={dashStyles.supplierCard}>
                      <div style={dashStyles.supplierTop}>
                        <h3 style={dashStyles.supplierName}>{sup.business_name}</h3>
                        <span style={dashStyles.regionBadge}>
                          📍 {REGIONS_MAP[sup.region] || sup.region}
                          {sup.city ? ` • ${sup.city}` : ''}
                        </span>
                      </div>

                      <div style={dashStyles.catsRow}>
                        {(Array.isArray(sup.categories) ? sup.categories : []).map((cat, idx) => (
                          <span key={idx} style={dashStyles.catChip}>
                            {translateCategory(cat)}
                          </span>
                        ))}
                      </div>

                      {sup.description && (
                        <p style={dashStyles.supplierDesc}>{sup.description}</p>
                      )}

                      <button
                        type="button"
                        style={{ ...styles.logoutButton, width: '100%', marginTop: 'auto' }}
                        onClick={() => navigate('/supplier/' + sup.id)}
                      >
                        צפייה בפרופיל הספק ←
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section style={dashStyles.cardsGrid}>
          <div style={dashStyles.featureCard}>
            <div style={dashStyles.featureIcon}>💜</div>
            <h3 style={dashStyles.featureTitle}>הספקים השמורים שלי</h3>
            <p style={dashStyles.featureText}>
              צפו בפרופילי ספקים שאהבתם, השוו הצעות מחיר ושמרו מועדפים.
            </p>
            <span style={dashStyles.comingSoonTag}>יחובר במשימה 232.3</span>
          </div>

          <div style={dashStyles.featureCard}>
            <div style={dashStyles.featureIcon}>💰</div>
            <h3 style={dashStyles.featureTitle}>החתונה & תקציב</h3>
            <p style={dashStyles.featureText}>
              עקבו אחרי חלוקת התקציב לקטגוריות, מקדמות ותשלומים קרובים.
            </p>
            <span style={dashStyles.comingSoonTag}>מתוכנן להמשך</span>
          </div>

          <div style={dashStyles.featureCard}>
            <div style={dashStyles.featureIcon}>📋</div>
            <h3 style={dashStyles.featureTitle}>הזמנות ולו״ז אירוע</h3>
            <p style={dashStyles.featureText}>
              נהלו בקשות שריון מול ספקים ורכזו את לוח הזמנים של יום החתונה.
            </p>
            <span style={dashStyles.comingSoonTag}>מתוכנן להמשך</span>
          </div>
        </section>
      </main>
    </div>
  );
}
function translateCategory(val) {
  const map = {
    all: 'כל הקטגוריות',
    photography: 'צילום',
    dj: 'DJ ומוזיקה',
    design: 'עיצוב אירועים',
    makeup: 'איפור',
    hair: 'עיצוב שיער',
    venue: 'אולם / גן אירועים',
    bridal_dresses: 'שמלות כלה',
    other: 'אחר',
  };
  return map[val] || val;
}

const dashStyles = {
  pageWrapper: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #f6f4fc 0%, #eae4f7 100%)',
    fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    direction: 'rtl',
    color: '#2c2247',
  },
  navbar: {
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2daf5',
    padding: '14px 32px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '16px',
    boxShadow: '0 4px 16px rgba(119, 91, 190, 0.06)',
  },
  navRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  roleTag: {
    fontSize: '13px',
    color: '#6b647d',
    fontWeight: '600',
  },
  navLinks: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
    flexWrap: 'wrap',
  },
  navItem: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#6b647d',
    cursor: 'pointer',
    padding: '6px 10px',
    borderRadius: '8px',
  },
  navItemActive: {
    backgroundColor: '#f3effb',
    color: '#775BBE',
  },
  navLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  userEmailText: {
    fontSize: '13px',
    color: '#6b647d',
  },
  navLogoutBtn: {
    padding: '8px 14px',
    backgroundColor: '#f3effb',
    color: '#5f469e',
    border: '1px solid #d5cbed',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  mainContent: {
    maxWidth: '1060px',
    margin: '0 auto',
    padding: '28px 20px 48px',
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    border: '1px solid #e2daf5',
    padding: '28px 32px',
    boxShadow: '0 10px 30px rgba(119, 91, 190, 0.1)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '24px',
  },
  heroInfo: {
    flex: '1 1 560px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  topBadgesRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
  },
  sharePill: {
    padding: '6px 14px',
    borderRadius: '999px',
    border: '1px solid',
    fontSize: '13px',
    fontWeight: '600',
  },
  heroTitle: {
    margin: 0,
    fontSize: '28px',
    fontWeight: '700',
    color: '#2c2247',
  },
  heroSubtitle: {
    margin: 0,
    fontSize: '15px',
    color: '#6b647d',
    lineHeight: '1.6',
  },
  eventSummaryStrip: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '10px',
    marginTop: '4px',
  },
  summaryChip: {
    backgroundColor: '#faf8fe',
    border: '1px solid #e2daf5',
    borderRadius: '10px',
    padding: '8px 12px',
    fontSize: '13.5px',
    color: '#3f3852',
  },
  heroActions: {
    display: 'flex',
    gap: '12px',
    marginTop: '4px',
  },
  countdownBox: {
    flex: '0 0 220px',
    background: 'linear-gradient(135deg, #866bc9 0%, #775BBE 100%)',
    color: '#ffffff',
    borderRadius: '18px',
    padding: '24px 20px',
    textAlign: 'center',
    boxShadow: '0 8px 24px rgba(119, 91, 190, 0.3)',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  countdownLabel: {
    fontSize: '13px',
    opacity: 0.9,
    fontWeight: '600',
  },
  countdownNumber: {
    fontSize: '46px',
    fontWeight: '800',
    lineHeight: '1.1',
  },
  countdownUnit: {
    fontSize: '14px',
    fontWeight: '600',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    border: '1px solid #e2daf5',
    padding: '24px 28px',
    boxShadow: '0 8px 24px rgba(119, 91, 190, 0.08)',
  },
  sectionHeader: {
    marginBottom: '16px',
  },
  sectionTitle: {
    margin: '0 0 4px 0',
    fontSize: '20px',
    fontWeight: '700',
    color: '#2c2247',
  },
  sectionDesc: {
    margin: 0,
    fontSize: '14px',
    color: '#6b647d',
  },
  filterGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
    gap: '12px',
  },
  stateBox: {
    backgroundColor: '#faf8fe',
    border: '1px dashed #d5cbed',
    borderRadius: '12px',
    padding: '22px',
    textAlign: 'center',
    color: '#5f469e',
    fontSize: '14.5px',
    fontWeight: '600',
  },
  resultsCount: {
    fontSize: '14px',
    color: '#6b647d',
    margin: '0 0 14px 0',
  },
  suppliersGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '16px',
  },
  supplierCard: {
    backgroundColor: '#faf8fe',
    border: '1px solid #e2daf5',
    borderRadius: '16px',
    padding: '18px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  supplierTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '8px',
  },
  supplierName: {
    margin: 0,
    fontSize: '17px',
    fontWeight: '700',
    color: '#2c2247',
  },
  regionBadge: {
    fontSize: '12px',
    color: '#5f469e',
    backgroundColor: '#efeaf9',
    padding: '4px 8px',
    borderRadius: '8px',
    fontWeight: '600',
    whiteSpace: 'nowrap',
  },
  catsRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
  },
  catChip: {
    fontSize: '12px',
    backgroundColor: '#ffffff',
    border: '1px solid #d5cbed',
    color: '#4c3882',
    padding: '3px 9px',
    borderRadius: '999px',
    fontWeight: '600',
  },
  supplierDesc: {
    margin: 0,
    fontSize: '13.5px',
    color: '#6b647d',
    lineHeight: '1.4',
  },
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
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
  featureIcon: {
    fontSize: '26px',
    backgroundColor: '#f3effb',
    padding: '10px 12px',
    borderRadius: '12px',
  },
  featureTitle: {
    margin: 0,
    fontSize: '18px',
    fontWeight: '700',
    color: '#2c2247',
  },
  featureText: {
    margin: 0,
    fontSize: '14px',
    color: '#6b647d',
    lineHeight: '1.5',
  },
  comingSoonTag: {
    marginTop: 'auto',
    fontSize: '12px',
    fontWeight: '600',
    color: '#775BBE',
    backgroundColor: '#f3effb',
    padding: '4px 10px',
    borderRadius: '999px',
  },
};

export default CoupleDashboard;