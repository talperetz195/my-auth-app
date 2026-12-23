import re
from fastapi import HTTPException


# בדיקת אימייל וסיסמה (אותם כללים כמו בהרשמה ובהתחברות)
def validate_credentials(email: str, password: str):
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(status_code=400, detail="כתובת אימייל לא תקינה")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="הסיסמה צריכה להכיל לפחות 6 תווים")
