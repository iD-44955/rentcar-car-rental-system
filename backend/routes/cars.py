from flask import Blueprint, g, jsonify, request

from ..database import get_db, row_to_dict
from ..security import current_user, login_required

bp = Blueprint("cars", __name__, url_prefix="/api/cars")

CAR_SELECT = """
SELECT c.*, u.full_name AS owner_name,
       CASE WHEN f.car_id IS NULL THEN 0 ELSE 1 END AS is_favorite
FROM cars c
LEFT JOIN users u ON u.id = c.owner_id
LEFT JOIN favorites f ON f.car_id = c.id AND f.user_id = ?
"""


def serialize(row):
    return row_to_dict(row)


@bp.get("")
def list_cars():
    user = current_user()
    user_id = user["id"] if user else -1
    sql = CAR_SELECT + " WHERE 1=1"
    params = [user_id]

    if request.args.get("available", "1") != "0":
        sql += " AND c.is_available = 1"
    query = request.args.get("q", "").strip()
    if query:
        sql += " AND (c.name LIKE ? OR c.brand LIKE ? OR c.location LIKE ?)"
        params.extend([f"%{query}%"] * 3)
    for field, column in (("brand", "c.brand"), ("category", "c.category"),
                          ("transmission", "c.transmission"), ("location", "c.location")):
        value = request.args.get(field, "").strip()
        if value:
            sql += f" AND {column} = ?"
            params.append(value)
    for field, operator in (("min_price", ">="), ("max_price", "<="), ("seats", ">=")):
        value = request.args.get(field, "").strip()
        if value:
            try:
                number = int(value)
            except ValueError:
                return jsonify(error="The numeric filter is not valid."), 400
            column = "c.seats" if field == "seats" else "c.daily_price"
            sql += f" AND {column} {operator} ?"
            params.append(number)

    sort = request.args.get("sort", "price_asc")
    order = {
        "price_asc": "c.daily_price ASC",
        "price_desc": "c.daily_price DESC",
        "rating": "c.rating DESC, c.daily_price ASC",
        "newest": "c.id DESC",
    }.get(sort, "c.daily_price ASC")
    sql += f" ORDER BY {order}"
    rows = get_db().execute(sql, params).fetchall()
    return jsonify(cars=[serialize(r) for r in rows])


@bp.get("/filters")
def filters():
    db = get_db()
    result = {}
    for key, column in (("brands", "brand"), ("categories", "category"),
                        ("transmissions", "transmission"), ("locations", "location")):
        result[key] = [r[0] for r in db.execute(
            f"SELECT DISTINCT {column} FROM cars WHERE {column} <> '' ORDER BY {column}")]
    return jsonify(filters=result)


@bp.get("/<int:car_id>")
def car_detail(car_id):
    user = current_user()
    car = get_db().execute(
        CAR_SELECT + " WHERE c.id = ?", (user["id"] if user else -1, car_id)).fetchone()
    if car is None:
        return jsonify(error="The requested car was not found."), 404
    return jsonify(car=serialize(car))


@bp.post("/<int:car_id>/favorite")
@login_required
def toggle_favorite(car_id):
    db = get_db()
    if db.execute("SELECT id FROM cars WHERE id=?", (car_id,)).fetchone() is None:
        return jsonify(error="Car not found."), 404
    existing = db.execute(
        "SELECT 1 FROM favorites WHERE user_id=? AND car_id=?",
        (g.current_user["id"], car_id)).fetchone()
    if existing:
        db.execute("DELETE FROM favorites WHERE user_id=? AND car_id=?",
                   (g.current_user["id"], car_id))
        favorite = False
    else:
        db.execute("INSERT INTO favorites(user_id, car_id) VALUES (?, ?)",
                   (g.current_user["id"], car_id))
        favorite = True
    db.commit()
    return jsonify(message="Favorites updated.", is_favorite=favorite)


@bp.get("/favorites/my")
@login_required
def my_favorites():
    rows = get_db().execute(
        CAR_SELECT + " WHERE f.car_id IS NOT NULL ORDER BY f.created_at DESC",
        (g.current_user["id"],)).fetchall()
    return jsonify(cars=[serialize(r) for r in rows])
