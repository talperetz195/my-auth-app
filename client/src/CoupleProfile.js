import React, { useState } from 'react';

function CoupleProfile({ userEmail, styles, onLogout }) {
  const [partner1Name, setPartner1Name] = useState('');
  const [partner2Name, setPartner2Name] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [sector, setSector] = useState('');
  const [city, setCity] = useState('');
  const [guestsCount, setGuestsCount] = useState('');

  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [savedProfile, setSavedProfile] = useState(null);

  const handleSaveProfile = (e) => {
    e.preventDefault();

    // בדיקת תקינות קלט
    if (!partner1Name.trim() || !partner2Name.trim()) {
      setMessage('נא למלא את שמות שני בני הזוג');
      setIsError(true);
      return;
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

    // שמירה זמנית בצד הלקוח עד לחיבור ה-API של חברה ב' (משימה 2.2)
    const profileData = {
      partner1Name: partner1Name.trim(),
      partner2Name: partner2Name.trim(),
      weddingDate,
      sector,
      city: city.trim() || 'טרם נקבע',
      guestsCount: guestsCount || 'טרם נקבע'
    };

    setSavedProfile(profileData);
    setMessage('פרופיל הזוג נשמר בהצלחה!');
    setIsError(false);
  };

  return (
    <div style={styles.container}>
      <div style={{ ...styles.card, maxWidth: '460px' }}>
        <div style={styles.brandBadge} translate="no">💍 WeddHub</div>

        {savedProfile ? (
          // תצוגת סיכום לאחר שמירת הפרופיל
          <div style={profileStyles.summaryWrapper}>
            <h1 style={styles.title}>
              {savedProfile.partner1Name} & {savedProfile.partner2Name}
            </h1>
            <p style={styles.subtitle}>הפרופיל שלכם מוכן! הנה פרטי האירוע:</p>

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
                <span style={profileStyles.detailLabel}>✉️ חשבון מקושר:</span>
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
              עריכת פרטי הפרופיל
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
          // טופס יצירת פרופיל זוג (משימה 2.1)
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
                  <option value="חרדי">חרדי</option>
                  <option value="דתי לאומי">דתי לאומי</option>
                  <option value="מסורתי">מסורתי</option>
                  <option value="חילוני">חילוני</option>
                  <option value="מעורב / אחר">מעורב / אחר</option>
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

            <button type="submit" style={styles.button}>
              שמירת פרופיל זוג ✨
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
  detailsBox: {
    backgroundColor: '#faf8fe',
    border: '1px solid #e2daf5',
    borderRadius: '14px',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    marginTop: '4px'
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