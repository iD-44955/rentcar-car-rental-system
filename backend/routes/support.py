from flask import Blueprint, g, jsonify, request

from ..database import get_db, row_to_dict
from ..helpers import notify, notify_admins
from ..security import login_required

bp = Blueprint("support", __name__, url_prefix="/api/support")

TICKET_SELECT = """
SELECT t.*, u.full_name AS user_name, u.username AS username, u.role AS user_role,
       (SELECT COUNT(*) FROM support_messages m WHERE m.ticket_id = t.id) AS message_count,
       (SELECT body FROM support_messages m WHERE m.ticket_id = t.id
        ORDER BY m.id DESC LIMIT 1) AS last_message
FROM support_tickets t
JOIN users u ON u.id = t.user_id
"""


def get_ticket(db, ticket_id):
    return db.execute(TICKET_SELECT + " WHERE t.id = ?", (ticket_id,)).fetchone()


def can_access(ticket, user):
    return user["role"] == "admin" or ticket["user_id"] == user["id"]


def serialize_ticket(db, ticket, include_messages=False):
    data = row_to_dict(ticket)
    if include_messages:
        rows = db.execute(
            """SELECT m.*, u.full_name AS sender_name, u.role AS sender_role
               FROM support_messages m
               JOIN users u ON u.id = m.sender_id
               WHERE m.ticket_id = ? ORDER BY m.id ASC""",
            (ticket["id"],),
        ).fetchall()
        data["messages"] = [row_to_dict(r) for r in rows]
    return data


def list_tickets_for(user, status=""):
    db = get_db()
    sql = TICKET_SELECT + " WHERE 1 = 1"
    params = []
    if user["role"] != "admin":
        sql += " AND t.user_id = ?"
        params.append(user["id"])
    if status:
        sql += " AND t.status = ?"
        params.append(status)
    rows = db.execute(sql + " ORDER BY t.updated_at DESC, t.id DESC", params).fetchall()
    return [serialize_ticket(db, r) for r in rows]


def add_message(db, ticket, sender, body):
    """Save a support message and update the ticket status and notifications."""
    if ticket["status"] == "closed":
        return None, "This ticket is closed; please create a new ticket to continue."
    cursor = db.execute(
        "INSERT INTO support_messages(ticket_id, sender_id, body) VALUES (?, ?, ?)",
        (ticket["id"], sender["id"], body),
    )
    new_status = "answered" if sender["role"] == "admin" else "open"
    db.execute(
        "UPDATE support_tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (new_status, ticket["id"]),
    )
    if sender["role"] == "admin":
        notify(db, ticket["user_id"], "Support reply",
               f"A new reply was added to ticket '{ticket['subject']}'.", "support")
    else:
        notify_admins(db, "New support message",
                      f"A new message was added to ticket '{ticket['subject']}'.", "support")
    db.commit()
    message = db.execute(
        """SELECT m.*, u.full_name AS sender_name, u.role AS sender_role
           FROM support_messages m JOIN users u ON u.id = m.sender_id
           WHERE m.id = ?""",
        (cursor.lastrowid,),
    ).fetchone()
    return row_to_dict(message), None


@bp.post("/tickets")
@login_required
def create_ticket():
    data = request.get_json(silent=True) or {}
    subject = str(data.get("subject", "")).strip()
    body = str(data.get("body") or data.get("message") or "").strip()
    if len(subject) < 3:
        return jsonify(error="Please enter a complete ticket subject."), 400
    if len(body) < 3:
        return jsonify(error="Please enter a support message."), 400

    db = get_db()
    cursor = db.execute(
        "INSERT INTO support_tickets(user_id, subject) VALUES (?, ?)",
        (g.current_user["id"], subject),
    )
    ticket_id = cursor.lastrowid
    db.execute(
        "INSERT INTO support_messages(ticket_id, sender_id, body) VALUES (?, ?, ?)",
        (ticket_id, g.current_user["id"], body),
    )
    if g.current_user["role"] != "admin":
        notify_admins(db, "New support ticket",
                      f"{g.current_user['full_name']} created ticket '{subject}'.",
                      "support")
    db.commit()
    return jsonify(
        message="Support ticket created.",
        ticket=serialize_ticket(db, get_ticket(db, ticket_id), include_messages=True),
    ), 201


@bp.get("/tickets")
@login_required
def list_tickets():
    status = request.args.get("status", "").strip()
    if status and status not in ("open", "answered", "closed"):
        return jsonify(error="The ticket status is not valid."), 400
    return jsonify(tickets=list_tickets_for(g.current_user, status))


@bp.get("/tickets/<int:ticket_id>")
@login_required
def ticket_detail(ticket_id):
    db = get_db()
    ticket = get_ticket(db, ticket_id)
    if ticket is None:
        return jsonify(error="Ticket not found."), 404
    if not can_access(ticket, g.current_user):
        return jsonify(error="Access to this ticket is not allowed."), 403
    return jsonify(ticket=serialize_ticket(db, ticket, include_messages=True))


@bp.post("/tickets/<int:ticket_id>/messages")
@login_required
def reply_ticket(ticket_id):
    db = get_db()
    ticket = get_ticket(db, ticket_id)
    if ticket is None:
        return jsonify(error="Ticket not found."), 404
    if not can_access(ticket, g.current_user):
        return jsonify(error="Access to this ticket is not allowed."), 403
    data = request.get_json(silent=True) or {}
    body = str(data.get("body") or data.get("message") or "").strip()
    if len(body) < 2:
        return jsonify(error="Please enter a reply."), 400
    message, error = add_message(db, ticket, g.current_user, body)
    if error:
        return jsonify(error=error), 409
    return jsonify(
        message="Reply saved.",
        support_message=message,
        ticket=serialize_ticket(db, get_ticket(db, ticket_id), include_messages=True),
    ), 201


@bp.patch("/tickets/<int:ticket_id>")
@login_required
def update_ticket(ticket_id):
    db = get_db()
    ticket = get_ticket(db, ticket_id)
    if ticket is None:
        return jsonify(error="Ticket not found."), 404
    if not can_access(ticket, g.current_user):
        return jsonify(error="Access to this ticket is not allowed."), 403
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).strip()
    if status not in ("open", "answered", "closed"):
        return jsonify(error="The ticket status is not valid."), 400
    if status == "answered" and g.current_user["role"] != "admin":
        return jsonify(error="Only an admin can mark a ticket as answered."), 403
    db.execute(
        "UPDATE support_tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (status, ticket_id),
    )
    db.commit()
    return jsonify(
        message="Ticket status updated.",
        ticket=serialize_ticket(db, get_ticket(db, ticket_id), include_messages=True),
    )
