from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import admin_suppliers, auth, couple_profile, suppliers, supplier_profile
from db import supabase

# יצירת אפליקציית FastAPI
app = FastAPI()

# הרשאת הלקוח (React) לדבר עם השרת — CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# חיבור קבצי ה-endpoints
app.include_router(auth.router)
app.include_router(suppliers.router)
app.include_router(admin_suppliers.router)
app.include_router(couple_profile.router)
app.include_router(supplier_profile.router)

# נקודת קצה לבדיקה שהשרת עובד
@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/hello/{name}")
def hello(name: str):
    return {"message": "hello", "name": name}

def get_wired_supabase_client():
    return supabase
    
app.dependency_overrides[admin_suppliers.get_supabase_client] = get_wired_supabase_client
