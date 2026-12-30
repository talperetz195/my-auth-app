import React from 'react';
import { Navigate, Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';

function ProtectedRoute({ user, userRole, allowedRoles, styles, children }) {
  // 1. אם המשתמש לא מחובר בכלל -> החזרה למסך ההתחברות
  if (!user) {
    return <Navigate to="/" replace />;
  }

  // 2. אם למשתמש אין הרשאה מתאימה לעמוד הזה -> מסך 403 מעוצב (משימה 220.3)
  if (allowedRoles && !allowedRoles.includes(userRole)) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <BrandLogo size="small" />
          <div style={forbiddenStyles.badge}>⛔ שגיאה 403 • אין הרשאה</div>
          <h1 style={styles.title}>הגישה לעמוד זה חסומה</h1>
          <p style={styles.subtitle}>
            אין לחשבון שלך (<strong>{user}</strong>) הרשאה לצפות באזור זה.
            <br />
            סוג החשבון הנוכחי שלך הוא: <strong>{translateRole(userRole)}</strong>.
          </p>

          <Link to="/" style={forbiddenStyles.homeButton}>
            חזרה למסך הבית שלי ←
          </Link>
        </div>
      </div>
    );
  }

  // 3. המשתמש מורשה -> הצגת העמוד המבוקש
  return children;
}

function translateRole(role) {
  if (role === 'admin') return 'מנהל מערכת';
  if (role === 'supplier') return 'ספק אירועים';
  return 'זוג מתחתן';
}

const forbiddenStyles = {
  badge: {
    alignSelf: 'center',
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    padding: '6px 16px',
    borderRadius: '999px',
    fontSize: '13.5px',
    fontWeight: '700'
  },
  homeButton: {
    padding: '13px',
    background: 'linear-gradient(135deg, #866bc9 0%, #775BBE 100%)',
    color: 'white',
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: '600',
    textAlign: 'center',
    textDecoration: 'none',
    marginTop: '8px',
    boxShadow: '0 4px 12px rgba(119, 91, 190, 0.25)'
  }
};

export default ProtectedRoute;