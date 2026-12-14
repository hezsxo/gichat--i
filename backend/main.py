
import os
import secrets
from string import ascii_letters, punctuation

import bcrypt
import sqlite3
import time
from database import _db, init_users
from fastapi import FastAPI, HTTPException, Request, Response
from pydantic import BaseModel, Field


app = FastAPI()

init_users()
sessions: dict[str, tuple[int, float]] = {}
SESSION_COOKIE = "session_id"

def current_user_id(request: Request):
    key = request.cookies.get(SESSION_COOKIE)
    session = sessions.get(key)
    if session and session[1] > time.time():
        return session[0]
    sessions.pop(key, None)
    return None


# 요청 데이터 형식
class UsernameRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)


class AuthRequest(UsernameRequest):
    password: str = Field(min_length=1, max_length=72)


class DisplayNameRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=50)


class SignupRequest(AuthRequest, DisplayNameRequest):
    pass


def visible_name(value: str) -> str:
    name = " ".join(value.split())
    if not name:
        raise HTTPException(400, "이름을 입력하세요.")
    return name


def signup_username(username: str) -> str:
    username = username.strip()
    if not username:
        raise HTTPException(400, "아이디를 입력하세요.")
    return username


@app.post("/auth/check-username")
def check_username(data: UsernameRequest):
    username = signup_username(data.username)
    with _db() as db:
        user = db.execute("SELECT 1 FROM users WHERE username=?", (username,)).fetchone()
    return {"available": user is None}


# 1. 회원가입
@app.post("/auth/signup", status_code=201)
def signup(data: SignupRequest):
    username = signup_username(data.username)
    display_name = visible_name(data.display_name)
    if (len(data.password) < 8
        or not any(char in ascii_letters for char in data.password)
        or not any(char in punctuation for char in data.password)):
        raise HTTPException(400, "비밀번호는 8글자 이상이며 영문자와 특수문자를 각각 하나 이상 포함해야 합니다.")

    # bcrypt는 비밀번호 입력의 최대 길이가 72바이트
    if len(data.password.encode("utf-8")) > 72:
        raise HTTPException(
            status_code=400,
            detail="비밀번호는 UTF-8 기준 72바이트 이하여야 합니다.",
        )

    password_hash = bcrypt.hashpw(
        data.password.encode("utf-8"),
        bcrypt.gensalt(),
    ).decode("utf-8")

    try:
        with _db() as db:
            db.execute(
                "INSERT INTO users(username, password_hash, display_name) VALUES(?, ?, ?)",
                (username, password_hash, display_name),
            )
    except sqlite3.IntegrityError:
        raise HTTPException(409, "이미 사용 중인 사용자 이름입니다.")
    return {"message": "회원가입 성공"}


# 2. 로그인
@app.post("/auth/login")
def login(data: AuthRequest, request: Request, response: Response):
    with _db() as db:
        user = db.execute("SELECT id,password_hash FROM users WHERE username=?",
                          (data.username,)).fetchone()

    # 사용자 이름이 없거나 비밀번호가 틀리면 동일한 오류 반환
    if user is None or len(data.password.encode("utf-8")) > 72 or not bcrypt.checkpw(
        data.password.encode("utf-8"),
        user["password_hash"].encode("utf-8"),
    ):
        raise HTTPException(
            status_code=401,
            detail="사용자 이름 또는 비밀번호가 올바르지 않습니다.",
        )

    # 기존 세션을 폐기하고 새 세션 ID 발급
    old_session_id = request.cookies.get(SESSION_COOKIE)
    if old_session_id:
        sessions.pop(old_session_id, None)

    session_id = secrets.token_urlsafe(32)
    sessions[session_id] = (user["id"], time.time() + 86400)

    response.set_cookie(
        key=SESSION_COOKIE,
        value=session_id,
        httponly=True,
        secure=os.getenv("COOKIE_SECURE", "false").lower() == "true",
        samesite="lax",
        max_age=60 * 60 * 24,
        path="/",
    )

    return {"message": "로그인 성공"}


# 3. 로그아웃
@app.post("/auth/logout")
def logout(request: Request, response: Response):
    session_id = request.cookies.get(SESSION_COOKIE)

    if session_id:
        sessions.pop(session_id, None)

    response.delete_cookie(
        key=SESSION_COOKIE,
        path="/",
        httponly=True,
        secure=os.getenv("COOKIE_SECURE", "false").lower() == "true",
        samesite="lax",
    )

    return {"message": "로그아웃 성공"}



@app.get("/me")
def get_me(request: Request):
    with _db() as db:
        user = db.execute("SELECT id, username, display_name, created_at FROM users WHERE id=?",
                          (current_user_id(request),)).fetchone()
    if user is None:
        raise HTTPException(401, "로그인이 필요합니다.")
    return {"user": dict(user)}


@app.patch("/me")
def update_display_name(data: DisplayNameRequest, request: Request):
    user_id = current_user_id(request)
    if user_id is None:
        raise HTTPException(401, "로그인이 필요합니다.")
    name = visible_name(data.display_name)
    with _db() as db:
        result = db.execute("UPDATE users SET display_name=? WHERE id=?", (name, user_id))
        if result.rowcount != 1:
            raise HTTPException(401, "로그인이 필요합니다.")
    return {"display_name": name}
