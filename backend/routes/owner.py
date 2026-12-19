from flask import Blueprint, g, jsonify, request

from ..database import get_db, row_to_dict
from ..helpers import CAR_COLUMNS, CAR_PLACEHOLDERS, CAR_UPDATE, notify_admins, validate_car
from ..security import owner_required
from .rentals import RENTAL_SELECT, serialize as serialize_rental

bp = Blueprint("owner", __name__, url_prefix="/api/owner")

CAR_SELECT = """
SELECT c.*, u.full_name AS owner_name
FROM cars c
LEFT JOIN users u ON u.id = c.owner_id
"""


def _own_car(db, car_id):
    return db.execute(
        CAR_SELECT + " WHERE c.id = ? AND c.owner_id = ?",
        (car_id, g.current_user["id"]),
    ).fetchone()


@bp.get("/stats")
@owner_required
def stats():
    db = get_db()
    owner_id = g.current_user["id"]
    one = lambda sql, params=(owner_id,): db.execute(sql, params).fetchone()[0]
    return jsonify(stats={
        "cars": one("SELECT COUNT(*) FROM cars WHERE owner_id = ?"),
        "available_cars": one(
            "SELECT COUNT(*) FROM cars WHERE owner_id = ? AND is_available = 1"),
        "pending_requests": one(
            """SELECT COUNT(*) FROM rentals r JOIN cars c ON c.id = r.car_id
               WHERE c.owner_id = ? AND r.status = 'pending_approval'"""),
        "active_rentals": one(
            """SELECT COUNT(*) FROM rentals r JOIN cars c ON c.id = r.car_id
               WHERE c.owner_id = ? AND r.status = 'active'"""),
        "completed_rentals": one(
            """SELECT COUNT(*) FROM rentals r JOIN cars c ON c.id = r.car_id
               WHERE c.owner_id = ? AND r.status = 'returned'"""),
        "total_income": one(
            """SELECT COALESCE(SUM(r.total_amount + r.penalty_amount), 0)
               FROM rentals r JOIN cars c ON c.id = r.car_id
               WHERE c.owner_id = ? AND r.status IN ('active', 'returned')"""),
        "penalty_income": one(
            """SELECT COALESCE(SUM(r.penalty_amount), 0)
               FROM rentals r JOIN cars c ON c.id = r.car_id
               WHERE c.owner_id = ? AND r.status = 'returned'"""),
    })


@bp.get("/cars")
@owner_required
def owner_cars():
    rows = get_db().execute(
        CAR_SELECT + " WHERE c.owner_id = ? ORDER BY c.id DESC",
        (g.current_user["id"],),
    ).fetchall()
    return jsonify(cars=[row_to_dict(r) for r in rows])


@bp.post("/cars")
@owner_required
def create_car():
    car, error = validate_car(request.get_json(silent=True) or {})
    if error:
        return jsonify(error=error), 400
    db = get_db()
    cursor = db.execute(
        f"INSERT INTO cars(owner_id, {CAR_COLUMNS}) VALUES (:owner_id, {CAR_PLACEHOLDERS})",
        {**car, "owner_id": g.current_user["id"]},
    )
    if g.current_user["role"] == "owner":
        notify_admins(
            db, "New owner car",
            f"{g.current_user['full_name']} registered the {car['name']}.",
            "car_created",
        )
    db.commit()
    created = _own_car(db, cursor.lastrowid)
    return jsonify(message="Car registered successfully.", car=row_to_dict(created)), 201


@bp.put("/cars/<int:car_id>")
@owner_required
def update_car(car_id):
    db = get_db()
    existing = _own_car(db, car_id)
    if existing is None:
        return jsonify(error="Car not found or it does not belong to you."), 404
    car, error = validate_car(request.get_json(silent=True) or {})
    if error:
        return jsonify(error=error), 400
    active = db.execute(
        "SELECT id FROM rentals WHERE car_id = ? AND status = 'active'", (car_id,)
    ).fetchone()
    if active and car["is_available"]:
        return jsonify(error="A car with an active rental cannot be made available until it is returned."), 409
    db.execute(f"UPDATE cars SET {CAR_UPDATE} WHERE id = :id AND owner_id = :owner_id",
               {**car, "id": car_id, "owner_id": g.current_user["id"]})
    db.commit()
    return jsonify(message="Car updated.", car=row_to_dict(_own_car(db, car_id)))


@bp.patch("/cars/<int:car_id>/availability")
@owner_required
def set_availability(car_id):
    db = get_db()
    if _own_car(db, car_id) is None:
        return jsonify(error="Car not found or it does not belong to you."), 404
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
                   car=row_to_dict(_own_car(db, car_id)))


@bp.delete("/cars/<int:car_id>")
@owner_required
def delete_car(car_id):
    db = get_db()
    if _own_car(db, car_id) is None:
        return jsonify(error="Car not found or it does not belong to you."), 404
    used = db.execute(
        "SELECT COUNT(*) FROM rentals WHERE car_id = ?", (car_id,)).fetchone()[0]
    if used:
        return jsonify(
            error="A car with rental history cannot be deleted; deactivate it instead."), 409
    db.execute("DELETE FROM cars WHERE id = ? AND owner_id = ?",
               (car_id, g.current_user["id"]))
    db.commit()
    return jsonify(message="Car deleted.")


@bp.get("/rentals")
@owner_required
def owner_rentals():
    sql = RENTAL_SELECT + " WHERE c.owner_id = ?"
    params = [g.current_user["id"]]
    status = request.args.get("status", "").strip()
    if status:
        sql += " AND r.status = ?"
        params.append(status)
    rows = get_db().execute(sql + " ORDER BY r.id DESC", params).fetchall()
    return jsonify(rentals=[serialize_rental(r) for r in rows])
