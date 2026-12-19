# RentCar — Car Rental System

A complete car rental web application by **PAR3A**, with three roles
(**admin**, **owner**, **renter**), a Python REST API backend, JWT
authentication, a SQLite database, and a modern glass-design bilingual
frontend built with React and Glisse.

**Live demo:** https://id-44955.github.io/rentcar-car-rental-system/

The live demo is a static build with a seeded in-browser mock API, so it
works fully without a backend: browse the fleet, use the filters, open a
car, and sign in with the demo accounts below to see the renter, owner and
admin dashboards with sample data.

The interface is **bilingual**: English is the default, and the
**EN | فارسی** switcher in the top bar switches the whole UI to Persian
(full RTL layout, Vazirmatn font bundled locally, Persian digits, Toman
formatting and Jalali dates). The choice is remembered in the browser.

> Payment is **display-only**: the payment page shows demo account details
> and records a demo payment. No real transaction ever takes place.

![Home](docs/screenshots/01-home.png)

![Fleet](docs/screenshots/02-fleet.png)

---

## Features

### Renter
- Register and sign in (JWT), edit profile, change password
- Browse the fleet with live search and filters: brand, category, gearbox,
  city, maximum daily price, availability; sort by price, rating or newest
- Car detail page with daily price, refundable deposit, late fee, features
  and rating
- Save cars to favorites
- Send a date-based rental request (pick-up date + number of days, or an
  explicit return date); the total is calculated automatically as
  `daily price × days`, and overlapping bookings for the same car are rejected
- After approval, complete the display-only demo payment to activate the rental
- "My rentals" dashboard with a live remaining-time countdown, status
  timeline, cancel / pay / return actions, and the current late penalty
  if overdue
- Notifications (request, approval, rejection, payment, expiry and late
  warnings) with an unread counter
- Support tickets with a message thread and admin replies

### Owner
- Register as an owner and manage only their own cars (create, edit, delete,
  toggle availability), setting the daily price, deposit and late fee
- Dashboard with fleet statistics and rental income
- See incoming rental requests for their cars and approve, reject or mark
  them returned
- Expiry and late notifications for their rentals

### Admin
- Full statistics dashboard (users, cars, rentals, revenue, open tickets)
- Manage users: change role, activate/deactivate, delete
- Manage all cars, including assigning them to owners
- Oversee all rental requests (approve / reject / return)
- Answer and close support tickets
- Edit the display-only payment settings (account name, card number, bank)

### System rules
- Rental lifecycle: `pending_approval → pending_payment → active → returned`,
  plus `rejected` and `cancelled`
- Late returns are charged per late day at the car's late-fee rate; the
  penalty is calculated automatically on return
- Expiry and late notifications are generated for both the renter and the
  owner, deduplicated so each warning is sent only once
- Passwords are hashed; every protected endpoint checks the JWT and the
  caller's role

---

## Demo accounts

The database is created and seeded automatically on first run with three
demo accounts and a ready-made fleet of 8 cars (4 Iranian + 4 foreign).
The same accounts work on the live demo.

| Role   | Username | Password    |
|--------|----------|-------------|
| Admin  | `admin`  | `Admin1234` |
| Owner  | `owner`  | `Owner1234` |
| Renter | `user`   | `User1234`  |

---

## Tech stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19 + Vite, Glisse glass design components, responsive (desktop + mobile), bilingual EN/FA with RTL |
| Backend  | Python 3 + Flask, REST API (JSON), one blueprint per module |
| Auth     | JWT (HS256, PyJWT) with role claims; hashed passwords (Werkzeug) |
| Database | SQLite with foreign keys, CHECK constraints and indexes |
| Serving  | Flask serves the prebuilt frontend and the API on one port; the live demo is a static build with a mock API layer |

---

## Run it locally

The frontend is prebuilt into `frontend/`, so the whole system runs with
Python only — no Node.js is needed to use it.

```bash
pip install -r requirements.txt
python run.py
```

On Windows you can also double-click `run.bat`; on Linux/macOS `./run.sh`
does the same. Then open:

```text
http://127.0.0.1:5000
```

On first run, `rental.db` (SQLite) is created next to `run.py` and seeded
with the demo accounts and fleet. Delete `rental.db` at any time to reset
the system to its initial state.

Optional environment variables: `PORT` (default `5000`), `SECRET_KEY`
(change it for any real deployment), `DATABASE_PATH`, `JWT_EXPIRES_HOURS`
(default `12`).

### Rebuilding the frontend (optional, needs Node.js)

The React source lives in `frontend-src/`:

```bash
cd frontend-src
npm install
npm run build   # writes the production build into ../frontend
npm run dev     # dev server on port 5173, proxies /api to port 5000
```

### Running the tests

```bash
pip install pytest
pytest -q
```

The API tests cover the three roles, access control, owner car management,
search/filters/favorites, the full request → approve → demo-pay →
countdown → return flow, overlap rejection, late penalties, deduplicated
expiry/late notifications, support, and admin management.

---

## Screenshots

| Car detail | Checkout |
|------------|----------|

| My rentals | Owner dashboard |
|------------|-----------------|

| Admin dashboard | Mobile |
|-----------------|--------|

Persian (RTL) interface:

| خانه | ناوگان |
|------|--------|
| ![Persian home](docs/screenshots/fa-01-home.png) | ![Persian fleet](docs/screenshots/fa-02-fleet.png) |

More screenshots are in [`docs/screenshots/`](docs/screenshots/).

---

## Project structure

```text
backend/        Flask app: app factory, config, database + seed, security (JWT)
backend/routes/ REST blueprints: auth, cars, rentals, owner, admin,
                notifications, support
frontend/       Prebuilt React app served by Flask (no Node needed to run)
frontend-src/   React + Vite source (Glisse glass UI, EN/FA i18n)
docs-demo/      Static live-demo build with a seeded mock API (GitHub Pages)
docs/           Screenshots
tests/          API tests (pytest)
run.py          Entry point (run.bat / run.sh wrappers included)
```

---

## درباره پروژه

رنت‌کار یک سامانه کامل اجاره خودرو است با سه نقش مدیر، مالک و اجاره‌کننده.
رابط کاربری دوزبانه است؛ با دکمه EN | فارسی کل سایت فارسی و راست‌چین می‌شود،
با فونت وزیرمتن، اعداد فارسی، قالب تومان و تاریخ جلالی.

- جستجو و فیلتر ناوگان بر اساس برند، دسته، گیربکس، شهر و قیمت روزانه
- درخواست اجاره بر اساس تاریخ، با محاسبه خودکار مبلغ و جلوگیری از تداخل رزرو
- چرخه کامل اجاره: در انتظار تأیید، در انتظار پرداخت، فعال، برگشت‌خورده
- محاسبه خودکار جریمه دیرکرد، اعلان انقضا و دیرکرد، تیکت پشتیبانی
- پنل مالک برای مدیریت خودروها و درآمد، پنل مدیر برای آمار و مدیریت کامل
- پرداخت نمایشی است و هیچ تراکنش واقعی انجام نمی‌شود

دموی زنده: https://id-44955.github.io/rentcar-car-rental-system/

حساب‌های دمو: مدیر `admin` / `Admin1234`، مالک `owner` / `Owner1234`،
اجاره‌کننده `user` / `User1234`.

برای اجرا کافی است `pip install -r requirements.txt` و بعد `python run.py`
را اجرا کنید و `http://127.0.0.1:5000` را باز کنید؛ دیتابیس و داده‌های
نمونه در اولین اجرا به‌صورت خودکار ساخته می‌شوند.

---

Built by **PAR3A** — Python & Telegram Bot Developer · WordPress,
Automation & Mini Apps.
