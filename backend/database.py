import sqlite3
from datetime import date, timedelta

from flask import current_app, g
from werkzeug.security import generate_password_hash

SCHEMA = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL CHECK (length(trim(full_name)) >= 3),
    username TEXT NOT NULL UNIQUE CHECK (length(trim(username)) >= 3),
    password_hash TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'owner', 'user')),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cars (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Sedan',
    model_year INTEGER NOT NULL CHECK (model_year BETWEEN 1300 AND 2100),
    daily_price INTEGER NOT NULL CHECK (daily_price > 0),
    deposit INTEGER NOT NULL DEFAULT 0 CHECK (deposit >= 0),
    late_fee_per_day INTEGER NOT NULL DEFAULT 0 CHECK (late_fee_per_day >= 0),
    seats INTEGER NOT NULL DEFAULT 5 CHECK (seats BETWEEN 2 AND 12),
    transmission TEXT NOT NULL DEFAULT 'Automatic',
    fuel TEXT NOT NULL DEFAULT 'Petrol',
    location TEXT NOT NULL DEFAULT 'Tehran',
    rating REAL NOT NULL DEFAULT 4.8 CHECK (rating BETWEEN 0 AND 5),
    features TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#0ea5a4',
    description TEXT NOT NULL DEFAULT '',
    is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rentals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    car_id INTEGER NOT NULL REFERENCES cars(id) ON DELETE RESTRICT,
    days INTEGER NOT NULL CHECK (days BETWEEN 1 AND 365),
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    daily_price INTEGER NOT NULL CHECK (daily_price > 0),
    deposit INTEGER NOT NULL DEFAULT 0,
    late_fee_per_day INTEGER NOT NULL DEFAULT 0,
    total_amount INTEGER NOT NULL CHECK (total_amount > 0),
    late_days INTEGER NOT NULL DEFAULT 0,
    penalty_amount INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending_approval'
        CHECK (status IN ('pending_approval', 'pending_payment', 'active',
                          'returned', 'rejected', 'cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    approved_at TEXT,
    paid_at TEXT,
    returned_at TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rental_id INTEGER REFERENCES rentals(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'info',
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    dedupe_key TEXT UNIQUE,
    is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS support_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'closed')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS support_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id INTEGER NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS favorites (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    car_id INTEGER NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, car_id)
);

CREATE TABLE IF NOT EXISTS payment_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    account_name TEXT NOT NULL,
    card_number TEXT NOT NULL,
    bank_name TEXT NOT NULL,
    note TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cars_available ON cars(is_available);
CREATE INDEX IF NOT EXISTS idx_cars_owner ON cars(owner_id);
CREATE INDEX IF NOT EXISTS idx_rentals_user ON rentals(user_id);
CREATE INDEX IF NOT EXISTS idx_rentals_car ON rentals(car_id);
CREATE INDEX IF NOT EXISTS idx_rentals_status ON rentals(status);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_support_user ON support_tickets(user_id);
"""

# name, brand, category, year, price, deposit, late fee, seats, transmission,
# fuel, location, rating, features, color, description, available, owner username
SEED_CARS = [
    ("Peugeot 207 Automatic", "Peugeot", "Hatchback", 2024, 1_800_000, 20_000_000, 900_000, 5,
     "Automatic", "Petrol", "Tehran", 4.8, "Cruise control, rear camera, display, parking sensors",
     "#0ea5a4", "Ideal for city and intercity trips, with economical fuel use and a smooth drive.", 1, "owner"),
    ("Dena Plus Turbo", "Iran Khodro", "Sedan", 2023, 2_400_000, 30_000_000, 1_200_000, 5,
     "Automatic", "Petrol", "Tehran", 4.7, "Sunroof, power seats, cruise control, rear camera",
     "#2563eb", "A spacious cabin with full comfort features, well suited to families.", 1, "owner"),
    ("Hyundai Tucson", "Hyundai", "SUV", 2018, 5_500_000, 80_000_000, 2_750_000, 5,
     "Automatic", "Petrol", "Karaj", 4.9, "Panoramic roof, heated seats, 360-degree camera, sport mode",
     "#7c3aed", "A comfortable and dependable SUV for long trips and mountain roads.", 1, "owner"),
    ("Shahin G", "Saipa", "Sedan", 2024, 1_500_000, 15_000_000, 750_000, 5,
     "Manual", "Petrol", "Isfahan", 4.5, "Display, rear camera, parking sensors, electric steering",
     "#0891b2", "An economical choice for daily use and short trips.", 1, "owner"),
    ("Tara Automatic", "Iran Khodro", "Sedan", 2023, 2_100_000, 25_000_000, 1_050_000, 5,
     "Automatic", "Petrol", "Mashhad", 4.6, "Cruise control, rear camera, keyless start, display",
     "#db2777", "A comfortable automatic sedan with a quiet cabin for everyday driving.", 1, "admin"),
    ("Volvo EX30", "Volvo", "Electric SUV", 2025, 7_500_000, 110_000_000, 3_750_000, 5,
     "Automatic", "Electric", "Tehran", 4.9, "Panoramic roof, driver assistance, 360-degree camera, fast charging",
     "#059669", "A fully electric compact SUV with quick acceleration and modern safety features.", 1, "admin"),
    ("Toyota Corolla", "Toyota", "Sedan", 2019, 4_600_000, 60_000_000, 2_300_000, 5,
     "Automatic", "Petrol", "Shiraz", 4.9, "Blind-spot monitoring, adaptive cruise control, rear camera",
     "#ea580c", "High build quality, economical fuel use, and a smooth ride.", 1, "admin"),
    ("BMW 320i", "BMW", "Luxury Sedan", 2020, 9_500_000, 150_000_000, 4_750_000, 5,
     "Automatic", "Petrol", "Tehran", 5.0, "Leather seats, ambient lighting, sport plus mode",
     "#334155", "A luxury sport driving experience for special occasions.", 1, "admin"),
]


def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(current_app.config["DATABASE_PATH"])
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


def close_db(_error=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def _ensure_user(db, full_name, username, password, role, phone=""):
    row = db.execute("SELECT id FROM users WHERE username = ?", (username,)).fetchone()
    if row:
        return row["id"]
    cursor = db.execute(
        "INSERT INTO users(full_name, username, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)",
        (full_name, username, generate_password_hash(password), phone, role),
    )
    return cursor.lastrowid


def init_db():
    db = get_db()
    db.executescript(SCHEMA)

    admin_id = _ensure_user(db, "System Admin", "admin", "Admin1234", "admin")
    owner_id = _ensure_user(db, "Demo Owner", "owner", "Owner1234", "owner", "09120000001")
    user_id = _ensure_user(db, "Demo Renter", "user", "User1234", "user", "09120000002")
    owners = {"admin": admin_id, "owner": owner_id}

    if db.execute("SELECT COUNT(*) FROM cars").fetchone()[0] == 0:
        for car in SEED_CARS:
            db.execute(
                """INSERT INTO cars(owner_id, name, brand, category, model_year, daily_price,
                       deposit, late_fee_per_day, seats, transmission, fuel, location, rating,
                       features, color, description, is_available)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (owners[car[-1]], *car[:-1]),
            )

    db.execute(
        """INSERT OR IGNORE INTO payment_settings(id, account_name, card_number, bank_name, note)
           VALUES (1, 'Car Rental Demo Account', '6037-0000-0000-0000', 'Demo Bank',
                   'Demo only: this payment page is for display purposes and no real transaction will be made.')"""
    )

    # Seeded active sample rental for the countdown, expiry notifications, and dashboards
    if db.execute("SELECT COUNT(*) FROM rentals").fetchone()[0] == 0:
        car = db.execute("SELECT * FROM cars WHERE name = 'Hyundai Tucson'").fetchone()
        if car:
            start = date.today() - timedelta(days=1)
            end = date.today() + timedelta(days=2)
            days = (end - start).days
            cursor = db.execute(
                """INSERT INTO rentals(user_id, car_id, days, start_date, end_date, daily_price,
                       deposit, late_fee_per_day, total_amount, status, approved_at, paid_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)""",
                (user_id, car["id"], days, start.isoformat(), end.isoformat(),
                 car["daily_price"], car["deposit"], car["late_fee_per_day"],
                 car["daily_price"] * days),
            )
            db.execute("UPDATE cars SET is_available=0 WHERE id = ?", (car["id"],))
            for recipient in (user_id, car["owner_id"]):
                if recipient:
                    db.execute(
                        """INSERT OR IGNORE INTO notifications
                           (user_id, rental_id, type, title, body, dedupe_key)
                           VALUES (?, ?, 'expiry', 'Rental ending soon', ?, ?)""",
                        (recipient, cursor.lastrowid,
                         f"The rental of {car['name']} ends on {end.isoformat()}.",
                         f"seed-expiry-{cursor.lastrowid}-{recipient}"),
                    )

    if db.execute("SELECT COUNT(*) FROM support_tickets").fetchone()[0] == 0:
        cursor = db.execute(
            "INSERT INTO support_tickets(user_id, subject, status) VALUES (?, ?, 'answered')",
            (user_id, "Question about car return time"),
        )
        db.execute(
            "INSERT INTO support_messages(ticket_id, sender_id, body) VALUES (?, ?, ?)",
            (cursor.lastrowid, user_id, "Hello, by what time should I return the car?"),
        )
        db.execute(
            "INSERT INTO support_messages(ticket_id, sender_id, body) VALUES (?, ?, ?)",
            (cursor.lastrowid, admin_id,
             "Hello, please return the car by the end of the final rental day; a daily late fee will apply if it is returned late."),
        )

    db.commit()


def row_to_dict(row):
    return dict(row) if row is not None else None
