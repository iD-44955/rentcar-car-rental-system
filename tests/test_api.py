import sqlite3
import sys
from datetime import date, timedelta
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.app import create_app


@pytest.fixture()
def app(tmp_path):
    return create_app({
        "TESTING": True,
        "DATABASE_PATH": str(tmp_path / "test.db"),
        "SECRET_KEY": "test-secret-key-with-at-least-32-bytes",
    })


@pytest.fixture()
def client(app):
    return app.test_client()


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def login(client, username, password):
    response = client.post("/api/auth/login", json={
        "username": username,
        "password": password,
    })
    assert response.status_code == 200, response.get_json()
    return response.get_json()["token"]


def admin_token(client):
    return login(client, "admin", "Admin1234")


def owner_token(client):
    return login(client, "owner", "Owner1234")


def user_token(client):
    return login(client, "user", "User1234")


def register(client, username="renter1", role="user"):
    response = client.post("/api/auth/register", json={
        "full_name": "Test User",
        "username": username,
        "phone": "09120000009",
        "password": "123456",
        "role": role,
    })
    assert response.status_code == 201, response.get_json()
    return response.get_json()


def car_payload(**overrides):
    payload = {
        "name": "Owner Test Car",
        "brand": "Test Brand",
        "category": "Sedan",
        "model_year": 2024,
        "daily_price": 1_000_000,
        "deposit": 10_000_000,
        "late_fee_per_day": 400_000,
        "seats": 5,
        "transmission": "Automatic",
        "fuel": "Petrol",
        "location": "Tehran",
        "rating": 4.9,
        "features": "Rear camera, cruise control",
        "color": "#111827",
        "description": "Car created in tests",
        "is_available": True,
    }
    payload.update(overrides)
    return payload


def create_owner_car(client, token=None, **overrides):
    token = token or owner_token(client)
    response = client.post(
        "/api/owner/cars",
        headers=auth_header(token),
        json=car_payload(**overrides),
    )
    assert response.status_code == 201, response.get_json()
    return response.get_json()["car"]


def request_rental(client, token, car_id, start=None, days=3):
    start = start or (date.today() + timedelta(days=1))
    response = client.post(
        "/api/rentals",
        headers=auth_header(token),
        json={
            "car_id": car_id,
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=days)).isoformat(),
        },
    )
    assert response.status_code == 201, response.get_json()
    return response.get_json()


def approve_and_pay(client, owner_tok, renter_tok, rental_id):
    approved = client.post(
        f"/api/rentals/{rental_id}/approve",
        headers=auth_header(owner_tok),
        json={},
    )
    assert approved.status_code == 200, approved.get_json()
    assert approved.get_json()["rental"]["status"] == "pending_payment"

    paid = client.post(
        f"/api/rentals/{rental_id}/pay-demo",
        headers=auth_header(renter_tok),
        json={},
    )
    assert paid.status_code == 200, paid.get_json()
    return paid.get_json()["rental"]


def db_execute(app, sql, params=()):
    with sqlite3.connect(app.config["DATABASE_PATH"]) as db:
        db.execute(sql, params)
        db.commit()


# --------------------------------------------------------------- Basics and roles
def test_health_seeded_roles_and_cars(client):
    health = client.get("/api/health").get_json()
    assert health["status"] == "ok"
    assert health["roles"] == ["admin", "owner", "user"]

    cars = client.get("/api/cars?available=1").get_json()["cars"]
    # 8 seeded cars; the Hyundai Tucson is out on the seeded active rental.
    assert len(cars) == 7
    assert {car["name"] for car in cars} == {
        "Peugeot 207 Automatic", "Dena Plus Turbo", "Shahin G", "Tara Automatic",
        "Volvo EX30", "Toyota Corolla", "BMW 320i",
    }
    assert all(car["is_available"] == 1 for car in cars)
    assert all("owner_name" in car and "late_fee_per_day" in car for car in cars)
    assert all(car["late_fee_per_day"] * 2 == car["daily_price"] for car in cars)

    for token, role, full_name in (
        (admin_token(client), "admin", "System Admin"),
        (owner_token(client), "owner", "Demo Owner"),
        (user_token(client), "user", "Demo Renter"),
    ):
        me = client.get("/api/auth/me", headers=auth_header(token)).get_json()["user"]
        assert me["role"] == role
        assert me["full_name"] == full_name

    renter = auth_header(user_token(client))
    rentals = client.get("/api/rentals/my", headers=renter).get_json()["rentals"]
    assert len(rentals) == 1
    assert rentals[0]["status"] == "active"
    assert rentals[0]["car_name"] == "Hyundai Tucson"
    tickets = client.get("/api/support/tickets", headers=renter).get_json()["tickets"]
    assert len(tickets) == 1
    assert tickets[0]["status"] == "answered"
    assert tickets[0]["subject"] == "Question about car return time"


def test_register_owner_and_renter_but_not_admin(client):
    owner = register(client, "newowner", role="owner")
    assert owner["user"]["role"] == "owner"
    assert client.get(
        "/api/owner/stats", headers=auth_header(owner["token"])).status_code == 200

    renter = register(client, "newrenter", role="user")
    assert renter["user"]["role"] == "user"

    forbidden = client.post("/api/auth/register", json={
        "full_name": "Fake Admin",
        "username": "fakeadmin",
        "password": "123456",
        "role": "admin",
    })
    assert forbidden.status_code == 400

    duplicate = client.post("/api/auth/register", json={
        "full_name": "Test User",
        "username": "newrenter",
        "password": "123456",
        "role": "user",
    })
    assert duplicate.status_code == 409


def test_access_control_for_panels(client):
    renter = auth_header(user_token(client))
    owner = auth_header(owner_token(client))

    assert client.get("/api/admin/stats").status_code == 401
    assert client.get("/api/admin/stats", headers=renter).status_code == 403
    assert client.get("/api/admin/stats", headers=owner).status_code == 403
    assert client.get("/api/owner/stats", headers=renter).status_code == 403
    assert client.get("/api/owner/stats", headers=owner).status_code == 200
    assert client.get(
        "/api/notifications", headers=renter).status_code == 200


# --------------------------------------------------------------- Owner and cars
def test_owner_creates_updates_and_deletes_own_car(client):
    token = owner_token(client)
    car = create_owner_car(client, token)
    assert car["owner_name"] == "Demo Owner"
    assert car["late_fee_per_day"] == 400_000

    updated = client.put(
        f"/api/owner/cars/{car['id']}",
        headers=auth_header(token),
        json=car_payload(daily_price=1_250_000, is_available=False),
    )
    assert updated.status_code == 200
    assert updated.get_json()["car"]["daily_price"] == 1_250_000
    assert updated.get_json()["car"]["is_available"] == 0

    available = client.patch(
        f"/api/owner/cars/{car['id']}/availability",
        headers=auth_header(token),
        json={"is_available": True},
    )
    assert available.get_json()["car"]["is_available"] == 1

    deleted = client.delete(
        f"/api/owner/cars/{car['id']}", headers=auth_header(token))
    assert deleted.status_code == 200


def test_owner_cannot_manage_another_owners_car(client):
    car = create_owner_car(client)
    other_owner = register(client, "otherowner", role="owner")["token"]

    response = client.put(
        f"/api/owner/cars/{car['id']}",
        headers=auth_header(other_owner),
        json=car_payload(name="Unauthorized change"),
    )
    assert response.status_code == 404
    assert client.delete(
        f"/api/owner/cars/{car['id']}",
        headers=auth_header(other_owner),
    ).status_code == 404


def test_car_filters_search_sort_and_favorites(client):
    token = user_token(client)
    create_owner_car(
        client,
        name="Special Filter Car",
        brand="Special Brand",
        category="Luxury",
        daily_price=2_000_000,
        location="Karaj",
        rating=5.0,
    )

    filtered = client.get(
        "/api/cars?available=1&q=Filter&brand=Special%20Brand&category=Luxury"
        "&location=Karaj&min_price=1500000&max_price=2500000&sort=rating"
    ).get_json()["cars"]
    assert len(filtered) == 1
    car_id = filtered[0]["id"]

    filters = client.get("/api/cars/filters").get_json()["filters"]
    assert "Special Brand" in filters["brands"]
    assert "Luxury" in filters["categories"]

    favorite = client.post(
        f"/api/cars/{car_id}/favorite", headers=auth_header(token), json={})
    assert favorite.get_json()["is_favorite"] is True
    favorites = client.get(
        "/api/cars/favorites/my", headers=auth_header(token)).get_json()["cars"]
    assert [car["id"] for car in favorites] == [car_id]
    assert favorites[0]["is_favorite"] == 1

    removed = client.post(
        f"/api/cars/{car_id}/favorite", headers=auth_header(token), json={})
    assert removed.get_json()["is_favorite"] is False


# --------------------------------------------------------------- Rental flow
def test_full_rental_flow_request_approve_pay_countdown_return(client):
    owner_tok = owner_token(client)
    renter_tok = register(client, "flowrenter")["token"]
    car = create_owner_car(client, owner_tok)

    created = request_rental(client, renter_tok, car["id"], days=3)
    rental = created["rental"]
    assert rental["status"] == "pending_approval"
    assert rental["days"] == 3
    assert rental["total_amount"] == 3_000_000
    assert created["payment"]["card_number"]
    assert created["payment"]["note"].startswith("Demo only")
    assert "no real transaction" in created["payment"]["note"]

    # Payment before approval and approval by the renter are not allowed.
    assert client.post(
        f"/api/rentals/{rental['id']}/pay-demo",
        headers=auth_header(renter_tok), json={},
    ).status_code == 409
    assert client.post(
        f"/api/rentals/{rental['id']}/approve",
        headers=auth_header(renter_tok), json={},
    ).status_code == 403

    active = approve_and_pay(client, owner_tok, renter_tok, rental["id"])
    assert active["status"] == "active"
    assert active["remaining_seconds"] > 0
    assert active["is_late"] is False

    available_ids = [
        item["id"] for item in client.get("/api/cars?available=1").get_json()["cars"]]
    assert car["id"] not in available_ids

    owner_requests = client.get(
        "/api/owner/rentals?status=active",
        headers=auth_header(owner_tok),
    ).get_json()["rentals"]
    assert any(item["id"] == rental["id"] for item in owner_requests)

    returned = client.post(
        f"/api/rentals/{rental['id']}/return",
        headers=auth_header(renter_tok),
        json={},
    )
    assert returned.status_code == 200
    assert returned.get_json()["rental"]["status"] == "returned"
    assert returned.get_json()["rental"]["penalty_amount"] == 0

    available_ids = [
        item["id"] for item in client.get("/api/cars?available=1").get_json()["cars"]]
    assert car["id"] in available_ids


def test_rental_reject_cancel_overlap_and_invalid_dates(client):
    owner_tok = owner_token(client)
    renter_tok = register(client, "rejectrenter")["token"]
    car = create_owner_car(client, owner_tok)
    start = date.today() + timedelta(days=5)

    first = request_rental(client, renter_tok, car["id"], start=start, days=2)["rental"]
    overlap = client.post(
        "/api/rentals",
        headers=auth_header(register(client, "overlaprenter")["token"]),
        json={
            "car_id": car["id"],
            "start_date": (start + timedelta(days=1)).isoformat(),
            "end_date": (start + timedelta(days=3)).isoformat(),
        },
    )
    assert overlap.status_code == 409

    rejected = client.post(
        f"/api/rentals/{first['id']}/reject",
        headers=auth_header(owner_tok),
        json={},
    )
    assert rejected.get_json()["rental"]["status"] == "rejected"

    second = request_rental(client, renter_tok, car["id"], start=start, days=2)["rental"]
    cancelled = client.post(
        f"/api/rentals/{second['id']}/cancel",
        headers=auth_header(renter_tok),
        json={},
    )
    assert cancelled.get_json()["rental"]["status"] == "cancelled"

    past = client.post(
        "/api/rentals",
        headers=auth_header(renter_tok),
        json={
            "car_id": car["id"],
            "start_date": (date.today() - timedelta(days=1)).isoformat(),
            "days": 2,
        },
    )
    assert past.status_code == 400

    zero_days = client.post(
        "/api/rentals",
        headers=auth_header(renter_tok),
        json={"car_id": car["id"], "days": 0},
    )
    assert zero_days.status_code == 400


def test_late_return_penalty(client, app):
    owner_tok = owner_token(client)
    renter_tok = register(client, "laterenter")["token"]
    car = create_owner_car(client, owner_tok, late_fee_per_day=400_000)
    rental = request_rental(client, renter_tok, car["id"], days=2)["rental"]
    approve_and_pay(client, owner_tok, renter_tok, rental["id"])

    yesterday = date.today() - timedelta(days=1)
    db_execute(
        app,
        "UPDATE rentals SET start_date = ?, end_date = ? WHERE id = ?",
        ((yesterday - timedelta(days=2)).isoformat(), yesterday.isoformat(), rental["id"]),
    )

    detail = client.get(
        f"/api/rentals/{rental['id']}", headers=auth_header(renter_tok)
    ).get_json()["rental"]
    assert detail["is_late"] is True
    assert detail["current_late_days"] == 1
    assert detail["current_penalty"] == 400_000

    returned = client.post(
        f"/api/rentals/{rental['id']}/return",
        headers=auth_header(owner_tok),
        json={},
    ).get_json()["rental"]
    assert returned["late_days"] == 1
    assert returned["penalty_amount"] == 400_000


# --------------------------------------------------------------- Notifications
def _notifications(client, token):
    response = client.get("/api/notifications", headers=auth_header(token))
    assert response.status_code == 200
    return response.get_json()


def test_expiry_notifications_for_owner_and_renter_are_deduplicated(client):
    owner_tok = owner_token(client)
    renter_tok = register(client, "expiryrenter")["token"]
    car = create_owner_car(client, owner_tok)
    rental = request_rental(
        client, renter_tok, car["id"], start=date.today(), days=1)["rental"]
    approve_and_pay(client, owner_tok, renter_tok, rental["id"])

    for token in (renter_tok, owner_tok):
        first = _notifications(client, token)["notifications"]
        second = _notifications(client, token)["notifications"]
        first_expiry = [
            n for n in first
            if n["type"] == "expiry" and n["rental_id"] == rental["id"]]
        second_expiry = [
            n for n in second
            if n["type"] == "expiry" and n["rental_id"] == rental["id"]]
        assert len(first_expiry) == 1
        assert len(second_expiry) == 1

    unread = client.get(
        "/api/notifications/unread-count", headers=auth_header(renter_tok)
    ).get_json()["unread_count"]
    assert unread >= 1
    read_all = client.post(
        "/api/notifications/read-all", headers=auth_header(renter_tok), json={})
    assert read_all.get_json()["unread_count"] == 0


def test_late_notifications_for_owner_and_renter_are_deduplicated(client, app):
    owner_tok = owner_token(client)
    renter_tok = register(client, "latenotifyrenter")["token"]
    car = create_owner_car(client, owner_tok)
    rental = request_rental(client, renter_tok, car["id"], days=1)["rental"]
    approve_and_pay(client, owner_tok, renter_tok, rental["id"])

    yesterday = date.today() - timedelta(days=1)
    db_execute(
        app,
        "UPDATE rentals SET start_date = ?, end_date = ? WHERE id = ?",
        ((yesterday - timedelta(days=1)).isoformat(), yesterday.isoformat(), rental["id"]),
    )

    # Reading notifications as one party generates them for both parties.
    _notifications(client, owner_tok)
    for token in (renter_tok, owner_tok):
        first = _notifications(client, token)["notifications"]
        second = _notifications(client, token)["notifications"]
        for notifications in (first, second):
            late = [
                n for n in notifications
                if n["type"] == "late" and n["rental_id"] == rental["id"]]
            assert len(late) == 1


# --------------------------------------------------------------- Support
def test_support_ticket_and_admin_reply(client):
    renter_tok = register(client, "supportrenter")["token"]
    admin_tok = admin_token(client)

    created = client.post(
        "/api/support/tickets",
        headers=auth_header(renter_tok),
        json={"subject": "Problem with demo payment", "body": "The payment is not being recorded."},
    )
    assert created.status_code == 201
    ticket = created.get_json()["ticket"]
    assert ticket["status"] == "open"
    assert len(ticket["messages"]) == 1

    admin_list = client.get(
        "/api/admin/support/tickets?status=open",
        headers=auth_header(admin_tok),
    ).get_json()["tickets"]
    assert any(item["id"] == ticket["id"] for item in admin_list)

    reply = client.post(
        f"/api/admin/support/tickets/{ticket['id']}/messages",
        headers=auth_header(admin_tok),
        json={"body": "The request must first be approved by the owner."},
    )
    assert reply.status_code == 201
    assert reply.get_json()["ticket"]["status"] == "answered"
    assert len(reply.get_json()["ticket"]["messages"]) == 2

    detail = client.get(
        f"/api/support/tickets/{ticket['id']}",
        headers=auth_header(renter_tok),
    ).get_json()["ticket"]
    assert detail["messages"][-1]["sender_role"] == "admin"

    other = register(client, "othersupport")["token"]
    assert client.get(
        f"/api/support/tickets/{ticket['id']}",
        headers=auth_header(other),
    ).status_code == 403

    closed = client.patch(
        f"/api/admin/support/tickets/{ticket['id']}",
        headers=auth_header(admin_tok),
        json={"status": "closed"},
    )
    assert closed.get_json()["ticket"]["status"] == "closed"
    assert client.post(
        f"/api/support/tickets/{ticket['id']}/messages",
        headers=auth_header(renter_tok),
        json={"body": "Message after closing"},
    ).status_code == 409


# --------------------------------------------------------------- Admin
def test_admin_manages_users_roles_activation_and_payment(client):
    admin_tok = admin_token(client)
    created = register(client, "manageduser")
    user_id = created["user"]["id"]

    users = client.get(
        "/api/admin/users?role=user&q=manageduser",
        headers=auth_header(admin_tok),
    ).get_json()["users"]
    assert [user["id"] for user in users] == [user_id]

    promoted = client.patch(
        f"/api/admin/users/{user_id}",
        headers=auth_header(admin_tok),
        json={"role": "owner"},
    )
    assert promoted.get_json()["user"]["role"] == "owner"
    assert client.get(
        "/api/owner/stats", headers=auth_header(created["token"])).status_code == 200

    deactivated = client.patch(
        f"/api/admin/users/{user_id}",
        headers=auth_header(admin_tok),
        json={"is_active": False},
    )
    assert deactivated.get_json()["user"]["is_active"] == 0
    assert client.get(
        "/api/auth/me", headers=auth_header(created["token"])).status_code == 401
    assert client.post("/api/auth/login", json={
        "username": "manageduser", "password": "123456",
    }).status_code == 403

    payment = client.put(
        "/api/admin/payment-settings",
        headers=auth_header(admin_tok),
        json={
            "account_name": "New Demo Account",
            "card_number": "6037-1111-2222-3333",
            "bank_name": "Test Bank",
            "note": "Demo only",
        },
    )
    assert payment.status_code == 200
    assert payment.get_json()["payment"]["bank_name"] == "Test Bank"


def test_admin_car_rental_stats_and_alias_actions(client):
    admin_tok = admin_token(client)
    owner_id = client.get(
        "/api/auth/me", headers=auth_header(owner_token(client))
    ).get_json()["user"]["id"]

    created = client.post(
        "/api/admin/cars",
        headers=auth_header(admin_tok),
        json=car_payload(name="Admin Car", owner_id=owner_id),
    )
    assert created.status_code == 201
    car = created.get_json()["car"]
    assert car["owner_id"] == owner_id

    renter_tok = register(client, "adminflowrenter")["token"]
    rental = request_rental(client, renter_tok, car["id"], days=2)["rental"]

    approved = client.post(
        f"/api/admin/rentals/{rental['id']}/approve",
        headers=auth_header(admin_tok),
        json={},
    )
    assert approved.get_json()["rental"]["status"] == "pending_payment"

    paid = client.post(
        f"/api/rentals/{rental['id']}/pay-demo",
        headers=auth_header(renter_tok),
        json={},
    )
    assert paid.get_json()["rental"]["status"] == "active"

    stats = client.get(
        "/api/admin/stats", headers=auth_header(admin_tok)).get_json()["stats"]
    assert stats["owners"] >= 1
    assert stats["renters"] >= 1
    assert stats["active_rentals"] >= 1
    assert stats["total_income"] >= rental["total_amount"]

    returned = client.post(
        f"/api/admin/rentals/{rental['id']}/return",
        headers=auth_header(admin_tok),
        json={},
    )
    assert returned.get_json()["rental"]["status"] == "returned"
