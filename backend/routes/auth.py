import sqlite3
from flask import Blueprint, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from ..database import get_db, row_to_dict
from ..helpers import notify_admins
from ..security import create_token, login_required

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def public_user(user):
    return {k: user[k] for k in
            ("id", "full_name", "username", "phone", "role", "is_active", "created_at")
            if k in user.keys()}


@bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    username = str(data.get("username", "")).strip().lower()
    phone = str(data.get("phone", "")).strip()
    password = str(data.get("password", ""))
    role = str(data.get("role", "user")).strip()
    if role not in ("user", "owner"):
        return jsonify(error="The selected role is not valid."), 400
    if len(full_name) < 3:
        return jsonify(error="Please enter the full name."), 400
    if len(username) < 3 or " " in username:
        return jsonify(error="The username must be at least 3 characters and contain no spaces."), 400
    if len(password) < 6:
        return jsonify(error="The password must be at least 6 characters."), 400

    db = get_db()
    try:
        cursor = db.execute(
            "INSERT INTO users(full_name, username, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)",
            (full_name, username, generate_password_hash(password), phone, role),
        )
    except sqlite3.IntegrityError:
        return jsonify(error="This username is already registered."), 409
    notify_admins(db, "New user", f"{full_name} registered as an {'owner' if role == 'owner' else 'renter'}.")
    db.commit()
    user = db.execute("SELECT * FROM users WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return jsonify(message="Registration completed successfully.", token=create_token(user),
                   user=public_user(user)), 201


@bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip().lower()
    password = str(data.get("password", ""))
    user = get_db().execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
    if user is None or not check_password_hash(user["password_hash"], password):
        return jsonify(error="The username or password is incorrect."), 401
    if not user["is_active"]:
        return jsonify(error="Your account has been deactivated; please contact support."), 403
    return jsonify(message="Signed in successfully.", token=create_token(user),
                   user=public_user(user))


@bp.get("/me")
@login_required
def me():
    return jsonify(user=row_to_dict(g.current_user))


@bp.patch("/me")
@login_required
def update_me():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", g.current_user["full_name"])).strip()
    phone = str(data.get("phone", g.current_user["phone"])).strip()
    if len(full_name) < 3:
        return jsonify(error="Please enter the full name."), 400
    db = get_db()
    db.execute("UPDATE users SET full_name=?, phone=? WHERE id=?",
               (full_name, phone, g.current_user["id"]))
    db.commit()
    user = db.execute("SELECT * FROM users WHERE id=?", (g.current_user["id"],)).fetchone()
    return jsonify(message="Account details updated.", user=public_user(user))


@bp.post("/change-password")
@login_required
def change_password():
    data = request.get_json(silent=True) or {}
    current = str(data.get("current_password", ""))
    new = str(data.get("new_password", ""))
    db = get_db()
    user = db.execute("SELECT * FROM users WHERE id=?", (g.current_user["id"],)).fetchone()
    if not check_password_hash(user["password_hash"], current):
        return jsonify(error="The current password is incorrect."), 400
    if len(new) < 6:
        return jsonify(error="The new password must be at least 6 characters."), 400
    db.execute("UPDATE users SET password_hash=? WHERE id=?",
               (generate_password_hash(new), user["id"]))
    db.commit()
    return jsonify(message="Password changed successfully.")
