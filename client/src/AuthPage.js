import React, { useState } from 'react';

function AuthPage({ serverUrl, onLoginSuccess, styles }) {
  const [mode, setMode] = useState('login'); // 'login' או 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
        setMessage(data.message);
        setIsError(false);
        onLoginSuccess(email);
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

  return (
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
}

export default AuthPage;