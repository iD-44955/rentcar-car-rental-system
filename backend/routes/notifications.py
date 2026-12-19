from datetime import date, timedelta

from flask import Blueprint, g, jsonify, request

from ..database import get_db, row_to_dict
from ..helpers import notify, parse_date, rental_timing
from ..security import login_required
from .rentals import RENTAL_SELECT

bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")


def _already_notified(db, user_id, rental_id, type_, dedupe_key):
    return db.execute(
        """SELECT id FROM notifications
           WHERE user_id = ? AND rental_id = ? AND type = ?
             AND (dedupe_key = ? OR dedupe_key LIKE ?)""",
        (user_id, rental_id, type_, dedupe_key, f"seed-{type_}-{rental_id}-{user_id}"),
    ).fetchone() is not None


def generate_rental_notifications(db):
    """Create rental-expiry and late-return notifications for the owner and renter.

    This runs when notifications are read. The unique dedupe key and the
    seeded-notification check prevent duplicates on later reads.
    A late notification is created once per day of delay.
    """
    today = date.today()
    rows = db.execute(
        RENTAL_SELECT + " WHERE r.status = 'active' ORDER BY r.id"
    ).fetchall()
    changed = False

    for rental in rows:
        end_day = parse_date(rental["end_date"])
        if end_day is None:
            continue
        timing = rental_timing(rental)
        recipients = {rental["user_id"], rental["owner_id"]} - {None}

        if timing["is_late"]:
            late_days = timing["current_late_days"]
            penalty = timing["current_penalty"]
            for recipient in recipients:
                key = f"late-{rental['id']}-{recipient}-{today.isoformat()}"
                if _already_notified(db, recipient, rental["id"], "late", key):
                    continue
                notify(
                    db, recipient, "Late car return",
                    f"The rental of {rental['car_name']} is {late_days} day(s) late and "
                    f"the current penalty is {penalty:,} Toman.",
                    "late", rental["id"], key,
                )
                changed = True
        elif end_day - today <= timedelta(days=2):
            for recipient in recipients:
                key = f"expiry-{rental['id']}-{recipient}-{rental['end_date']}"
                if _already_notified(db, recipient, rental["id"], "expiry", key):
                    continue
                notify(
                    db, recipient, "Rental ending soon",
                    f"The rental of {rental['car_name']} ends on "
                    f"{rental['end_date']}.",
                    "expiry", rental["id"], key,
                )
                changed = True

    if changed:
        db.commit()


@bp.get("")
@login_required
def list_notifications():
    db = get_db()
    generate_rental_notifications(db)
    sql = "SELECT * FROM notifications WHERE user_id = ?"
    params = [g.current_user["id"]]
    if request.args.get("unread") in ("1", "true"):
        sql += " AND is_read = 0"
    rows = db.execute(sql + " ORDER BY is_read ASC, id DESC", params).fetchall()
    unread_count = db.execute(
        "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0",
        (g.current_user["id"],),
    ).fetchone()[0]
    return jsonify(
        notifications=[row_to_dict(r) for r in rows],
        unread_count=unread_count,
    )


@bp.get("/unread-count")
@login_required
def unread_count():
    db = get_db()
    generate_rental_notifications(db)
    count = db.execute(
        "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0",
        (g.current_user["id"],),
    ).fetchone()[0]
    return jsonify(unread_count=count)


@bp.patch("/<int:notification_id>/read")
@login_required
def mark_read(notification_id):
    db = get_db()
    cursor = db.execute(
        "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
        (notification_id, g.current_user["id"]),
    )
    if cursor.rowcount == 0:
        return jsonify(error="Notification not found."), 404
    db.commit()
    row = db.execute("SELECT * FROM notifications WHERE id = ?",
                     (notification_id,)).fetchone()
    return jsonify(message="Notification marked as read.", notification=row_to_dict(row))


@bp.post("/read-all")
@login_required
def mark_all_read():
    db = get_db()
    generate_rental_notifications(db)
    cursor = db.execute(
        "UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0",
        (g.current_user["id"],),
    )
    db.commit()
    return jsonify(message="All notifications marked as read.", updated=cursor.rowcount,
                   unread_count=0)


@bp.delete("/<int:notification_id>")
@login_required
def delete_notification(notification_id):
    db = get_db()
    cursor = db.execute(
        "DELETE FROM notifications WHERE id = ? AND user_id = ?",
        (notification_id, g.current_user["id"]),
    )
    if cursor.rowcount == 0:
        return jsonify(error="Notification not found."), 404
    db.commit()
    return jsonify(message="Notification deleted.")
