import os, re, secrets, sqlite3
from typing import Literal, Optional
from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from ai import chain

DB = os.getenv("DB_PATH", "civic.db")
KEY = os.getenv("ADMIN_KEY") or secrets.token_urlsafe(8)
print("Staff key:", KEY)
DANGER = re.compile(r"live wire|electric shock|fire\b|gas leak|collaps|drowning|വൈദ്യുതി കമ്പി", re.I)
app = FastAPI()

def db(sql, args=()):
    con = sqlite3.connect(DB, timeout=10)
    con.row_factory = sqlite3.Row
    try:
        with con:
            return [dict(r) for r in con.execute(sql, args).fetchall()]
    finally:
        con.close()

db("""CREATE TABLE IF NOT EXISTS t(code TEXT PRIMARY KEY, text TEXT, key TEXT, photo TEXT, lat REAL, lng REAL,
 status TEXT DEFAULT 'new', category TEXT, priority TEXT, location TEXT, summary TEXT, reply TEXT,
 ai_category TEXT, ai_priority TEXT, reports INTEGER DEFAULT 1, created TEXT DEFAULT CURRENT_TIMESTAMP)""")

class New(BaseModel):
    text: str = Field(min_length=5, max_length=1000)
    photo: Optional[str] = Field(None, max_length=1_500_000, pattern=r"^data:image/(jpeg|png);base64,[A-Za-z0-9+/=]+$")
    lat: Optional[float] = Field(None, ge=-90, le=90)
    lng: Optional[float] = Field(None, ge=-180, le=180)

class Edit(BaseModel):
    category: Literal["electricity", "water", "roads", "waste", "other"]
    priority: Literal["low", "medium", "high"]
    status: Literal["new", "approved", "closed"]

def triage(code, text):
    try:
        t = chain.invoke({"complaint": text})
        p = "high" if DANGER.search(text) else t.priority
        # COALESCE keeps anything staff already set
        db("""UPDATE t SET category=COALESCE(category,?), priority=COALESCE(priority,?), ai_category=?, ai_priority=?,
              location=?, summary=?, reply=? WHERE code=?""",
           (t.category, p, t.category, p, t.location, t.summary, t.reply, code))
    except Exception as e:
        print("Triage failed, left for staff:", code, e)

def staff(x_key: str = Header("")):
    if not secrets.compare_digest(x_key.encode(), KEY.encode()):
        raise HTTPException(401, "Wrong staff key")

@app.get("/")
def home():
    return FileResponse("static/index.html")

@app.post("/api/complaints")
def create(c: New, bg: BackgroundTasks):
    key = " ".join(c.text.lower().split())
    old = db("SELECT code FROM t WHERE key=? AND status!='closed' AND created>datetime('now','-1 day')", (key,))
    if old:
        db("UPDATE t SET reports=reports+1 WHERE code=?", (old[0]["code"],))
        return old[0]
    code = secrets.token_hex(4).upper()
    p = "high" if DANGER.search(c.text) else None
    db("INSERT INTO t(code,text,key,photo,lat,lng,priority) VALUES(?,?,?,?,?,?,?)",
       (code, c.text, key, c.photo, c.lat, c.lng, p))
    bg.add_task(triage, code, c.text)
    return {"code": code}

@app.get("/api/track/{code}")
def track(code: str):
    rows = db("SELECT status, category, reply FROM t WHERE code=?", (code.strip().upper(),))
    if not rows:
        raise HTTPException(404, "No ticket with that number")
    return rows[0]

@app.get("/api/tickets", dependencies=[Depends(staff)])
def tickets():
    return db("""SELECT * FROM t ORDER BY status='closed',
      CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, created DESC LIMIT 200""")

@app.patch("/api/tickets/{code}", dependencies=[Depends(staff)])
def edit(code: str, e: Edit):
    db("UPDATE t SET category=?, priority=?, status=? WHERE code=?", (e.category, e.priority, e.status, code))
    return {"ok": True}

@app.get("/app.js")
def script():
    return FileResponse("static/app.js")
