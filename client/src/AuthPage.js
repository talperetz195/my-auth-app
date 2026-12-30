import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BrandLogo from './BrandLogo';

function AuthPage({ serverUrl, onLoginSuccess, styles }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' או 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
        if (data.user_id !== undefined && data.user_id !== null) {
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
    <div style={splitStyles.pageWrapper}>
      {/* צד ימין: כרטיסיית ההתחברות / הרשמה של WeddHub */}
      <div style={splitStyles.formSide}>
        <form style={{ ...styles.card, maxWidth: '420px' }} onSubmit={handleSubmit} noValidate>
          <BrandLogo size="large" />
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
            <div style={splitStyles.passwordWrap}>
              <input
                style={{ ...styles.input, paddingLeft: '42px' }}
                type={showPassword ? 'text' : 'password'}
                placeholder="לפחות 6 תווים"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
              />
              <button
                type="button"
                style={splitStyles.eyeBtn}
                onClick={() => setShowPassword(!showPassword)}
                title={showPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div style={styles.fieldGroup}>
              <label style={styles.label}>אימות סיסמה</label>
              <input
                style={styles.input}
                type={showPassword ? 'text' : 'password'}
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
              : (mode === 'login' ? 'כניסה למערכת ←' : 'הרשמה ←')}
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
      {/* צד שמאל: כותרת וקולאז' תמונות בצורת לב */}
      <div style={splitStyles.showcaseSide}>
        <div style={splitStyles.showcaseInner}>
          <div style={splitStyles.quoteBox}>
            <h2 style={splitStyles.heroHeadline}>
              כל מה שצריך לניהול חתונה{' '}
              <span style={splitStyles.heroAccent}>במקום אחד.</span>
            </h2>
            <p style={splitStyles.heroSubtext}>
              חיפוש ספקים פנויים לפי תאריך ומגזר, סנכרון מלא בין בני הזוג ותכנון שקט ומסודר עד ליום הגדול.
            </p>
          </div>

          <div style={splitStyles.collageWrapper}>
            <img
              src="/images/heart-collage.png"
              alt="קולאז' חתונה"
              style={splitStyles.heartImage}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

const splitStyles = {
  pageWrapper: {
    minHeight: '100vh',
    display: 'flex',
    flexWrap: 'wrap',
    direction: 'rtl',
    fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    backgroundColor: '#ffffff',
  },
  formSide: {
    flex: '0 0 40%',
    minWidth: '380px',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '32px 24px',
    backgroundColor: '#faf8fe',
    borderLeft: '1px solid #ece5f9',
    zIndex: 2,
  },
  passwordWrap: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  eyeBtn: {
    position: 'absolute',
    left: '12px',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '16px',
    padding: '4px',
    opacity: 0.75,
  },
  showcaseSide: {
    flex: '1 1 60%',
    minWidth: '420px',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px 28px',
    overflow: 'hidden',
  },
  showcaseInner: {
    maxWidth: '780px',
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '32px',
  },
  quoteBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    textAlign: 'right',
    width: '100%',
    paddingRight: '20px',
    zIndex: 2,
  },
  heroHeadline: {
    margin: 0,
    fontSize: '36px',
    fontWeight: '800',
    color: '#2c2247',
    lineHeight: '1.22',
  },
  heroAccent: {
    color: '#775BBE',
  },
  heroSubtext: {
    margin: 0,
    fontSize: '16.5px',
    color: '#5f5773',
    lineHeight: '1.55',
  },
  collageWrapper: {
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: '14px',
  },
  heartImage: {
    width: '100%',
    maxWidth: '780px',
    height: 'auto',
    objectFit: 'contain',
    display: 'block',
    transform: 'scale(1.32)',
  },
};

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