from flask import Blueprint, g, jsonify, request

from ..database import get_db, row_to_dict
from ..helpers import (
    CAR_COLUMNS,
    CAR_PLACEHOLDERS,
    CAR_UPDATE,
    notify,
    rental_timing,
    validate_car,
)
from ..security import admin_required
from .rentals import (
    RENTAL_SELECT,
    approve_rental as rental_approve,
    reject_rental as rental_reject,
    return_car as rental_return,
    serialize as serialize_rental,
)
from .support import (
    add_message,
    get_ticket,
    list_tickets_for,
    serialize_ticket,
)

bp = Blueprint("admin", __name__, url_prefix="/api/admin")

CAR_SELECT = """
SELECT c.*, u.full_name AS owner_name, u.username AS owner_username
FROM cars c
LEFT JOIN users u ON u.id = c.owner_id
"""

USER_FIELDS = "id, full_name, username, phone, role, is_active, created_at"


@bp.get("/stats")
@admin_required
def stats():
    db = get_db()
    one = lambda sql: db.execute(sql).fetchone()[0]
    rentals_by_status = {
        row["status"]: row["count"]
        for row in db.execute(
            "SELECT status, COUNT(*) AS count FROM rentals GROUP BY status")
    }
    active_rows = db.execute(
        RENTAL_SELECT + " WHERE r.status = 'active'").fetchall()
    late_active = sum(1 for r in active_rows if rental_timing(r)["is_late"])
    return jsonify(stats={
        "cars": one("SELECT COUNT(*) FROM cars"),
        "available_cars": one("SELECT COUNT(*) FROM cars WHERE is_available = 1"),
        "users": one("SELECT COUNT(*) FROM users"),
        "admins": one("SELECT COUNT(*) FROM users WHERE role = 'admin'"),
        "owners": one("SELECT COUNT(*) FROM users WHERE role = 'owner'"),
        "renters": one("SELECT COUNT(*) FROM users WHERE role = 'user'"),
        "inactive_users": one("SELECT COUNT(*) FROM users WHERE is_active = 0"),
        "rentals": one("SELECT COUNT(*) FROM rentals"),
        "rentals_by_status": rentals_by_status,
        "pending_requests": rentals_by_status.get("pending_approval", 0),
        "pending_payments": rentals_by_status.get("pending_payment", 0),
        "active_rentals": rentals_by_status.get("active", 0),
        "late_active_rentals": late_active,
        "completed_rentals": rentals_by_status.get("returned", 0),
        "open_support_tickets": one(
            "SELECT COUNT(*) FROM support_tickets WHERE status = 'open'"),
        "support_tickets": one("SELECT COUNT(*) FROM support_tickets"),
        "total_income": one(
            """SELECT COALESCE(SUM(total_amount + penalty_amount), 0) FROM rentals
               WHERE status IN ('active', 'returned')"""),
        "penalty_income": one(
            """SELECT COALESCE(SUM(penalty_amount), 0) FROM rentals
               WHERE status = 'returned'"""),
    })


# ---------------------------------------------------------------- Users
@bp.get("/users")
@admin_required
def admin_users():
    sql = f"SELECT {USER_FIELDS} FROM users WHERE 1 = 1"
    params = []
    role = request.args.get("role", "").strip()
    if role:
        if role not in ("admin", "owner", "user"):
            return jsonify(error="The role is not valid."), 400
        sql += " AND role = ?"
        params.append(role)
    query = request.args.get("q", "").strip()
    if query:
        sql += " AND (full_name LIKE ? OR username LIKE ? OR phone LIKE ?)"
        params.extend([f"%{query}%"] * 3)
    rows = get_db().execute(sql + " ORDER BY id DESC", params).fetchall()
    return jsonify(users=[row_to_dict(r) for r in rows])


@bp.patch("/users/<int:user_id>")
@admin_required
def update_user(user_id):
    db = get_db()
    user = db.execute(f"SELECT {USER_FIELDS} FROM users WHERE id = ?",
                      (user_id,)).fetchone()
    if user is None:
        return jsonify(error="User not found."), 404

    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", user["full_name"])).strip()
    phone = str(data.get("phone", user["phone"])).strip()
    role = str(data.get("role", user["role"])).strip()
    is_active = user["is_active"]
    if "is_active" in data:
        is_active = 1 if data["is_active"] else 0

    if len(full_name) < 3:
        return jsonify(error="Please enter the full name."), 400
    if role not in ("admin", "owner", "user"):
        return jsonify(error="The role is not valid."), 400
    if user_id == g.current_user["id"] and (role != "admin" or not is_active):
        return jsonify(error="You cannot change the role or active status of your own account."), 400
    if user["role"] == "admin" and (role != "admin" or not is_active):
        active_admins = db.execute(
            "SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_active = 1"
        ).fetchone()[0]
        if active_admins <= 1:
            return jsonify(error="The system must have at least one active admin."), 409

    db.execute(
        "UPDATE users SET full_name = ?, phone = ?, role = ?, is_active = ? WHERE id = ?",
        (full_name, phone, role, is_active, user_id),
    )
    if role != user["role"] or is_active != user["is_active"]:
        notify(
            db, user_id, "Account status changed",
            "Your account role or active status was updated by the system admin.",
            "account",
        )
    db.commit()
    updated = db.execute(f"SELECT {USER_FIELDS} FROM users WHERE id = ?",
                         (user_id,)).fetchone()
    return jsonify(message="User updated.", user=row_to_dict(updated))


@bp.delete("/users/<int:user_id>")
@admin_required
def delete_user(user_id):
    db = get_db()
    user = db.execute(f"SELECT {USER_FIELDS} FROM users WHERE id = ?",
                      (user_id,)).fetchone()
    if user is None:
        return jsonify(error="User not found."), 404
    if user_id == g.current_user["id"]:
        return jsonify(error="You cannot delete your own account."), 400
    if user["role"] == "admin":
        return jsonify(error="An admin account cannot be deleted; change its role first."), 409
    db.execute("DELETE FROM users WHERE id = ?", (user_id,))
    db.commit()
    return jsonify(message="User deleted.")


# ---------------------------------------------------------------- Cars
def _validated_owner_id(db, data):
    raw = data.get("owner_id", g.current_user["id"])
    try:
        owner_id = int(raw)
    except (TypeError, ValueError):
        return None, "The car owner is not valid."
    owner = db.execute(
        "SELECT id, role FROM users WHERE id = ? AND is_active = 1", (owner_id,)
    ).fetchone()
    if owner is None or owner["role"] not in ("owner", "admin"):
        return None, "The car owner must be an active owner or admin."
    return owner_id, None


def _get_car(db, car_id):
    return db.execute(CAR_SELECT + " WHERE c.id = ?", (car_id,)).fetchone()


@bp.get("/cars")
@admin_required
def admin_cars():
    sql = CAR_SELECT + " WHERE 1 = 1"
    params = []
    owner_id = request.args.get("owner_id", "").strip()
    if owner_id:
        try:
            params.append(int(owner_id))
        except ValueError:
            return jsonify(error="The owner ID is not valid."), 400
        sql += " AND c.owner_id = ?"
    rows = get_db().execute(sql + " ORDER BY c.id DESC", params).fetchall()
    return jsonify(cars=[row_to_dict(r) for r in rows])


@bp.post("/cars")
@admin_required
def create_car():
    data = request.get_json(silent=True) or {}
    car, error = validate_car(data)
    if error:
        return jsonify(error=error), 400
    db = get_db()
    owner_id, error = _validated_owner_id(db, data)
    if error:
        return jsonify(error=error), 400
    cursor = db.execute(
        f"INSERT INTO cars(owner_id, {CAR_COLUMNS}) VALUES (:owner_id, {CAR_PLACEHOLDERS})",
        {**car, "owner_id": owner_id},
    )
    if owner_id != g.current_user["id"]:
        notify(db, owner_id, "A new car was registered for you",
               f"The system admin registered the {car['name']} for you.", "car_created")
    db.commit()
    return jsonify(message="Car registered successfully.",
                   car=row_to_dict(_get_car(db, cursor.lastrowid))), 201


@bp.put("/cars/<int:car_id>")
@admin_required
def update_car(car_id):
    db = get_db()
    existing = _get_car(db, car_id)
    if existing is None:
        return jsonify(error="Car not found."), 404
    data = request.get_json(silent=True) or {}
    car, error = validate_car(data)
    if error:
        return jsonify(error=error), 400
    owner_id = existing["owner_id"]
    if "owner_id" in data:
        owner_id, error = _validated_owner_id(db, data)
        if error:
            return jsonify(error=error), 400
    active = db.execute(
        "SELECT id FROM rentals WHERE car_id = ? AND status = 'active'", (car_id,)
    ).fetchone()
    if active and car["is_available"]:
        return jsonify(error="A car with an active rental cannot be made available until it is returned."), 409
    db.execute(
        f"UPDATE cars SET owner_id = :owner_id, {CAR_UPDATE} WHERE id = :id",
        {**car, "id": car_id, "owner_id": owner_id},
    )
    db.commit()
    return jsonify(message="Car updated.", car=row_to_dict(_get_car(db, car_id)))


@bp.patch("/cars/<int:car_id>/availability")
@admin_required
def set_car_availability(car_id):
    db = get_db()
    if _get_car(db, car_id) is None:
        return jsonify(error="Car not found."), 404
    data = request.get_json(silent=True) or {}
    if "is_available" not in data:
        return jsonify(error="Please specify the car availability."), 400
    is_available = 1 if data["is_available"] else 0
    active = db.execute(
        "SELECT id FROM rentals WHERE car_id = ? AND status = 'active'", (car_id,)
    ).fetchone()
    if active and is_available:
        return jsonify(error="A car with an active rental cannot be made available until it is returned."), 409
    db.execute(
        "UPDATE cars SET is_available = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (is_available, car_id),
    )
    db.commit()
    return jsonify(message="Car availability updated.",
                   car=row_to_dict(_get_car(db, car_id)))


@bp.delete("/cars/<int:car_id>")
@admin_required
def delete_car(car_id):
    db = get_db()
    if _get_car(db, car_id) is None:
        return jsonify(error="Car not found."), 404
    used = db.execute(
        "SELECT COUNT(*) FROM rentals WHERE car_id = ?", (car_id,)).fetchone()[0]
    if used:
        return jsonify(
            error="A car with rental history cannot be deleted; deactivate it instead."), 409
    db.execute("DELETE FROM cars WHERE id = ?", (car_id,))
    db.commit()
    return jsonify(message="Car deleted.")


# ---------------------------------------------------------------- Rental requests
@bp.get("/rentals")
@admin_required
def admin_rentals():
    sql = RENTAL_SELECT + " WHERE 1 = 1"
    params = []
    status = request.args.get("status", "").strip()
    if status:
        sql += " AND r.status = ?"
        params.append(status)
    rows = get_db().execute(sql + " ORDER BY r.id DESC", params).fetchall()
    rentals = [serialize_rental(r) for r in rows]
    if request.args.get("late") in ("1", "true"):
        rentals = [r for r in rentals if r["is_late"]]
    return jsonify(rentals=rentals)


@bp.post("/rentals/<int:rental_id>/approve")
@admin_required
def approve_rental(rental_id):
    return rental_approve(rental_id)


@bp.post("/rentals/<int:rental_id>/reject")
@admin_required
def reject_rental(rental_id):
    return rental_reject(rental_id)


@bp.post("/rentals/<int:rental_id>/return")
@admin_required
def return_rental(rental_id):
    return rental_return(rental_id)


# ---------------------------------------------------------------- Support
@bp.get("/support/tickets")
@admin_required
def admin_support_tickets():
    status = request.args.get("status", "").strip()
    if status and status not in ("open", "answered", "closed"):
        return jsonify(error="The ticket status is not valid."), 400
    return jsonify(tickets=list_tickets_for(g.current_user, status))


@bp.get("/support/tickets/<int:ticket_id>")
@admin_required
def admin_support_ticket(ticket_id):
    db = get_db()
    ticket = get_ticket(db, ticket_id)
    if ticket is None:
        return jsonify(error="Ticket not found."), 404
    return jsonify(ticket=serialize_ticket(db, ticket, include_messages=True))


@bp.post("/support/tickets/<int:ticket_id>/messages")
@admin_required
def admin_support_reply(ticket_id):
    db = get_db()
    ticket = get_ticket(db, ticket_id)
    if ticket is None:
        return jsonify(error="Ticket not found."), 404
    data = request.get_json(silent=True) or {}
    body = str(data.get("body") or data.get("message") or "").strip()
    if len(body) < 2:
        return jsonify(error="Please enter a reply."), 400
    message, error = add_message(db, ticket, g.current_user, body)
    if error:
        return jsonify(error=error), 409
    return jsonify(
        message="Support reply saved.",
        support_message=message,
        ticket=serialize_ticket(db, get_ticket(db, ticket_id), include_messages=True),
    ), 201


@bp.patch("/support/tickets/<int:ticket_id>")
@admin_required
def admin_update_support_ticket(ticket_id):
    db = get_db()
    ticket = get_ticket(db, ticket_id)
    if ticket is None:
        return jsonify(error="Ticket not found."), 404
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).strip()
    if status not in ("open", "answered", "closed"):
        return jsonify(error="The ticket status is not valid."), 400
    db.execute(
        "UPDATE support_tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (status, ticket_id),
    )
    db.commit()
    return jsonify(
        message="Ticket status updated.",
        ticket=serialize_ticket(db, get_ticket(db, ticket_id), include_messages=True),
    )


# ---------------------------------------------------------------- Demo payment settings
@bp.get("/payment-settings")
@admin_required
def get_payment_settings():
    row = get_db().execute("SELECT * FROM payment_settings WHERE id = 1").fetchone()
    return jsonify(payment=row_to_dict(row))


@bp.put("/payment-settings")
@admin_required
def update_payment_settings():
    data = request.get_json(silent=True) or {}
    values = {
        "account_name": str(data.get("account_name", "")).strip(),
        "card_number": str(data.get("card_number", "")).strip(),
        "bank_name": str(data.get("bank_name", "")).strip(),
        "note": str(data.get("note", "")).strip(),
    }
    if not all(values.values()):
        return jsonify(error="Please enter all demo payment details."), 400
    db = get_db()
    db.execute(
        """UPDATE payment_settings SET account_name = :account_name,
               card_number = :card_number, bank_name = :bank_name, note = :note
           WHERE id = 1""",
        values,
    )
    db.commit()
    return jsonify(message="Demo payment details updated.", payment=values)
