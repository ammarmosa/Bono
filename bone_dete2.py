from fastapi import FastAPI, Form, Request
from fastapi.responses import JSONResponse
import sqlite3
import bcrypt
import jwt
from datetime import datetime, timedelta

app = FastAPI(title="Bone Detect Auth API")

SECRET_KEY = "secret_key_123"

# ✅ إنشاء قاعدة البيانات
def init_db():
    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS blacklist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            token TEXT NOT NULL
        )
    """)

    conn.commit()
    conn.close()

init_db()

# ✅ تسجيل مستخدم جديد
@app.post("/register")
async def register(name: str = Form(...), email: str = Form(...), password: str = Form(...)):
    try:
        conn = sqlite3.connect("users.db")
        cursor = conn.cursor()

        cursor.execute("SELECT * FROM users WHERE email=?", (email,))
        if cursor.fetchone():
            conn.close()
            return JSONResponse(content={"error": "Email already exists"}, status_code=400)

        hashed_pw = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
        cursor.execute("INSERT INTO users (name, email, password) VALUES (?, ?, ?)", (name, email, hashed_pw))
        conn.commit()
        conn.close()

        return JSONResponse(content={"message": "User registered successfully"}, status_code=200)
    except Exception as e:
        return JSONResponse(content={"error": str(e)}, status_code=500)

# ✅ تسجيل الدخول
@app.post("/login")
async def login(email: str = Form(...), password: str = Form(...)):
    try:
        conn = sqlite3.connect("users.db")
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM users WHERE email=?", (email,))
        user = cursor.fetchone()
        conn.close()

        if not user:
            return JSONResponse(content={"error": "User not found"}, status_code=404)

        stored_password = user[3]
        if not bcrypt.checkpw(password.encode(), stored_password.encode()):
            return JSONResponse(content={"error": "Invalid password"}, status_code=401)

        token = jwt.encode(
            {"email": email, "exp": datetime.utcnow() + timedelta(hours=5)},
            SECRET_KEY,
            algorithm="HS256"
        )

        return JSONResponse(content={"message": "Login successful", "token": token})
    except Exception as e:
        return JSONResponse(content={"error": str(e)}, status_code=500)

# 🔎 التحقق من التوكن
def verify_token(request: Request):
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None, JSONResponse(content={"error": "Missing or invalid token"}, status_code=401)

    token = auth_header.split(" ")[1]

    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM blacklist WHERE token=?", (token,))
    blacklisted = cursor.fetchone()
    conn.close()

    if blacklisted:
        return None, JSONResponse(content={"error": "Token has been revoked"}, status_code=401)

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        return payload, token
    except jwt.ExpiredSignatureError:
        return None, JSONResponse(content={"error": "Token expired"}, status_code=401)
    except jwt.InvalidTokenError:
        return None, JSONResponse(content={"error": "Invalid token"}, status_code=401)

# ✅ عرض الملف الشخصي
@app.get("/profile")
async def profile(request: Request):
    payload, token = verify_token(request)
    if isinstance(token, JSONResponse):
        return token

    email = payload.get("email")
    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    cursor.execute("SELECT name, email FROM users WHERE email=?", (email,))
    user = cursor.fetchone()
    conn.close()

    if not user:
        return JSONResponse(content={"error": "User not found"}, status_code=404)

    return JSONResponse(content={"name": user[0], "email": user[1]}, status_code=200)

# ✅ تعديل الملف الشخصي (مع تسجيل خروج تلقائي بعد تغيير الباسورد)
@app.put("/update_profile")
async def update_profile(
    request: Request,
    name: str = Form(None),
    current_password: str = Form(None),
    new_password: str = Form(None)
):
    payload, token = verify_token(request)
    if isinstance(token, JSONResponse):
        return token

    email = payload.get("email")
    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    cursor.execute("SELECT password FROM users WHERE email=?", (email,))
    user = cursor.fetchone()

    if not user:
        conn.close()
        return JSONResponse(content={"error": "User not found"}, status_code=404)

    updates = []
    params = []

    if name:
        updates.append("name=?")
        params.append(name)

    if new_password:
        if not current_password:
            conn.close()
            return JSONResponse(content={"error": "Current password is required"}, status_code=400)

        stored_password = user[0]
        if not bcrypt.checkpw(current_password.encode(), stored_password.encode()):
            conn.close()
            return JSONResponse(content={"error": "Current password is incorrect"}, status_code=401)

        hashed_pw = bcrypt.hashpw(new_password.encode(), bcrypt.gensalt()).decode()
        updates.append("password=?")
        params.append(hashed_pw)

        # 🚫 تسجيل خروج تلقائي بعد تغيير الباسورد
        cursor.execute("INSERT INTO blacklist (token) VALUES (?)", (token,))
        conn.commit()

    if not updates:
        conn.close()
        return JSONResponse(content={"error": "No fields to update"}, status_code=400)

    params.append(email)
    query = f"UPDATE users SET {', '.join(updates)} WHERE email=?"
    cursor.execute(query, params)
    conn.commit()
    conn.close()

    return JSONResponse(content={"message": "Profile updated successfully. Please login again."}, status_code=200)

# 🚪 تسجيل الخروج اليدوي
@app.post("/logout")
async def logout(request: Request):
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return JSONResponse(content={"error": "Missing or invalid token"}, status_code=401)

    token = auth_header.split(" ")[1]

    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    cursor.execute("INSERT INTO blacklist (token) VALUES (?)", (token,))
    conn.commit()
    conn.close()

    return JSONResponse(content={"message": "Logged out successfully"}, status_code=200)
