import React, { useEffect, useState } from "react";
import {
  Button, Dialog, Glass, Input, Modal, SegmentedControl, Select, Switch,
} from "glisse";
import {
  api, carImage, digits, display, fmtDate, localizeCar, money, moneyShort,
  num, roleLabel, t, toast,
} from "./api.js";
import {
  Empty, ErrorBox, Field, Icon, Loading, PageHead, StatCard, StatusPill, Timeline,
} from "./ui.jsx";
import { SupportThread, } from "./account.jsx";
import { useFetch } from "./views.jsx";

const EMPTY_CAR = {
  name: "", brand: "", category: "Sedan", model_year: 2024, daily_price: 2000000,
  deposit: 20000000, late_fee_per_day: 1000000, seats: 5, transmission: "Automatic",
  fuel: "Petrol", location: "Tehran", rating: 4.8, features: "", color: "#64748b",
  description: "", is_available: true, owner_id: "",
};

export function CarFormModal({ open, car, owners, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY_CAR);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setForm(car ? { ...EMPTY_CAR, ...car, is_available: !!car.is_available } : EMPTY_CAR);
  }, [open, car]);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const numField = (key) => (value) => setForm((f) => ({ ...f, [key]: value.replace(/[^0-9.]/g, "") }));

  const save = async () => {
    setBusy(true);
    try {
      await onSave({
        ...form,
        model_year: Number(form.model_year),
        daily_price: Number(form.daily_price),
        deposit: Number(form.deposit),
        late_fee_per_day: Number(form.late_fee_per_day),
        seats: Number(form.seats),
        rating: Number(form.rating),
        owner_id: form.owner_id === "" ? undefined : Number(form.owner_id),
      });
      onClose();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} size="sm">
      <Modal.Header>
        <Modal.Title>{car ? t("Edit {name}", { name: display(car.name) }) : t("Add a car")}</Modal.Title>
        <Modal.Close />
      </Modal.Header>
      <Modal.Body>
        <div className="form-grid">
          <Field label={t("Car name")}><Input aria-label={t("Car name")} placeholder={t("e.g. Dena Plus Turbo")} value={form.name} onValueChange={set("name")} /></Field>
          <Field label={t("Brand")}><Input aria-label={t("Brand")} placeholder={t("e.g. Iran Khodro")} value={form.brand} onValueChange={set("brand")} /></Field>
          <Field label={t("Category")}>
            <Select aria-label={t("Category")} value={form.category} onValueChange={set("category")}
              items={["Sedan", "Hatchback", "SUV", "Electric SUV", "Luxury Sedan", "Coupe"].map((v) => ({ value: v, label: t(v) }))} />
          </Field>
          <Field label={t("Model year")}><Input aria-label={t("Model year")} inputMode="numeric" value={String(form.model_year)} onValueChange={numField("model_year")} /></Field>
          <Field label={t("Daily price (Toman)")}><Input aria-label={t("Daily price")} inputMode="numeric" value={String(form.daily_price)} onValueChange={numField("daily_price")} /></Field>
          <Field label={t("Deposit (Toman)")}><Input aria-label={t("Deposit")} inputMode="numeric" value={String(form.deposit)} onValueChange={numField("deposit")} /></Field>
          <Field label={t("Late fee / day (Toman)")}><Input aria-label={t("Late fee")} inputMode="numeric" value={String(form.late_fee_per_day)} onValueChange={numField("late_fee_per_day")} /></Field>
          <Field label={t("Seats")}><Input aria-label={t("Seats")} inputMode="numeric" value={String(form.seats)} onValueChange={numField("seats")} /></Field>
          <Field label={t("Transmission")}>
            <Select aria-label={t("Transmission")} value={form.transmission} onValueChange={set("transmission")}
              items={["Automatic", "Manual"].map((v) => ({ value: v, label: t(v) }))} />
          </Field>
          <Field label={t("Fuel")}>
            <Select aria-label={t("Fuel")} value={form.fuel} onValueChange={set("fuel")}
              items={["Petrol", "Electric", "Hybrid", "Diesel"].map((v) => ({ value: v, label: t(v) }))} />
          </Field>
          <Field label={t("Location")}><Input aria-label={t("Location")} value={form.location} onValueChange={set("location")} /></Field>
          <Field label={t("Rating (0–5)")}><Input aria-label={t("Rating")} inputMode="decimal" value={String(form.rating)} onValueChange={numField("rating")} /></Field>
          {owners ? (
            <Field label={t("Owner")}>
              <Select aria-label={t("Owner")} value={String(form.owner_id || "")} onValueChange={set("owner_id")}
                items={[{ value: "", label: t("Me (admin)") }, ...owners.map((u) => ({ value: String(u.id), label: `${display(u.full_name)} (@${u.username})` }))]} />
            </Field>
          ) : null}
          <Field label={t("Accent color")}><Input aria-label={t("Accent color")} value={form.color} onValueChange={set("color")} /></Field>
        </div>
        <Field label={t("Features (comma separated)")}>
          <Input aria-label={t("Features")} placeholder={t("Cruise control, Rear camera, Sunroof")} value={form.features} onValueChange={set("features")} />
        </Field>
        <Field label={t("Description")}>
          <textarea className="text-area" rows={3} value={form.description}
            onChange={(e) => set("description")(e.target.value)} placeholder={t("Short description for renters…")} />
        </Field>
        <label className="switch-row">
          <Switch aria-label={t("Available for rent")} checked={!!form.is_available}
            onCheckedChange={(v) => setForm((f) => ({ ...f, is_available: v }))} />
          <span>{t("Available for rent")}</span>
        </label>
      </Modal.Body>
      <Modal.Footer>
        <Modal.Close>{t("Cancel")}</Modal.Close>
        <Button variant="filled" loading={busy} onClick={save}>{car ? t("Save changes") : t("Add car")}</Button>
      </Modal.Footer>
    </Modal>
  );
}

function ConfirmDelete({ open, label, onCancel, onConfirm }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onCancel()}
      title={t("Delete {label}?", { label })}
      description={t("This cannot be undone. Cars with rental history cannot be deleted — mark them unavailable instead.")}
      actions={(
        <>
          <Button onClick={onCancel}>{t("Cancel")}</Button>
          <Button
            destructive loading={busy}
            onClick={async () => {
              setBusy(true);
              try { await onConfirm(); } finally { setBusy(false); }
            }}
          >
            {t("Delete")}
          </Button>
        </>
      )}
    />
  );
}

function ManagedCars({ cars, owners, onCreate, onUpdate, onDelete, onToggle }) {
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  return (
    <div>
      <div className="section-row">
        <h2>{t("Cars")} ({digits(cars.length)})</h2>
        <Button variant="filled" onClick={() => setAdding(true)}>
          <Icon name="plus" size={15} /> {t("Add car")}
        </Button>
      </div>
      {cars.length === 0 ? (
        <Empty title={t("No cars yet")} sub={t("Add your first car with its daily price, deposit and late fee.")} />
      ) : (
        <div className="managed-list">
          {cars.map((car) => {
            const dc = localizeCar(car);
            return (
              <Glass key={car.id} className="managed-row" style={{ borderRadius: 22 }}>
                <img src={carImage(car)} alt={dc.name} />
                <div className="managed-main">
                  <strong>{dc.name}</strong>
                  <span className="muted small">
                    {dc.category} · {digits(car.model_year)} · {dc.location}
                    {car.owner_name ? t("· Owner: {name}", { name: display(car.owner_name) }) : ""}
                  </span>
                  <span className="small">
                    {money(car.daily_price)}{t("/ day")} · {t("Deposit {amount}", { amount: moneyShort(car.deposit) })} · {t("Late fee {amount}/day", { amount: moneyShort(car.late_fee_per_day) })}
                  </span>
                </div>
                <label className="switch-row">
                  <Switch
                    aria-label={t("{name} available", { name: dc.name })}
                    checked={!!car.is_available}
                    onCheckedChange={(v) => onToggle(car, v)}
                  />
                  <span>{car.is_available ? t("Available") : t("Unavailable")}</span>
                </label>
                <div className="row-gap">
                  <Button size="sm" onClick={() => setEditing(car)}><Icon name="edit" size={14} /> {t("Edit")}</Button>
                  <Button size="sm" destructive onClick={() => setDeleting(car)}><Icon name="trash" size={14} /> {t("Delete")}</Button>
                </div>
              </Glass>
            );
          })}
        </div>
      )}
      <CarFormModal open={adding} car={null} owners={owners} onClose={() => setAdding(false)} onSave={onCreate} />
      <CarFormModal open={!!editing} car={editing} owners={owners} onClose={() => setEditing(null)}
        onSave={(data) => onUpdate(editing, data)} />
      <ConfirmDelete
        open={!!deleting} label={deleting ? display(deleting.name) : t("Car")}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => { await onDelete(deleting); setDeleting(null); }}
      />
    </div>
  );
}

function RentalRequests({ rentals, reload, showRenter = true }) {
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState("");
  const shown = rentals.filter((r) => !filter || r.status === filter);
  const act = async (rental, action, label) => {
    setBusy(`${rental.id}-${action}`);
    try {
      await api(`/api/rentals/${rental.id}/${action}`, { method: "POST" });
      toast(label);
      reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy("");
    }
  };
  return (
    <div>
      <div className="section-row">
        <h2>{t("Rental requests ({n})", { n: digits(shown.length) })}</h2>
        <SegmentedControl
          aria-label={t("Request status filter")} size="sm"
          items={[
            { value: "", label: t("All") },
            { value: "pending_approval", label: t("Pending") },
            { value: "active", label: t("Active") },
            { value: "returned", label: t("Returned") },
          ]}
          value={filter} onValueChange={setFilter}
        />
      </div>
      {shown.length === 0 ? (
        <Empty icon="calendar" title={t("No requests here")} sub={t("New rental requests will appear in this list.")} />
      ) : (
        <div className="managed-list">
          {shown.map((r) => (
            <Glass key={r.id} className="managed-row tall" style={{ borderRadius: 22 }}>
              <img src={carImage({ name: r.car_name })} alt={display(r.car_name)} />
              <div className="managed-main">
                <strong>{display(r.car_name)}</strong>
                <span className="muted small">
                  {showRenter ? `${display(r.user_name)} (@${r.username}) · ` : ""}
                  {t("{start} → {end} · {days} day(s)", {
                    start: fmtDate(r.start_date), end: fmtDate(r.end_date), days: digits(r.days),
                  })}
                </span>
                <span className="small">
                  {t("Total {amount} · deposit {deposit}", {
                    amount: money(r.total_amount), deposit: moneyShort(r.deposit),
                  })}
                  {r.status === "active" && r.is_late ? t("· LATE {days}d · penalty {amount}", { days: digits(r.current_late_days), amount: money(r.current_penalty) }) : ""}
                  {r.status === "returned" && r.late_days > 0 ? t("· returned {days}d late · penalty {amount}", { days: digits(r.late_days), amount: money(r.penalty_amount) }) : ""}
                </span>
                <Timeline status={r.status} />
              </div>
              <StatusPill status={r.status} />
              <div className="row-gap wrap">
                {r.status === "pending_approval" ? (
                  <>
                    <Button size="sm" variant="filled" loading={busy === `${r.id}-approve`}
                      onClick={() => act(r, "approve", t("Request approved — renter can pay now."))}>
                      {t("Approve")}
                    </Button>
                    <Button size="sm" destructive loading={busy === `${r.id}-reject`}
                      onClick={() => act(r, "reject", t("Request rejected."))}>
                      {t("Reject")}
                    </Button>
                  </>
                ) : null}
                {r.status === "active" ? (
                  <Button size="sm" variant="filled" loading={busy === `${r.id}-return`}
                    onClick={() => act(r, "return", t("Return recorded."))}>
                    {t("Record return")}
                  </Button>
                ) : null}
              </div>
            </Glass>
          ))}
        </div>
      )}
    </div>
  );
}

function Guard({ user, go, roles, children }) {
  if (!user) {
    return (
      <div className="page narrow">
        <Empty icon="user" title={t("Sign in first")} action={<Button variant="filled" onClick={() => go("login")}>{t("Sign in")}</Button>} />
      </div>
    );
  }
  if (!roles.includes(user.role)) {
    return (
      <div className="page narrow">
        <Empty
          icon="shield" title={t("No access to this panel")}
          sub={t("This panel is for {roles} accounts. You are signed in as {role}.", {
            roles: roles.map((r) => roleLabel(r)).join(" / "),
            role: roleLabel(user.role),
          })}
          action={<Button onClick={() => go("home")}>{t("Back home")}</Button>}
        />
      </div>
    );
  }
  return children;
}

// -------------------------------------------------------------------- OWNER
export function OwnerDashboard({ user, go }) {
  const stats = useFetch(() => (user ? api("/api/owner/stats") : Promise.resolve(null)), [user?.id]);
  const cars = useFetch(() => (user ? api("/api/owner/cars") : Promise.resolve({ cars: [] })), [user?.id]);
  const rentals = useFetch(() => (user ? api("/api/owner/rentals") : Promise.resolve({ rentals: [] })), [user?.id]);
  const reloadAll = () => { stats.reload(); cars.reload(); rentals.reload(); };
  const s = stats.data?.stats || {};

  const wrap = async (fn, msg) => {
    try {
      await fn();
      toast(msg);
      reloadAll();
    } catch (e) {
      toast(e.message, "error");
      throw e;
    }
  };

  return (
    <Guard user={user} go={go} roles={["owner", "admin"]}>
      <div className="page">
        <PageHead
          eyebrow={t("Owner panel")} title={t("Your cars & income")}
          sub={t("List cars, set daily prices, approve rental requests and record returns.")}
        />
        {stats.loading ? <Loading label={t("Loading owner panel…")} /> : stats.error ? (
          <ErrorBox message={stats.error} onRetry={reloadAll} />
        ) : (
          <div className="stat-grid">
            <StatCard icon="car" label={t("My cars")} value={num(s.cars ?? 0)} sub={t("{n} available", { n: digits(s.available_cars ?? 0) })} />
            <StatCard icon="key" label={t("Pending requests")} value={num(s.pending_requests ?? 0)} />
            <StatCard icon="calendar" label={t("Active rentals")} value={num(s.active_rentals ?? 0)} sub={t("{n} completed", { n: digits(s.completed_rentals ?? 0) })} />
            <StatCard icon="wallet" label={t("Total income")} value={moneyShort(s.total_income)} sub={t("Penalties {amount}", { amount: moneyShort(s.penalty_income) })} />
          </div>
        )}
        <RentalRequests rentals={rentals.data?.rentals || []} reload={reloadAll} />
        <ManagedCars
          cars={cars.data?.cars || []}
          onCreate={(data) => wrap(() => api("/api/owner/cars", { method: "POST", body: data }), t("Car added."))}
          onUpdate={(car, data) => wrap(() => api(`/api/owner/cars/${car.id}`, { method: "PUT", body: data }), t("Car updated."))}
          onDelete={(car) => wrap(() => api(`/api/owner/cars/${car.id}`, { method: "DELETE" }), t("Car deleted."))}
          onToggle={(car, v) => wrap(
            () => api(`/api/owner/cars/${car.id}/availability`, { method: "PATCH", body: { is_available: v } }),
            v ? t("Car is now available.") : t("Car marked unavailable."),
          ).catch(() => cars.reload())}
        />
      </div>
    </Guard>
  );
}

// -------------------------------------------------------------------- ADMIN
export function AdminDashboard({ user, go }) {
  const [tab, setTab] = useState("overview");
  const stats = useFetch(() => (user?.role === "admin" ? api("/api/admin/stats") : Promise.resolve(null)), [user?.id]);
  const cars = useFetch(() => (user?.role === "admin" ? api("/api/admin/cars") : Promise.resolve({ cars: [] })), [user?.id]);
  const users = useFetch(() => (user?.role === "admin" ? api("/api/admin/users") : Promise.resolve({ users: [] })), [user?.id]);
  const rentals = useFetch(() => (user?.role === "admin" ? api("/api/admin/rentals") : Promise.resolve({ rentals: [] })), [user?.id]);
  const tickets = useFetch(() => (user?.role === "admin" ? api("/api/admin/support/tickets") : Promise.resolve({ tickets: [] })), [user?.id]);
  const payment = useFetch(() => (user?.role === "admin" ? api("/api/admin/payment-settings") : Promise.resolve(null)), [user?.id]);
  const reloadAll = () => { stats.reload(); cars.reload(); users.reload(); rentals.reload(); tickets.reload(); payment.reload(); };
  const s = stats.data?.stats || {};
  const owners = (users.data?.users || []).filter((u) => u.role === "owner" || u.role === "admin");

  const wrap = async (fn, msg) => {
    try {
      await fn();
      toast(msg);
      reloadAll();
    } catch (e) {
      toast(e.message, "error");
      throw e;
    }
  };

  return (
    <Guard user={user} go={go} roles={["admin"]}>
      <div className="page">
        <PageHead
          eyebrow={t("Admin panel")} title={t("System control")}
          sub={t("Users, cars, rental requests, support and demo payment settings.")}
        />
        <div className="tab-row">
          <SegmentedControl
            aria-label={t("Admin sections")}
            items={[
              { value: "overview", label: t("Overview") },
              { value: "cars", label: t("Cars") },
              { value: "users", label: t("Users") },
              { value: "rentals", label: t("Rentals") },
              { value: "support", label: t("Support") },
              { value: "payment", label: t("Payment") },
            ]}
            value={tab} onValueChange={setTab}
          />
        </div>

        {tab === "overview" ? (
          stats.loading ? <Loading label={t("Loading statistics…")} /> : stats.error ? (
            <ErrorBox message={stats.error} onRetry={reloadAll} />
          ) : (
            <>
              <div className="stat-grid">
                <StatCard icon="car" label={t("Cars")} value={num(s.cars ?? 0)} sub={t("{n} available", { n: digits(s.available_cars ?? 0) })} />
                <StatCard icon="users" label={t("Users")} value={num(s.users ?? 0)} sub={t("{owners} owners · {renters} renters", { owners: digits(s.owners ?? 0), renters: digits(s.renters ?? 0) })} />
                <StatCard icon="key" label={t("Pending requests")} value={num(s.pending_requests ?? 0)} sub={t("{n} awaiting payment", { n: digits(s.pending_payments ?? 0) })} />
                <StatCard icon="calendar" label={t("Active rentals")} value={num(s.active_rentals ?? 0)} sub={t("{late} late · {done} completed", { late: digits(s.late_active_rentals ?? 0), done: digits(s.completed_rentals ?? 0) })} />
                <StatCard icon="wallet" label={t("Total income")} value={moneyShort(s.total_income)} sub={t("Penalties {amount}", { amount: moneyShort(s.penalty_income) })} />
                <StatCard icon="chat" label={t("Open tickets")} value={num(s.open_support_tickets ?? 0)} sub={t("{n} total", { n: digits(s.support_tickets ?? 0) })} />
              </div>
              <RentalRequests rentals={(rentals.data?.rentals || []).slice(0, 5)} reload={reloadAll} />
            </>
          )
        ) : null}

        {tab === "cars" ? (
          <ManagedCars
            cars={cars.data?.cars || []} owners={owners}
            onCreate={(data) => wrap(() => api("/api/admin/cars", { method: "POST", body: data }), t("Car added."))}
            onUpdate={(car, data) => wrap(() => api(`/api/admin/cars/${car.id}`, { method: "PUT", body: data }), t("Car updated."))}
            onDelete={(car) => wrap(() => api(`/api/admin/cars/${car.id}`, { method: "DELETE" }), t("Car deleted."))}
            onToggle={(car, v) => wrap(
              () => api(`/api/admin/cars/${car.id}/availability`, { method: "PATCH", body: { is_available: v } }),
              v ? t("Car is now available.") : t("Car marked unavailable."),
            ).catch(() => cars.reload())}
          />
        ) : null}

        {tab === "users" ? (
          <AdminUsers users={users.data?.users || []} me={user} reload={reloadAll} wrap={wrap} />
        ) : null}

        {tab === "rentals" ? (
          <RentalRequests rentals={rentals.data?.rentals || []} reload={reloadAll} />
        ) : null}

        {tab === "support" ? (
          <AdminSupport tickets={tickets.data?.tickets || []} user={user} reload={reloadAll} />
        ) : null}

        {tab === "payment" ? (
          <PaymentSettings payment={payment.data?.payment} reload={reloadAll} wrap={wrap} />
        ) : null}
      </div>
    </Guard>
  );
}

function AdminUsers({ users, me, reload, wrap }) {
  const [q, setQ] = useState("");
  const [deleting, setDeleting] = useState(null);
  const shown = users.filter((u) =>
    !q || `${u.full_name} ${u.username} ${u.phone}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <div className="section-row">
        <h2>{t("Users")} ({digits(shown.length)})</h2>
        <Input aria-label={t("Search users")} placeholder={t("Search users…")} value={q} onValueChange={setQ} />
      </div>
      <div className="managed-list">
        {shown.map((u) => (
          <Glass key={u.id} className="managed-row" style={{ borderRadius: 22 }}>
            <div className="avatar">{display(u.full_name).slice(0, 1).toUpperCase()}</div>
            <div className="managed-main">
              <strong>{display(u.full_name)}{u.id === me.id ? ` ${t("(you)")}` : ""}</strong>
              <span className="muted small">@{u.username} · {u.phone ? digits(u.phone) : t("no phone")} · {t("since {date}", { date: fmtDate(u.created_at) })}</span>
            </div>
            <Select
              aria-label={t("Role of {username}", { username: u.username })} size="sm" value={u.role}
              items={[
                { value: "user", label: roleLabel("user") },
                { value: "owner", label: roleLabel("owner") },
                { value: "admin", label: roleLabel("admin") },
              ]}
              onValueChange={(role) => wrap(
                () => api(`/api/admin/users/${u.id}`, { method: "PATCH", body: { role } }),
                t("{username} is now {role}.", { username: u.username, role: roleLabel(role) }),
              ).catch(reload)}
            />
            <label className="switch-row">
              <Switch
                aria-label={t("{username} active", { username: u.username })} checked={!!u.is_active}
                onCheckedChange={(v) => wrap(
                  () => api(`/api/admin/users/${u.id}`, { method: "PATCH", body: { is_active: v } }),
                  v ? t("Account activated.") : t("Account deactivated."),
                ).catch(reload)}
              />
              <span>{u.is_active ? t("Active") : t("Inactive")}</span>
            </label>
            <Button size="sm" destructive disabled={u.id === me.id} onClick={() => setDeleting(u)}>
              <Icon name="trash" size={14} /> {t("Delete")}
            </Button>
          </Glass>
        ))}
      </div>
      <ConfirmDelete
        open={!!deleting} label={deleting?.username || t("Account")}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          await wrap(() => api(`/api/admin/users/${deleting.id}`, { method: "DELETE" }), t("User deleted."));
          setDeleting(null);
        }}
      />
    </div>
  );
}

function AdminSupport({ tickets, user, reload }) {
  const [openId, setOpenId] = useState(null);
  const detail = useFetch(
    () => (openId ? api(`/api/admin/support/tickets/${openId}`) : Promise.resolve(null)),
    [openId],
  );
  if (tickets.length === 0) return <Empty icon="chat" title={t("No support tickets")} sub={t("User tickets will appear here.")} />;
  return (
    <div className="ticket-list">
      {tickets.map((ticket) => (
        <Glass key={ticket.id} className="ticket-card" style={{ borderRadius: 22 }}>
          <button type="button" className="ticket-head" onClick={() => setOpenId(openId === ticket.id ? null : ticket.id)}>
            <span>
              <strong>{display(ticket.subject)}</strong>
              <span className="muted small block">
                {display(ticket.user_name)} (@{ticket.username}) · {t("{n} message(s)", { n: digits(ticket.message_count) })} · {display(ticket.last_message || "")}
              </span>
            </span>
            <StatusPill status={ticket.status} />
          </button>
          {openId === ticket.id ? (
            detail.loading ? <Loading label={t("Loading thread…")} /> : detail.data?.ticket ? (
              <SupportThread
                ticket={detail.data.ticket} user={user} adminMode
                reload={() => { detail.reload(); reload(); }}
              />
            ) : <ErrorBox message={detail.error || t("Ticket not found.")} onRetry={detail.reload} />
          ) : null}
        </Glass>
      ))}
    </div>
  );
}

function PaymentSettings({ payment, wrap }) {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (payment) setForm(payment); }, [payment]);
  if (!form) return <Loading label={t("Loading payment settings…")} />;
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  return (
    <Glass className="panel narrow-panel" style={{ borderRadius: 26 }}>
      <h3>{t("Demo payment settings")}</h3>
      <p className="muted small">{t("Shown on the display-only payment page after a request is approved. No real transaction happens.")}</p>
      <Field label={t("Account name")}><Input aria-label={t("Account name")} value={form.account_name} onValueChange={set("account_name")} /></Field>
      <Field label={t("Card number")}><Input aria-label={t("Card number")} value={form.card_number} onValueChange={set("card_number")} /></Field>
      <Field label={t("Bank name")}><Input aria-label={t("Bank name")} value={form.bank_name} onValueChange={set("bank_name")} /></Field>
      <Field label={t("Note")}>
        <textarea className="text-area" rows={3} value={form.note}
          onChange={(e) => set("note")(e.target.value)} />
      </Field>
      <Button
        variant="filled" loading={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await wrap(() => api("/api/admin/payment-settings", { method: "PUT", body: form }), t("Payment settings updated."));
          } catch { /* toast already shown */ } finally { setBusy(false); }
        }}
      >
        {t("Save payment settings")}
      </Button>
    </Glass>
  );
}
