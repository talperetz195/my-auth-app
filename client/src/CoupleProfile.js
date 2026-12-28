import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

const SECTORS = [
  { value: 'haredi', label: 'חרדי' },
  { value: 'religious', label: 'דתי לאומי' },
  { value: 'traditional', label: 'מסורתי' },
  { value: 'secular', label: 'חילוני' },
  { value: 'other', label: 'מעורב / אחר' },
];
const sectorLabel = (value) => SECTORS.find((s) => s.value === value)?.label || value;

const toSummary = (p) => ({
  partner1Name: p.partner1_name,
  partner2Name: p.partner2_name,
  partner2Email: p.partner2_email,
  partner2Linked: Boolean(p.partner2_user_id),
  weddingDate: p.wedding_date,
  sector: sectorLabel(p.sector),
  city: p.city || 'טרם נקבע',
  guestsCount: p.guest_count || 'טרם נקבע',
});

function CoupleProfile({ userEmail, userId, serverUrl, styles, onLogout }) {
  const navigate = useNavigate();

  const [partner1Name, setPartner1Name] = useState('');
  const [partner2Name, setPartner2Name] = useState('');
  const [partner2Email, setPartner2Email] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [sector, setSector] = useState('');
  const [city, setCity] = useState('');
  const [guestsCount, setGuestsCount] = useState('');

  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [savedProfile, setSavedProfile] = useState(null);

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPartner, setIsPartner] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!userId) {
      setMessage('יש להתנתק ולהתחבר מחדש');
      setIsError(true);
      setLoadingProfile(false);
      return;
    }
    try {
      const response = await fetch(`${serverUrl}/api/couple-profile`, {
        headers: { 'x-user-id': String(userId) },
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        const p = data.profile;
        if (p) {
          setPartner1Name(p.partner1_name || '');
          setPartner2Name(p.partner2_name || '');
          setPartner2Email(p.partner2_email || '');
          setWeddingDate(p.wedding_date || '');
          setSector(p.sector || '');
          setCity(p.city || '');
          setGuestsCount(p.guest_count ? String(p.guest_count) : '');
          setIsPartner(String(p.partner2_user_id) === String(userId));
          setSavedProfile(toSummary(p));
        }
      } else {
        setMessage(typeof data.detail === 'string' ? data.detail : 'אירעה שגיאה בטעינת הפרופיל');
        setIsError(true);
      }
    } catch {
      setMessage('לא ניתן להתחבר לשרת');
      setIsError(true);
    } finally {
      setLoadingProfile(false);
    }
  }, [serverUrl, userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();

    if (!partner1Name.trim() || !partner2Name.trim()) {
      setMessage('נא למלא את שמות שני בני הזוג');
      setIsError(true);
      return;
    }

    const trimmedPartnerEmail = partner2Email.trim();
    if (trimmedPartnerEmail && !isPartner) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedPartnerEmail)) {
        setMessage('כתובת האימייל של בן/בת הזוג השני אינה תקינה');
        setIsError(true);
        return;
      }
      if (trimmedPartnerEmail.toLowerCase() === userEmail?.toLowerCase()) {
        setMessage('לא ניתן להזין את כתובת האימייל שלך כבן/בת זוג שני');
        setIsError(true);
        return;
      }
    }

    if (!weddingDate) {
      setMessage('נא לבחור תאריך חתונה');
      setIsError(true);
      return;
    }

    const selectedDate = new Date(weddingDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (selectedDate < today) {
      setMessage('תאריך החתונה חייב להיות תאריך עתידי');
      setIsError(true);
      return;
    }

    if (!sector) {
      setMessage('נא לבחור מגזר להתאמת ספקים');
      setIsError(true);
      return;
    }

    if (guestsCount && Number(guestsCount) <= 0) {
      setMessage('מספר המוזמנים חייב להיות חיובי');
      setIsError(true);
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`${serverUrl}/api/couple-profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-user-id': String(userId) },
        body: JSON.stringify({
          partner1_name: partner1Name.trim(),
          partner2_name: partner2Name.trim(),
          partner2_email: trimmedPartnerEmail || null,
          wedding_date: weddingDate,
          sector,
          city: city.trim() || null,
          guest_count: guestsCount ? Number(guestsCount) : null,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        await loadProfile();
        setMessage(data.message || 'פרופיל הזוג נשמר בהצלחה!');
        setIsError(false);
        setCopiedInvite(false);
      } else {
        setMessage(typeof data.detail === 'string' ? data.detail : 'אירעה שגיאה, בדקו את הפרטים');
        setIsError(true);
      }
    } catch {
      setMessage('לא ניתן להתחבר לשרת');
      setIsError(true);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyInvite = () => {
    navigator.clipboard.writeText(window.location.origin);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 3000);
  };

  if (loadingProfile) {
    return (
      <div style={styles.container}>
        <div style={{ ...styles.card, maxWidth: '470px' }}>
          <div style={styles.brandBadge} translate="no">💍 WeddHub</div>
          <p style={styles.subtitle}>טוען את הפרופיל...</p>
        </div>
      </div>
    );
  }
  return (
    <div style={styles.container}>
      <div style={{ ...styles.card, maxWidth: '470px' }}>
        <div style={styles.brandBadge} translate="no">💍 WeddHub</div>

        {savedProfile ? (
          <div style={profileStyles.summaryWrapper}>
            <h1 style={styles.title}>
              {savedProfile.partner1Name} & {savedProfile.partner2Name}
            </h1>
            <p style={styles.subtitle}>הפרופיל שלכם מוכן! הנה פרטי האירוע:</p>

            {savedProfile.partner2Linked ? (
              <div
                style={{
                  ...profileStyles.shareBanner,
                  backgroundColor: '#f0fdf4',
                  borderColor: '#bbf7d0',
                  color: '#15803d'
                }}
              >
                ✅ <strong>ניהול משותף פעיל:</strong> שני בני הזוג מחוברים לפרופיל
              </div>
            ) : (
              <div
                style={{
                  ...profileStyles.shareBanner,
                  backgroundColor: savedProfile.partner2Email ? '#fefce8' : '#f3effb',
                  borderColor: savedProfile.partner2Email ? '#fde047' : '#d5cbed',
                  color: savedProfile.partner2Email ? '#854d0e' : '#5f469e'
                }}
              >
                {savedProfile.partner2Email ? (
                  <div style={profileStyles.shareContent}>
                    <span>
                      ⏳ <strong>ניהול משותף:</strong> ממתין להצטרפות של{' '}
                      <strong>{savedProfile.partner2Name}</strong> (
                      <span dir="ltr">{savedProfile.partner2Email}</span>)
                    </span>
                    <button
                      type="button"
                      style={profileStyles.copyBtn}
                      onClick={handleCopyInvite}
                    >
                      {copiedInvite ? '✅ הקישור הועתק!' : '🔗 העתקת קישור הזמנה'}
                    </button>
                  </div>
                ) : (
                  <span>
                    👤 <strong>מצב שיתוף:</strong> פרופיל אישי (ניתן להוסיף בן/בת זוג בעריכה)
                  </span>
                )}
              </div>
            )}

            <div style={profileStyles.detailsBox}>
              <div style={profileStyles.detailRow}>
                <span style={profileStyles.detailLabel}>📅 תאריך חתונה:</span>
                <span style={profileStyles.detailValue}>{savedProfile.weddingDate}</span>
              </div>
              <div style={profileStyles.detailRow}>
                <span style={profileStyles.detailLabel}>✨ מגזר / אופי אירוע:</span>
                <span style={profileStyles.detailValue}>{savedProfile.sector}</span>
              </div>
              <div style={profileStyles.detailRow}>
                <span style={profileStyles.detailLabel}>📍 אזור / עיר:</span>
                <span style={profileStyles.detailValue}>{savedProfile.city}</span>
              </div>
              <div style={profileStyles.detailRow}>
                <span style={profileStyles.detailLabel}>👥 מוזמנים משוער:</span>
                <span style={profileStyles.detailValue}>{savedProfile.guestsCount}</span>
              </div>
              <div style={{ ...profileStyles.detailRow, borderBottom: 'none', paddingBottom: 0 }}>
                <span style={profileStyles.detailLabel}>✉️ מחובר/ת כ:</span>
                <span style={profileStyles.detailValue}>{userEmail}</span>
              </div>
            </div>

            <button
              type="button"
              style={styles.button}
              onClick={() => {
                setSavedProfile(null);
                setMessage('');
              }}
            >
              עריכת פרטי הפרופיל והשיתוף
            </button>

            <button
              type="button"
              style={{ ...styles.logoutButton, background: '#efeaf9', color: '#4c3882' }}
              onClick={() => navigate('/couple-dashboard')}
            >
              חזרה לדף הבית שלי ←
            </button>

            <button
              type="button"
              style={styles.logoutButton}
              onClick={onLogout}
            >
              התנתקות מהמערכת
            </button>
          </div>
        ) : (
          <form style={profileStyles.form} onSubmit={handleSaveProfile} noValidate>
            <h1 style={styles.title}>יצירת פרופיל זוג</h1>
            <p style={styles.subtitle}>
              ספרו לנו קצת עליכם כדי שנוכל להתאים לכם ספקים מדויקים
            </p>

            <div style={profileStyles.rowTwoCols}>
              <div style={styles.fieldGroup}>
                <label style={styles.label}>שם בן/בת זוג 1 *</label>
                <input
                  style={styles.input}
                  type="text"
                  placeholder="לדוגמה: טל"
                  value={partner1Name}
                  onChange={(e) => setPartner1Name(e.target.value)}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>שם בן/בת זוג 2 *</label>
                <input
                  style={styles.input}
                  type="text"
                  placeholder="לדוגמה: נועם"
                  value={partner2Name}
                  onChange={(e) => setPartner2Name(e.target.value)}
                />
              </div>
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>אימייל בן/בת זוג 2 (לניהול משותף)</label>
              <input
                style={{ ...styles.input, ...(isPartner ? { opacity: 0.6 } : {}) }}
                type="email"
                placeholder="partner@example.com (אופציונלי)"
                value={partner2Email}
                onChange={(e) => setPartner2Email(e.target.value)}
                disabled={isPartner}
              />
            </div>

            <div style={profileStyles.rowTwoCols}>
              <div style={styles.fieldGroup}>
                <label style={styles.label}>תאריך חתונה *</label>
                <input
                  style={styles.input}
                  type="date"
                  value={weddingDate}
                  onChange={(e) => setWeddingDate(e.target.value)}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>מגזר / אופי אירוע *</label>
                <select
                  style={styles.input}
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                >
                  <option value="">בחרו מגזר...</option>
                  {SECTORS.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={profileStyles.rowTwoCols}>
              <div style={styles.fieldGroup}>
                <label style={styles.label}>עיר / אזור אירוע</label>
                <input
                  style={styles.input}
                  type="text"
                  placeholder="לדוגמה: מרכז / ירושלים"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>

              <div style={styles.fieldGroup}>
                <label style={styles.label}>כמות מוזמנים משוערת</label>
                <input
                  style={styles.input}
                  type="number"
                  placeholder="לדוגמה: 300"
                  value={guestsCount}
                  onChange={(e) => setGuestsCount(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" style={styles.button} disabled={saving}>
              {saving ? 'שומר...' : 'שמירת פרופיל זוג ✨'}
            </button>

            {message && (
              <div
                style={{
                  ...styles.alertBox,
                  backgroundColor: isError ? '#fef2f2' : '#f0fdf4',
                  color: isError ? '#b91c1c' : '#15803d',
                  borderColor: isError ? '#fecaca' : '#bbf7d0'
                }}
              >
                {message}
              </div>
            )}

            <button
              type="button"
              style={{ ...styles.logoutButton, background: '#efeaf9', color: '#4c3882' }}
              onClick={() => navigate('/couple-dashboard')}
            >
              חזרה לדף הבית שלי ←
            </button>

            <button
              type="button"
              style={styles.logoutButton}
              onClick={onLogout}
            >
              התנתקות מהמערכת ({userEmail})
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

const profileStyles = {
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px'
  },
  rowTwoCols: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px'
  },
  summaryWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px'
  },
  shareBanner: {
    padding: '12px 14px',
    borderRadius: '12px',
    border: '1px solid',
    fontSize: '13.5px',
    lineHeight: '1.5'
  },
  shareContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    alignItems: 'flex-start'
  },
  copyBtn: {
    padding: '6px 12px',
    backgroundColor: '#ffffff',
    color: '#5f469e',
    border: '1px solid #cbbce8',
    borderRadius: '8px',
    fontSize: '12.5px',
    fontWeight: '700',
    cursor: 'pointer'
  },
  detailsBox: {
    backgroundColor: '#faf8fe',
    border: '1px solid #e2daf5',
    borderRadius: '14px',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    marginTop: '2px'
  },
  detailRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '14px',
    borderBottom: '1px solid #efeaf9',
    paddingBottom: '8px'
  },
  detailLabel: {
    color: '#6b647d',
    fontWeight: '600'
  },
  detailValue: {
    color: '#2c2247',
    fontWeight: '700'
  }
};

export default CoupleProfile;
