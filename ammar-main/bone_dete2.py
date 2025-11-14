from fastapi import FastAPI, Form, Request
from fastapi.responses import JSONResponse
import sqlite3
import bcrypt
import jwt
from datetime import datetime, timedelta

app = FastAPI(title="Bone Detect Auth API")

SECRET_KEY = "secret_key_123"

# إنشاء قاعدة البيانات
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

#  Register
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

        # 🔥 إنشاء توكن فوري بعد التسجيل
        token = jwt.encode(
            {"email": email, "exp": datetime.utcnow() + timedelta(hours=5)},
            SECRET_KEY,
            algorithm="HS256"
        )

        conn.close()

        return JSONResponse(content={
            "message": "User registered successfully",
            "token": token
        }, status_code=200)

    except Exception as e:
        return JSONResponse(content={"error": str(e)}, status_code=500)


#  Login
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

        return JSONResponse(content={
            "message": "Login successful",
            "token": token,
            "name": user[1]
        })

    except Exception as e:
        return JSONResponse(content={"error": str(e)}, status_code=500)
