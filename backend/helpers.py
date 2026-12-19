from datetime import date, datetime, time, timedelta, timezone


def notify(db, user_id, title, body, type_="info", rental_id=None, dedupe_key=None):
    if not user_id:
        return
    db.execute(
        """INSERT OR IGNORE INTO notifications
           (user_id, rental_id, type, title, body, dedupe_key)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (user_id, rental_id, type_, title, body, dedupe_key),
    )


def notify_admins(db, title, body, type_="info", rental_id=None):
    for row in db.execute("SELECT id FROM users WHERE role='admin' AND is_active=1"):
        notify(db, row["id"], title, body, type_, rental_id)


def validate_car(data):
    try:
        car = {
            "name": str(data.get("name", "")).strip(),
            "brand": str(data.get("brand", "")).strip(),
            "category": str(data.get("category", "Sedan")).strip() or "Sedan",
            "model_year": int(data.get("model_year")),
            "daily_price": int(data.get("daily_price")),
            "deposit": int(data.get("deposit") or 0),
            "late_fee_per_day": int(data.get("late_fee_per_day") or 0),
            "seats": int(data.get("seats", 5)),
            "transmission": str(data.get("transmission", "Automatic")).strip(),
            "fuel": str(data.get("fuel", "Petrol")).strip(),
            "location": str(data.get("location", "Tehran")).strip() or "Tehran",
            "rating": float(data.get("rating") or 4.8),
            "features": str(data.get("features", "")).strip(),
            "color": str(data.get("color", "#0ea5a4")).strip(),
            "description": str(data.get("description", "")).strip(),
            "is_available": 1 if data.get("is_available", True) else 0,
        }
    except (TypeError, ValueError):
        return None, "Please enter valid numeric car details."

    if not car["name"] or not car["brand"]:
        return None, "Car name and brand are required."
    if not 1300 <= car["model_year"] <= 2100:
        return None, "The car model year is not valid."
    if car["daily_price"] <= 0 or car["deposit"] < 0 or car["late_fee_per_day"] < 0:
        return None, "The daily price must be positive, and the deposit and late fee must not be negative."
    if not 2 <= car["seats"] <= 12:
        return None, "The number of seats must be between 2 and 12."
    if not 0 <= car["rating"] <= 5:
        return None, "The car rating must be between 0 and 5."
    if car["late_fee_per_day"] == 0:
        car["late_fee_per_day"] = car["daily_price"] // 2
    return car, None


CAR_COLUMNS = (
    "name, brand, category, model_year, daily_price, deposit, late_fee_per_day, seats, "
    "transmission, fuel, location, rating, features, color, description, is_available"
)
CAR_PLACEHOLDERS = (
    ":name, :brand, :category, :model_year, :daily_price, :deposit, :late_fee_per_day, :seats, "
    ":transmission, :fuel, :location, :rating, :features, :color, :description, :is_available"
)
CAR_UPDATE = (
    "name=:name, brand=:brand, category=:category, model_year=:model_year, "
    "daily_price=:daily_price, deposit=:deposit, late_fee_per_day=:late_fee_per_day, "
    "seats=:seats, transmission=:transmission, fuel=:fuel, location=:location, "
    "rating=:rating, features=:features, color=:color, description=:description, "
    "is_available=:is_available, updated_at=CURRENT_TIMESTAMP"
)


def parse_date(value):
    try:
        return date.fromisoformat(str(value))
    except (TypeError, ValueError):
        return None


def rental_timing(rental):
    """Calculate the remaining time and any current late penalty."""
    end_day = parse_date(rental["end_date"])
    if not end_day:
        return {"remaining_seconds": 0, "is_late": False, "current_late_days": 0,
                "current_penalty": 0}
    deadline = datetime.combine(end_day, time(23, 59, 59))
    now = datetime.now()
    remaining = int((deadline - now).total_seconds())
    late_days = 0
    if remaining < 0:
        late_days = ((-remaining - 1) // 86400) + 1
    return {
        "remaining_seconds": remaining,
        "is_late": remaining < 0 and rental["status"] == "active",
        "current_late_days": late_days if rental["status"] == "active" else rental["late_days"],
        "current_penalty": (late_days * rental["late_fee_per_day"]
                            if rental["status"] == "active" else rental["penalty_amount"]),
        "deadline": deadline.isoformat(),
    }
