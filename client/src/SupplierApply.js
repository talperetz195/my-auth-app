import React, { useState } from 'react';
import { Link } from 'react-router-dom';

// התחומים והאזורים: הערכים באנגלית זהים לשרת ולמסד, התוויות בעברית למשתמש
const CATEGORIES = [
  { value: 'photography', label: 'צילום' },
  { value: 'dj', label: 'DJ' },
  { value: 'design', label: 'עיצוב אירועים' },
  { value: 'makeup', label: 'איפור' },
  { value: 'hair', label: 'עיצוב שיער' },
  { value: 'venue', label: 'אולם / גן אירועים' },
  { value: 'bride_guidance', label: 'הדרכת כלות' },
  { value: 'groom_guidance', label: 'הדרכת חתנים' },
  { value: 'bridal_dresses', label: 'סטודיו לשמלות כלה' },
  { value: 'other', label: 'אחר' },
];

const REGIONS = [
  { value: 'north', label: 'צפון' },
  { value: 'center', label: 'מרכז' },
  { value: 'jerusalem', label: 'ירושלים' },
  { value: 'south', label: 'דרום' },
  { value: 'sharon', label: 'שרון' },
  { value: 'shfela', label: 'שפלה' },
];

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const errorBox = { background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' };
const successBox = { background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' };

function SupplierApply({ serverUrl, styles }) {
  const [form, setForm] = useState({
    email: '', password: '', confirmPassword: '',
    businessName: '', contactName: '', phone: '',
    region: '', city: '', website: '', description: '',
  });
  const [categories, setCategories] = useState([]);
  const [otherCategory, setOtherCategory] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // סימון / ביטול סימון של תחום
  const toggleCategory = (value) => {
    setCategories((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value]
    );
  };

  // בדיקת מילים בשדה "אחר" (מוגבל לעד 9 מילים ו-60 תווים)
  const handleOtherCategoryChange = (e) => {
    const val = e.target.value;
    const words = val.trim().split(/\s+/).filter(Boolean);
    if (words.length <= 9) {
      setOtherCategory(val);
    }
  };

  const otherWordCount = otherCategory.trim()
    ? otherCategory.trim().split(/\s+/).filter(Boolean).length
    : 0;

  // בדיקות בצד הלקוח (השרת בודק שוב בכל מקרה)
  const validate = () => {
    if (!emailRegex.test(form.email.trim())) return 'כתובת אימייל לא תקינה';
    if (form.password.length < 6) return 'הסיסמה צריכה להכיל לפחות 6 תווים';
    if (form.password !== form.confirmPassword) return 'הסיסמאות אינן תואמות';
    if (!form.businessName.trim() || !form.contactName.trim() || !form.phone.trim())
      return 'נא למלא את כל שדות החובה';
    if (categories.length === 0) return 'יש לבחור לפחות תחום אחד';
    if (categories.includes('other')) {
      const trimmedOther = otherCategory.trim();
      if (!trimmedOther) return "נא לפרט את תחום העיסוק תחת 'אחר'";
      if (trimmedOther.split(/\s+/).length > 9) return "פירוט תחום 'אחר' מוגבל לעד 9 מילים";
    }
    if (!form.region) return 'יש לבחור אזור';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    // החלפת 'other' בטקסט החופשי שנכתב כך שהכל נשלח בתוך מערך categories המקורי
    const finalCategories = categories.map((c) =>
      c === 'other' ? otherCategory.trim() : c
    );

    setLoading(true);
    try {
      const response = await fetch(`${serverUrl}/api/register-supplier`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email.trim(),
          password: form.password,
          business_name: form.businessName.trim(),
          contact_name: form.contactName.trim(),
          categories: finalCategories,
          phone: form.phone.trim(),
          region: form.region,
          city: form.city.trim() || null,
          website: form.website.trim() || null,
          description: form.description.trim() || null,
        }),
      });
      const data = await response.json();

      if (response.ok) {
        setSuccessMessage(data.message);
      } else {
        // שגיאה מהשרת: טקסט (400/500) או רשימה (422 מ-Pydantic)
        setError(typeof data.detail === 'string' ? data.detail : 'אירעה שגיאה, בדקו את הפרטים');
      }
    } catch {
      setError('לא ניתן להתחבר לשרת');
    } finally {
      setLoading(false);
    }
  };

  // מסך הצלחה: מחליף את הטופס
  if (successMessage) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <div style={styles.brandBadge} translate="no">💍 WeddHub</div>
          <h1 style={styles.title}>הבקשה נשלחה</h1>
          <div style={{ ...styles.alertBox, ...successBox }}>{successMessage}</div>
          <Link to="/" style={styles.secondaryLink}>חזרה למסך הכניסה ←</Link>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={{ ...styles.card, maxWidth: '470px' }}>
        <div style={styles.brandBadge} translate="no">💍 WeddHub</div>
        <h1 style={styles.title}>הגשת בקשת ספק</h1>
        <p style={styles.subtitle}>מלאו את הפרטים, והבקשה תועבר לאישור מנהל המערכת</p>

        <form onSubmit={handleSubmit} noValidate>
          {/* פרטי התחברות */}
          <div style={styles.fieldGroup}>
            <label style={styles.label}>אימייל *</label>
            <input style={styles.input} type="email" name="email" value={form.email} onChange={handleChange} />
          </div>
          <div style={formStyles.twoCols}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>סיסמה *</label>
              <input style={styles.input} type="password" name="password" value={form.password} onChange={handleChange} />
            </div>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>אימות סיסמה *</label>
              <input style={styles.input} type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} />
            </div>
          </div>

          {/* פרטי העסק */}
          <div style={styles.fieldGroup}>
            <label style={styles.label}>שם העסק *</label>
            <input style={styles.input} name="businessName" value={form.businessName} onChange={handleChange} />
          </div>
          <div style={formStyles.twoCols}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>איש/אשת קשר *</label>
              <input style={styles.input} name="contactName" value={form.contactName} onChange={handleChange} />
            </div>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>טלפון *</label>
              <input style={styles.input} type="tel" name="phone" value={form.phone} onChange={handleChange} />
            </div>
          </div>

          {/* תחומים */}
          <div style={styles.fieldGroup}>
            <label style={styles.label}>תחומים * (אפשר לבחור כמה)</label>
            <div style={formStyles.twoCols}>
              {CATEGORIES.map((c) => (
                <label key={c.value} style={formStyles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={categories.includes(c.value)}
                    onChange={() => toggleCategory(c.value)}
                  />
                  {c.label}
                </label>
              ))}
            </div>

            {categories.includes('other') && (
              <div style={{ ...styles.fieldGroup, marginBottom: '14px' }}>
                <label style={styles.label}>
                  פירוט תחום "אחר" * ({otherWordCount}/9 מילים)
                </label>
                <input
                  style={styles.input}
                  type="text"
                  maxLength={60}
                  placeholder="לדוגמה: בר מתוקים, עמדת צילום, קייטרינג..."
                  value={otherCategory}
                  onChange={handleOtherCategoryChange}
                />
              </div>
            )}
          </div>

          {/* מיקום */}
          <div style={formStyles.twoCols}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>אזור *</label>
              <select style={styles.input} name="region" value={form.region} onChange={handleChange}>
                <option value="">בחרו אזור</option>
                {REGIONS.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>עיר</label>
              <input style={styles.input} name="city" value={form.city} onChange={handleChange} />
            </div>
          </div>

          {/* פרטים נוספים */}
          <div style={styles.fieldGroup}>
            <label style={styles.label}>אתר / עמוד ברשתות</label>
            <input style={styles.input} name="website" value={form.website} onChange={handleChange} dir="ltr" />
          </div>
          <div style={styles.fieldGroup}>
            <label style={styles.label}>תיאור העסק ({form.description.length}/300)</label>
            <textarea
              style={{ ...styles.input, minHeight: '80px', resize: 'vertical' }}
              name="description"
              value={form.description}
              onChange={handleChange}
              maxLength={300}
            />
          </div>

          <button style={styles.button} type="submit" disabled={loading}>
            {loading ? 'שולח...' : 'שליחת בקשה'}
          </button>

          {error && (
            <div style={{ ...styles.alertBox, ...errorBox, marginTop: '12px' }}>
              {error}
            </div>
          )}
        </form>

        <Link to="/" style={styles.secondaryLink}>חזרה למסך הכניסה ←</Link>
      </div>
    </div>
  );
}

const formStyles = {
  twoCols: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' },
  checkboxLabel: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', cursor: 'pointer' },
};

export default SupplierApply;