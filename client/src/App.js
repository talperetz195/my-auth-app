import React, { useState } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import Hello from './Hello';

// כתובת השרת — React מדבר עם השרת דרך כתובת זו
const SERVER_URL = 'http://localhost:8000';

function App() {
  const [mode, setMode] = useState('login'); // 'login' או 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // משימה 1.5: שמירת מצב התחברות בדפדפן (נשמר גם אחרי רענון)
  const [loggedInUser, setLoggedInUser] = useState(() => {
    return localStorage.getItem('weddhub_user') || null;
  });

  // פונקציה לשליחת בקשה לשרת
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();

    // בדיקת תקינות מיידית בצד הלקוח (ללא דיליי)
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

    setIsLoading(true);
    setMessage('');

    const endpoint = mode === 'login' ? '/api/login' : '/api/register';

    try {
      const response = await fetch(`${SERVER_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (response.ok) {
        setMessage(data.message);
        setIsError(false);
        // שמירת המשתמש המחובר ומעבר למסך הבית (גם בכניסה וגם בהרשמה)
        localStorage.setItem('weddhub_user', email);
        setLoggedInUser(email);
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

  // פונקציית התנתקות
  const handleLogout = () => {
    localStorage.removeItem('weddhub_user');
    setLoggedInUser(null);
    setEmail('');
    setPassword('');
    setMessage('');
  };

  // מסך הבית למשתמש מחובר
  const welcomePage = (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.brandBadge}>💍 WeddHub</div>
        <h1 style={styles.title}>ברוכים הבאים!</h1>
        <p style={styles.subtitle}>
          מחוברים כעת עם החשבון:<br />
          <strong style={{ color: '#3b2d63' }}>{loggedInUser}</strong>
        </p>

        <Link to="/hello" style={styles.secondaryLink}>
          מעבר לאזור האישי ←
        </Link>

        <button style={styles.logoutButton} onClick={handleLogout}>
          התנתקות מהמערכת
        </button>
      </div>
    </div>
  );

  // מסך כניסה / הרשמה בגוון הסגול המדויק (#775BBE)
  const loginPage = (
    <div style={styles.container}>
      <form style={styles.card} onSubmit={handleSubmit} noValidate>
        <div style={styles.brandBadge}>💍 WeddHub</div>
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

        <div style={styles.divider} />

        <p style={styles.switchText}>
          {mode === 'login' ? 'עדיין אין לכם חשבון? ' : 'כבר רשומים למערכת? '}
          <span
            style={styles.switchLink}
            onClick={() => {
              if (!isLoading) {
                setMode(mode === 'login' ? 'register' : 'login');
                setMessage('');
              }
            }}
          >
            {mode === 'login' ? 'הירשמו כאן' : 'התחברו כאן'}
          </span>
        </p>
      </form>
    </div>
  );

  return (
    <Routes>
      <Route path="/" element={loggedInUser ? welcomePage : loginPage} />
      <Route
        path="/hello"
        element={<Hello user={loggedInUser} serverUrl={SERVER_URL} styles={styles} />}
      />
    </Routes>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #f6f4fc 0%, #eae4f7 100%)',
    fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    direction: 'rtl',
    padding: '20px'
  },
  card: {
    background: '#ffffff',
    padding: '40px 36px',
    borderRadius: '20px',
    boxShadow: '0 12px 35px rgba(119, 91, 190, 0.14)',
    border: '1px solid #e2daf5',
    width: '100%',
    maxWidth: '400px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px'
  },
  brandBadge: {
    alignSelf: 'center',
    background: '#efeaf9',
    color: '#5f469e',
    padding: '6px 16px',
    borderRadius: '999px',
    fontSize: '14px',
    fontWeight: '600',
    letterSpacing: '0.5px'
  },
  title: {
    textAlign: 'center',
    color: '#2c2247',
    fontSize: '26px',
    fontWeight: '700',
    margin: '4px 0 0 0'
  },
  subtitle: {
    textAlign: 'center',
    color: '#6b647d',
    fontSize: '14px',
    margin: '0 0 8px 0',
    lineHeight: '1.5'
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  label: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#3f3852',
    textAlign: 'right'
  },
  input: {
    padding: '12px 14px',
    borderRadius: '10px',
    border: '1px solid #d5cbed',
    backgroundColor: '#faf8fe',
    fontSize: '15px',
    outline: 'none',
    textAlign: 'right',
    transition: 'border-color 0.2s'
  },
  button: {
    padding: '13px',
    background: 'linear-gradient(135deg, #866bc9 0%, #775BBE 100%)',
    color: 'white',
    border: 'none',
    borderRadius: '10px',
    fontSize: '16px',
    fontWeight: '600',
    marginTop: '6px',
    boxShadow: '0 4px 12px rgba(119, 91, 190, 0.3)'
  },
  logoutButton: {
    padding: '12px',
    background: '#f3effb',
    color: '#5f469e',
    border: '1px solid #d5cbed',
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: '600',
    cursor: 'pointer',
    marginTop: '8px'
  },
  secondaryLink: {
    textAlign: 'center',
    color: '#775BBE',
    textDecoration: 'none',
    fontWeight: '600',
    fontSize: '15px',
    padding: '8px'
  },
  alertBox: {
    padding: '10px 14px',
    borderRadius: '10px',
    border: '1px solid',
    fontSize: '14px',
    textAlign: 'center',
    fontWeight: '500'
  },
  divider: {
    height: '1px',
    backgroundColor: '#eae4f7',
    margin: '4px 0'
  },
  switchText: {
    textAlign: 'center',
    margin: 0,
    color: '#6b647d',
    fontSize: '14px'
  },
  switchLink: {
    color: '#775BBE',
    fontWeight: '600',
    cursor: 'pointer',
    textDecoration: 'underline'
  }
};

export default App;
