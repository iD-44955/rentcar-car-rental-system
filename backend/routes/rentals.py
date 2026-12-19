from datetime import date, timedelta

from flask import Blueprint, g, jsonify, request

from ..database import get_db, row_to_dict
from ..helpers import notify, notify_admins, parse_date, rental_timing
from ..security import login_required

bp = Blueprint("rentals", __name__, url_prefix="/api/rentals")

RENTAL_SELECT = """
SELECT r.*, c.name AS car_name, c.brand AS car_brand, c.color AS car_color,
       c.category AS car_category, c.location AS car_location, c.owner_id,
       u.full_name AS user_name, u.username AS username, u.phone AS user_phone,
       o.full_name AS owner_name
FROM rentals r
JOIN cars c ON c.id = r.car_id
JOIN users u ON u.id = r.user_id
LEFT JOIN users o ON o.id = c.owner_id
"""


def serialize(row):
    data = row_to_dict(row)
    data.update(rental_timing(row))
    return data


def payment_info(db):
    return row_to_dict(db.execute("SELECT * FROM payment_settings WHERE id = 1").fetchone())


def get_rental(db, rental_id):
    return db.execute(RENTAL_SELECT + " WHERE r.id = ?", (rental_id,)).fetchone()


def can_manage(rental, user):
    return user["role"] == "admin" or rental["owner_id"] == user["id"]


@bp.post("")
@login_required
def create_rental():
    if g.current_user["role"] == "admin":
        return jsonify(error="The system admin cannot create rental requests; please sign in with a renter account."), 403
    data = request.get_json(silent=True) or {}
    try:
        car_id = int(data.get("car_id"))
    except (TypeError, ValueError):
        return jsonify(error="Please select a valid car."), 400

    start = parse_date(data.get("start_date")) or date.today()
    end = parse_date(data.get("end_date"))
    if end:
        days = (end - start).days
    else:
        try:
            days = int(data.get("days"))
        except (TypeError, ValueError):
            return jsonify(error="Please enter the number of days or an end date."), 400
        end = start + timedelta(days=days)

    if start < date.today():
        return jsonify(error="The start date cannot be in the past."), 400
    if not 1 <= days <= 365:
        return jsonify(error="The rental period must be between 1 and 365 days."), 400

    db = get_db()
    car = db.execute("SELECT * FROM cars WHERE id = ?", (car_id,)).fetchone()
    if car is None:
        return jsonify(error="The requested car was not found."), 404
    if not car["is_available"]:
        return jsonify(error="This car is not currently available for rent."), 409
    if car["owner_id"] == g.current_user["id"]:
        return jsonify(error="You cannot rent your own car."), 400

    overlap = db.execute(
        """SELECT id FROM rentals
           WHERE car_id = ? AND status IN ('pending_approval', 'pending_payment', 'active')
             AND start_date < ? AND end_date > ?""",
        (car_id, end.isoformat(), start.isoformat()),
    ).fetchone()
    if overlap:
        return jsonify(error="This car already has a request or active rental for the selected period."), 409

    total = car["daily_price"] * days
    cursor = db.execute(
        """INSERT INTO rentals(user_id, car_id, days, start_date, end_date, daily_price,
               deposit, late_fee_per_day, total_amount)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (g.current_user["id"], car_id, days, start.isoformat(), end.isoformat(),
         car["daily_price"], car["deposit"], car["late_fee_per_day"], total),
    )
    rental_id = cursor.lastrowid
    body = (f"A rental request for {car['name']} for {days} day(s), from {start.isoformat()} "
            f"to {end.isoformat()}, was submitted.")
    notify(db, car["owner_id"], "New rental request", body, "rental_request", rental_id)
    notify_admins(db, "New rental request", body, "rental_request", rental_id)
    db.commit()
    return jsonify(message="Rental request submitted and awaiting owner or admin approval.",
                   rental=serialize(get_rental(db, rental_id)),
                   payment=payment_info(db)), 201


@bp.get("/my")
@login_required
def my_rentals():
    rows = get_db().execute(
        RENTAL_SELECT + " WHERE r.user_id = ? ORDER BY r.id DESC",
        (g.current_user["id"],)).fetchall()
    return jsonify(rentals=[serialize(r) for r in rows])


@bp.get("/<int:rental_id>")
@login_required
def rental_detail(rental_id):
    db = get_db()
    rental = get_rental(db, rental_id)
    if rental is None:
        return jsonify(error="Rental request not found."), 404
    user = g.current_user
    if rental["user_id"] != user["id"] and not can_manage(rental, user):
        return jsonify(error="Access to this request is not allowed."), 403
    return jsonify(rental=serialize(rental), payment=payment_info(db))


@bp.post("/<int:rental_id>/approve")
@login_required
def approve_rental(rental_id):
    db = get_db()
    rental = get_rental(db, rental_id)
    if rental is None:
        return jsonify(error="Rental request not found."), 404
    if not can_manage(rental, g.current_user):
        return jsonify(error="Only the car owner or an admin can approve this request."), 403
    if rental["status"] != "pending_approval":
        return jsonify(error="This request cannot be approved in its current status."), 409
    db.execute(
        "UPDATE rentals SET status='pending_payment', approved_at=CURRENT_TIMESTAMP WHERE id=?",
        (rental_id,))
    notify(db, rental["user_id"], "Rental request approved",
           f"Your rental request for {rental['car_name']} was approved; complete the demo payment to activate the rental.",
           "approved", rental_id)
    db.commit()
    return jsonify(message="Rental request approved.", rental=serialize(get_rental(db, rental_id)))


@bp.post("/<int:rental_id>/reject")
@login_required
def reject_rental(rental_id):
    db = get_db()
    rental = get_rental(db, rental_id)
    if rental is None:
        return jsonify(error="Rental request not found."), 404
    if not can_manage(rental, g.current_user):
        return jsonify(error="Only the car owner or an admin can reject this request."), 403
    if rental["status"] not in ("pending_approval", "pending_payment"):
        return jsonify(error="This request cannot be rejected."), 409
    db.execute("UPDATE rentals SET status='rejected' WHERE id=?", (rental_id,))
    notify(db, rental["user_id"], "Rental request rejected",
           f"Your rental request for {rental['car_name']} was rejected.", "rejected", rental_id)
    db.commit()
    return jsonify(message="Rental request rejected.", rental=serialize(get_rental(db, rental_id)))


@bp.post("/<int:rental_id>/pay-demo")
@login_required
def pay_demo(rental_id):
    db = get_db()
    rental = get_rental(db, rental_id)
    if rental is None or rental["user_id"] != g.current_user["id"]:
        return jsonify(error="Rental request not found."), 404
    if rental["status"] == "pending_approval":
        return jsonify(error="The request has not been approved yet."), 409
    if rental["status"] != "pending_payment":
        return jsonify(error="This rental cannot be paid for in its current status."), 409

    db.execute(
        "UPDATE rentals SET status='active', paid_at=CURRENT_TIMESTAMP WHERE id=?",
        (rental_id,))
    db.execute("UPDATE cars SET is_available=0, updated_at=CURRENT_TIMESTAMP WHERE id=?",
               (rental["car_id"],))
    body = f"The demo payment for {rental['car_name']} was recorded and the rental is now active."
    notify(db, rental["owner_id"], "Rental activated", body, "paid", rental_id)
    notify_admins(db, "Rental activated", body, "paid", rental_id)
    db.commit()
    return jsonify(message="Demo payment recorded and rental activated; no real transaction was made.",
                   rental=serialize(get_rental(db, rental_id)))


@bp.post("/<int:rental_id>/cancel")
@login_required
def cancel_rental(rental_id):
    db = get_db()
    rental = get_rental(db, rental_id)
    if rental is None or rental["user_id"] != g.current_user["id"]:
        return jsonify(error="Rental request not found."), 404
    if rental["status"] not in ("pending_approval", "pending_payment"):
        return jsonify(error="An active or completed rental cannot be cancelled."), 409
    db.execute("UPDATE rentals SET status='cancelled' WHERE id=?", (rental_id,))
    notify(db, rental["owner_id"], "Rental request cancelled",
           f"The rental request for {rental['car_name']} was cancelled by the renter.", "cancelled", rental_id)
    db.commit()
    return jsonify(message="Rental request cancelled.", rental=serialize(get_rental(db, rental_id)))


@bp.post("/<int:rental_id>/return")
@login_required
def return_car(rental_id):
    db = get_db()
    rental = get_rental(db, rental_id)
    if rental is None:
        return jsonify(error="Rental request not found."), 404
    user = g.current_user
    if rental["user_id"] != user["id"] and not can_manage(rental, user):
        return jsonify(error="Access to this rental is not allowed."), 403
    if rental["status"] != "active":
        return jsonify(error="Only an active rental can be returned."), 409

    timing = rental_timing(rental)
    late_days = timing["current_late_days"]
    penalty = timing["current_penalty"]
    db.execute(
        """UPDATE rentals SET status='returned', returned_at=CURRENT_TIMESTAMP,
               late_days=?, penalty_amount=? WHERE id=?""",
        (late_days, penalty, rental_id))
    db.execute("UPDATE cars SET is_available=1, updated_at=CURRENT_TIMESTAMP WHERE id=?",
               (rental["car_id"],))
    body = (f"The {rental['car_name']} was returned."
            + (f" A delay of {late_days} day(s) and a penalty of {penalty:,} Toman were recorded." if late_days else ""))
    notify(db, rental["owner_id"], "Car returned", body, "returned", rental_id)
    notify(db, rental["user_id"], "Car return recorded", body, "returned", rental_id)
    db.commit()
    return jsonify(message="Car return recorded.", rental=serialize(get_rental(db, rental_id)))
