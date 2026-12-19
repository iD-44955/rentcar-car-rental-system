import React, { useState } from "react";
import { Button, Glass, Input, Progress, SegmentedControl } from "glisse";
import {
  api, carImage, digits, display, fmtDate, fmtDateTime, money, roleLabel,
  statusLabel, t, toast, translateText,
} from "./api.js";
import {
  CarCard, Empty, ErrorBox, Field, Icon, Loading, PageHead, StatusPill, Timeline, useCountdown,
} from "./ui.jsx";
import { toggleFavorite, useFetch } from "./views.jsx";

function NeedLogin({ go, what }) {
  return (
    <div className="page narrow">
      <Empty
        icon="user"
        title={t("Sign in first")}
        sub={t("You need an account to see {what}.", { what: t(what) })}
        action={<Button variant="filled" onClick={() => go("login")}>{t("Sign in")}</Button>}
      />
    </div>
  );
}

// --------------------------------------------------------------- MY RENTALS
function RentalCard({ rental, go, reload }) {
  const countdown = useCountdown(
    rental.status === "active" ? rental.deadline : null,
    rental.remaining_seconds,
  );
  const [busy, setBusy] = useState("");
  const act = async (action, label) => {
    setBusy(action);
    try {
      await api(`/api/rentals/${rental.id}/${action}`, { method: "POST" });
      toast(label);
      reload();
    } catch (e) {
      toast(translateText(e.message), "error");
    } finally {
      setBusy("");
    }
  };
  const totalWindow = Math.max(1, rental.days * 86400);
  const elapsed = Math.min(1, Math.max(0, 1 - countdown.seconds / totalWindow));

  return (
    <Glass className="rental-card" style={{ borderRadius: 26 }}>
      <div className="rental-media">
        <img data-glisse-backdrop="" src={carImage({ name: rental.car_name })} alt={display(rental.car_name)} />
      </div>
      <div className="rental-body">
        <div className="rental-top">
          <div>
            <h3>{display(rental.car_name)}</h3>
            <div className="muted small">
              {t("{start} → {end} · {days} day(s)", {
                start: fmtDate(rental.start_date),
                end: fmtDate(rental.end_date),
                days: digits(rental.days),
              })} · {display(rental.car_location)}
            </div>
          </div>
          <StatusPill status={rental.status} />
        </div>
        <Timeline status={rental.status} />
        {rental.status === "active" ? (
          <div className={`countdown ${countdown.late ? "late" : ""}`}>
            <div className="countdown-main">
              <Icon name="clock" size={18} />
              <strong>{countdown.late
                ? t("Late by {label}", { label: countdown.label })
                : t("{label} remaining", { label: countdown.label })}</strong>
            </div>
            <Progress aria-label={t("Rental time elapsed")} value={elapsed} />
            <div className="muted small">
              {t("Return by end of {date}.", { date: fmtDate(rental.end_date) })}
              {countdown.late
                ? ` ${t("Current penalty: {amount} ({days} late day(s)).", {
                    amount: money(rental.current_penalty),
                    days: digits(rental.current_late_days),
                  })}`
                : ` ${t("Late fee after that: {amount} / day.", {
                    amount: money(rental.late_fee_per_day),
                  })}`}
            </div>
          </div>
        ) : null}
        <div className="price-row">
          <span>{t("Total")}</span><strong>{money(rental.total_amount)}</strong>
        </div>
        <div className="price-row">
          <span>{t("Deposit / late fee")}</span>
          <span>{money(rental.deposit)} · {money(rental.late_fee_per_day)}{t("/ day")}</span>
        </div>
        {rental.status === "returned" ? (
          <div className="price-row">
            <span>{t("Return")}</span>
            <span>
              {rental.late_days > 0
                ? t("{days} day(s) late · penalty {amount}", {
                    days: digits(rental.late_days),
                    amount: money(rental.penalty_amount),
                  })
                : t("On time · no penalty")}
            </span>
          </div>
        ) : null}
        <div className="row-gap wrap">
          {rental.status === "pending_payment" ? (
            <Button variant="filled" onClick={() => go("payment", { rentalId: rental.id })}>
              <Icon name="card" size={15} /> {t("Pay (demo)")}
            </Button>
          ) : null}
          {rental.status === "pending_approval" ? (
            <span className="muted small">{t("Waiting for the owner to approve…")}</span>
          ) : null}
          {(rental.status === "pending_approval" || rental.status === "pending_payment") ? (
            <Button destructive loading={busy === "cancel"} onClick={() => act("cancel", t("Request cancelled."))}>
              {t("Cancel request")}
            </Button>
          ) : null}
          {rental.status === "active" ? (
            <Button variant="filled" loading={busy === "return"} onClick={() => act("return", t("Car returned. Thank you!"))}>
              <Icon name="key" size={15} /> {t("Return car")}
            </Button>
          ) : null}
        </div>
      </div>
    </Glass>
  );
}

export function MyRentals({ user, go }) {
  const { loading, data, error, reload } = useFetch(
    () => (user ? api("/api/rentals/my") : Promise.resolve({ rentals: [] })),
    [user?.id],
  );
  if (!user) return <NeedLogin go={go} what="your rentals" />;
  const rentals = data?.rentals || [];
  return (
    <div className="page">
      <PageHead
        eyebrow={t("My rentals")}
        title={t("Your trips & countdown")}
        sub={t("Approval, demo payment, live remaining time and late penalties — all in one place.")}
        action={<Button variant="filled" onClick={() => go("fleet")}>{t("Book another car")}</Button>}
      />
      {loading ? <Loading label={t("Loading rentals…")} /> : error ? (
        <ErrorBox message={translateText(error)} onRetry={reload} />
      ) : rentals.length === 0 ? (
        <Empty
          title={t("No rentals yet")}
          sub={t("Pick a car from the fleet and send your first rental request.")}
          action={<Button variant="filled" onClick={() => go("fleet")}>{t("Browse the fleet")}</Button>}
        />
      ) : (
        <div className="rental-list">
          {rentals.map((r) => <RentalCard key={r.id} rental={r} go={go} reload={reload} />)}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- FAVORITES
export function Favorites({ user, go }) {
  const { loading, data, error, reload } = useFetch(
    () => (user ? api("/api/cars/favorites/my") : Promise.resolve({ cars: [] })),
    [user?.id],
  );
  if (!user) return <NeedLogin go={go} what="your favorites" />;
  const cars = data?.cars || [];
  return (
    <div className="page">
      <PageHead eyebrow={t("Favorites")} title={t("Cars you saved")} sub={t("Tap the heart on any car to keep it here.")} />
      {loading ? <Loading label={t("Loading favorites…")} /> : error ? (
        <ErrorBox message={translateText(error)} onRetry={reload} />
      ) : cars.length === 0 ? (
        <Empty
          icon="heart"
          title={t("No favorites yet")}
          sub={t("Browse the fleet and tap the heart on cars you like.")}
          action={<Button variant="filled" onClick={() => go("fleet")}>{t("Browse the fleet")}</Button>}
        />
      ) : (
        <div className="fleet-grid">
          {cars.map((c) => (
            <CarCard
              key={c.id} car={c} user={user}
              onOpen={(x) => go("car", { carId: x.id })}
              onRent={(x) => go("checkout", { carId: x.id })}
              onFavorite={(x) => toggleFavorite(x, reload)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------- NOTIFICATIONS
const NOTIF_ICONS = {
  rental_request: "key", approved: "check", rejected: "x", paid: "card",
  cancelled: "x", returned: "key", expiry: "clock", late: "clock",
  support: "chat", account: "user", car_created: "car", info: "bell",
};

export function Notifications({ user, go, refreshUnread }) {
  const { loading, data, error, reload } = useFetch(
    () => (user ? api("/api/notifications") : Promise.resolve({ notifications: [] })),
    [user?.id],
  );
  if (!user) return <NeedLogin go={go} what="notifications" />;
  const items = data?.notifications || [];

  const wrap = async (fn, msg) => {
    try {
      await fn();
      if (msg) toast(msg);
      reload();
      refreshUnread && refreshUnread();
    } catch (e) {
      toast(translateText(e.message), "error");
    }
  };

  return (
    <div className="page narrow-wide">
      <PageHead
        eyebrow={t("Notifications")}
        title={t("Inbox")}
        sub={t("Rental approvals, expiry reminders, late warnings and support replies.")}
        action={items.some((n) => !n.is_read) ? (
          <Button onClick={() => wrap(() => api("/api/notifications/read-all", { method: "POST" }), t("All notifications marked as read."))}>
            {t("Mark all read")}
          </Button>
        ) : null}
      />
      {loading ? <Loading label={t("Loading notifications…")} /> : error ? (
        <ErrorBox message={translateText(error)} onRetry={reload} />
      ) : items.length === 0 ? (
        <Empty icon="bell" title={t("Nothing here yet")} sub={t("Approvals, reminders and support replies will appear here.")} />
      ) : (
        <div className="notif-list">
          {items.map((n) => (
            <Glass key={n.id} className={`notif-card ${n.is_read ? "" : "unread"}`} style={{ borderRadius: 22 }}>
              <div className="notif-icon"><Icon name={NOTIF_ICONS[n.type] || "bell"} size={18} /></div>
              <div className="notif-body">
                <div className="notif-top">
                  <strong>{display(n.title)}</strong>
                  <span className="muted small">{fmtDateTime(n.created_at)}</span>
                </div>
                <p>{translateText(n.body)}</p>
                <div className="row-gap">
                  {!n.is_read ? (
                    <Button size="sm" onClick={() => wrap(() => api(`/api/notifications/${n.id}/read`, { method: "PATCH" }))}>
                      {t("Mark read")}
                    </Button>
                  ) : null}
                  <Button
                    size="sm" destructive
                    onClick={() => wrap(() => api(`/api/notifications/${n.id}`, { method: "DELETE" }), t("Notification deleted."))}
                  >
                    {t("Delete")}
                  </Button>
                </div>
              </div>
              {!n.is_read ? <span className="unread-dot" /> : null}
            </Glass>
          ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ SUPPORT
export function SupportThread({ ticket, user, reload, adminMode = false }) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const base = adminMode ? `/api/admin/support/tickets/${ticket.id}` : `/api/support/tickets/${ticket.id}`;

  const send = async () => {
    if (reply.trim().length < 2) return;
    setBusy(true);
    try {
      await api(`${base}/messages`, { method: "POST", body: { body: reply.trim() } });
      setReply("");
      toast(t("Message sent."));
      reload();
    } catch (e) {
      toast(translateText(e.message), "error");
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (status) => {
    try {
      await api(base, { method: "PATCH", body: { status } });
      toast(t("Ticket {status}.", { status: statusLabel(status).toLowerCase() }));
      reload();
    } catch (e) {
      toast(translateText(e.message), "error");
    }
  };

  return (
    <div className="thread">
      <div className="thread-messages">
        {(ticket.messages || []).map((m) => (
          <div key={m.id} className={`bubble ${m.sender_id === user.id ? "mine" : ""}`}>
            <div className="bubble-meta">
              {display(m.sender_name)} · {roleLabel(m.sender_role)}
            </div>
            <div>{translateText(m.body)}</div>
          </div>
        ))}
      </div>
      {ticket.status !== "closed" ? (
        <div className="thread-reply">
          <Input
            aria-label={t("Reply message")}
            placeholder={t("Write a reply…")}
            value={reply}
            onValueChange={setReply}
            onKeyDown={(e) => e.key === "Enter" && send()}
          />
          <Button variant="filled" loading={busy} onClick={send}>
            {t("Send")} <Icon name="send" size={14} />
          </Button>
        </div>
      ) : (
        <p className="muted small">{t("This ticket is closed.")}</p>
      )}
      <div className="row-gap">
        {ticket.status !== "closed" ? (
          <Button size="sm" onClick={() => setStatus("closed")}>{t("Close ticket")}</Button>
        ) : (
          <Button size="sm" onClick={() => setStatus("open")}>{t("Reopen ticket")}</Button>
        )}
      </div>
    </div>
  );
}

export function Support({ user, go }) {
  const [filter, setFilter] = useState("");
  const [openId, setOpenId] = useState(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const list = useFetch(
    () => (user ? api(`/api/support/tickets${filter ? `?status=${filter}` : ""}`) : Promise.resolve({ tickets: [] })),
    [user?.id, filter],
  );
  const detail = useFetch(
    () => (openId ? api(`/api/support/tickets/${openId}`) : Promise.resolve(null)),
    [openId],
  );
  if (!user) return <NeedLogin go={go} what="support" />;
  const tickets = list.data?.tickets || [];

  const create = async () => {
    setBusy(true);
    try {
      const res = await api("/api/support/tickets", { method: "POST", body: { subject, body } });
      setSubject(""); setBody("");
      toast(t("Support ticket created."));
      list.reload();
      setOpenId(res.ticket.id);
    } catch (e) {
      toast(translateText(e.message), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <PageHead eyebrow={t("Support")} title={t("Talk to the admin")} sub={t("Questions about pick-up, deposits or late returns — open a ticket.")} />
      <div className="support-grid">
        <Glass className="panel" style={{ borderRadius: 26 }}>
          <h3>{t("New ticket")}</h3>
          <Field label={t("Subject")}>
            <Input aria-label={t("Ticket subject")} placeholder={t("e.g. Question about return time")} value={subject} onValueChange={setSubject} />
          </Field>
          <Field label={t("Message")}>
            <textarea
              className="text-area" rows={4} aria-label={t("Message")} placeholder={t("How can we help?")}
              value={body} onChange={(e) => setBody(e.target.value)}
            />
          </Field>
          <Button variant="filled" loading={busy} onClick={create}>{t("Open ticket")}</Button>
        </Glass>

        <div>
          <SegmentedControl
            aria-label={t("Ticket status filter")}
            items={[
              { value: "", label: t("All") },
              { value: "open", label: t("Open") },
              { value: "answered", label: t("Answered") },
              { value: "closed", label: t("Closed") },
            ]}
            value={filter}
            onValueChange={setFilter}
          />
          {list.loading ? <Loading label={t("Loading tickets…")} /> : list.error ? (
            <ErrorBox message={translateText(list.error)} onRetry={list.reload} />
          ) : tickets.length === 0 ? (
            <Empty icon="chat" title={t("No tickets")} sub={t("Your support conversations will appear here.")} />
          ) : (
            <div className="ticket-list">
              {tickets.map((ticket) => (
                <Glass key={ticket.id} className="ticket-card" style={{ borderRadius: 22 }}>
                  <button type="button" className="ticket-head" onClick={() => setOpenId(openId === ticket.id ? null : ticket.id)}>
                    <span>
                      <strong>{display(ticket.subject)}</strong>
                      <span className="muted small block">
                        {t("{n} message(s)", { n: digits(ticket.message_count) })} · {translateText(ticket.last_message || "")}
                      </span>
                    </span>
                    <StatusPill status={ticket.status} />
                  </button>
                  {openId === ticket.id ? (
                    detail.loading ? <Loading label={t("Loading thread…")} /> : detail.data?.ticket ? (
                      <SupportThread
                        ticket={detail.data.ticket} user={user}
                        reload={() => { detail.reload(); list.reload(); }}
                      />
                    ) : <ErrorBox message={detail.error ? translateText(detail.error) : t("Ticket not found.")} onRetry={detail.reload} />
                  ) : null}
                </Glass>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ PROFILE
export function Profile({ user, go, onUserUpdate, onLogout }) {
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState("");
  if (!user) return <NeedLogin go={go} what="your profile" />;

  const saveProfile = async () => {
    setBusy("profile");
    try {
      const res = await api("/api/auth/me", { method: "PATCH", body: { full_name: fullName, phone } });
      onUserUpdate(res.user);
      toast(t("Profile updated."));
    } catch (e) {
      toast(translateText(e.message), "error");
    } finally {
      setBusy("");
    }
  };

  const changePassword = async () => {
    setBusy("password");
    try {
      await api("/api/auth/change-password", {
        method: "POST",
        body: { current_password: current, new_password: next },
      });
      setCurrent(""); setNext("");
      toast(t("Password changed."));
    } catch (e) {
      toast(translateText(e.message), "error");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="page narrow-wide">
      <PageHead
        eyebrow={t("Account")}
        title={display(user.full_name)}
        sub={t("Signed in as {role} · @{username}", { role: roleLabel(user.role), username: user.username })}
      />
      <div className="support-grid">
        <Glass className="panel" style={{ borderRadius: 26 }}>
          <h3>{t("Profile")}</h3>
          <Field label={t("Full name")}>
            <Input aria-label={t("Full name")} value={fullName} onValueChange={setFullName} />
          </Field>
          <Field label={t("Phone")}>
            <Input aria-label={t("Phone")} value={phone} onValueChange={setPhone} />
          </Field>
          <Button variant="filled" loading={busy === "profile"} onClick={saveProfile}>{t("Save profile")}</Button>
          <Button destructive onClick={onLogout}><Icon name="logout" size={15} /> {t("Sign out")}</Button>
        </Glass>
        <Glass className="panel" style={{ borderRadius: 26 }}>
          <h3>{t("Change password")}</h3>
          <Field label={t("Current password")}>
            <Input aria-label={t("Current password")} type="password" value={current} onValueChange={setCurrent} />
          </Field>
          <Field label={t("New password")}>
            <Input aria-label={t("New password")} type="password" value={next} onValueChange={setNext} />
          </Field>
          <Button variant="filled" loading={busy === "password"} onClick={changePassword}>{t("Change password")}</Button>
          <div className="muted small">{t("Member since {date}.", { date: fmtDate(user.created_at) })}</div>
        </Glass>
      </div>
    </div>
  );
}
