import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

function AuthPage({ serverUrl, onLoginSuccess, styles }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' או 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();

    if (!email || !password) {
      setMessage('נא למלא כתובת מייל וסיסמה');
      setIsError(true);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setMessage('כתובת אימייל לא תקינה');
      setIsError(true);
      return;
    }

    if (password.length < 6) {
      setMessage('הסיסמה צריכה להכיל לפחות 6 תווים');
      setIsError(true);
      return;
    }

    // בדיקת אימות סיסמה — רק במצב הרשמה!
    if (mode === 'register') {
      if (!confirmPassword) {
        setMessage('נא לאמת את הסיסמה');
        setIsError(true);
        return;
      }
      if (password !== confirmPassword) {
        setMessage('הסיסמאות אינן תואמות');
        setIsError(true);
        return;
      }
    }

    setIsLoading(true);
    setMessage('');

    const endpoint = mode === 'login' ? '/api/login' : '/api/register';

    try {
      const response = await fetch(`${serverUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (response.ok) {
        if (mode === 'login' && data.user_id !== undefined && data.user_id !== null) {
          localStorage.setItem('weddhub_user_id', String(data.user_id));
        }
        setMessage(data.message);
        setIsError(false);
        onLoginSuccess(email, data.role || 'couple');
      } else {
        setMessage(data.detail || 'אירעה שגיאה');
        setIsError(true);
      }
    } catch (err) {
      setMessage('לא ניתן להתחבר לשרת');
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMode = () => {
    if (!isLoading) {
      setMode(mode === 'login' ? 'register' : 'login');
      setMessage('');
      setConfirmPassword('');
    }
  };

  return (
    <div style={styles.container}>
      <form style={styles.card} onSubmit={handleSubmit} noValidate>
        <div style={styles.brandBadge} translate="no">💍 WeddHub</div>
        <h1 style={styles.title}>
          {mode === 'login' ? 'התחברות למערכת' : 'יצירת חשבון חדש'}
        </h1>
        <p style={styles.subtitle}>
          {mode === 'login'
            ? 'שמחים לראות אתכם שוב! הזינו פרטים לכניסה'
            : 'הצטרפו אלינו לתכנון האירוע המושלם'}
        </p>

        <div style={styles.fieldGroup}>
          <label style={styles.label}>כתובת אימייל</label>
          <input
            style={styles.input}
            type="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
          />
        </div>

        <div style={styles.fieldGroup}>
          <label style={styles.label}>סיסמה</label>
          <input
            style={styles.input}
            type="password"
            placeholder="לפחות 6 תווים"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
          />
        </div>

        {/* שדה אימות סיסמה — מופיע רק במצב הרשמה */}
        {mode === 'register' && (
          <div style={styles.fieldGroup}>
            <label style={styles.label}>אימות סיסמה</label>
            <input
              style={styles.input}
              type="password"
              placeholder="הזינו שוב את הסיסמה"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isLoading}
            />
          </div>
        )}

        <button
          type="submit"
          style={{
            ...styles.button,
            opacity: isLoading ? 0.75 : 1,
            cursor: isLoading ? 'not-allowed' : 'pointer'
          }}
          disabled={isLoading}
        >
          {isLoading
            ? (mode === 'login' ? 'מתחבר...' : 'יוצר חשבון...')
            : (mode === 'login' ? 'כניסה' : 'הרשמה')}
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

        <p style={styles.switchText}>
          {mode === 'login' ? 'עדיין אין לכם חשבון? ' : 'כבר רשומים למערכת? '}
          <span style={styles.switchLink} onClick={toggleMode}>
            {mode === 'login' ? 'הירשמו כאן' : 'התחברו כאן'}
          </span>
        </p>

        {/* אזור הגשת בקשת הצטרפות כספק */}
        <div style={supplierStyles.section}>
          <p style={supplierStyles.question}>
            אתם אנשי מקצוע לחתונה (צלמים, דיג׳יי, עיצוב)?
          </p>

          <button
            type="button"
            style={supplierStyles.button}
            onClick={() => navigate('/supplier-apply')}
          >
            <span>✨</span>
            <span translate="no">הגשת בקשה להצטרפות כספק חדש ל-WeddHub</span>
          </button>

          <p style={supplierStyles.footnote}>
            - כניסת ספק פעילה מתאפשרת לאחר אישור מנהל המערכת
          </p>
        </div>
      </form>
    </div>
  );
}

const supplierStyles = {
  section: {
    marginTop: '8px',
    paddingTop: '18px',
    borderTop: '1px solid #eae4f7',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '10px'
  },
  question: {
    margin: 0,
    fontSize: '13.5px',
    color: '#5f5773',
    fontWeight: '500',
    textAlign: 'center'
  },
  button: {
    width: '100%',
    padding: '12px 16px',
    backgroundColor: '#f6f3fc',
    color: '#4c3882',
    border: '1.5px solid #cbbce8',
    borderRadius: '12px',
    fontSize: '14px',
    fontWeight: '700',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    boxShadow: '0 2px 8px rgba(119, 91, 190, 0.08)'
  },
  footnote: {
    margin: 0,
    fontSize: '12px',
    color: '#88809c',
    textAlign: 'center'
  }
};

export default AuthPage;