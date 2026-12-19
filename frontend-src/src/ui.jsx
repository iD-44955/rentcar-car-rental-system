import React, { useEffect, useState } from "react";
import { Button, Glass, Spinner } from "glisse";
import { carImage, digits, isFa, localizeCar, money, num, statusLabel, t } from "./api.js";

// ------------------------------------------------------------------- icons
const P = {
  home: "M3 11.5 12 4l9 7.5M5.5 10v9h13v-9",
  car: "M4 16.5 5.6 10a2 2 0 0 1 2-1.5h8.8a2 2 0 0 1 2 1.5L20 16.5M4 16.5h16M4 16.5v2.2M20 16.5v2.2M7 19a1.6 1.6 0 1 0 0-.01M17 19a1.6 1.6 0 1 0 0-.01M6.5 13h.01M17.5 13h.01",
  heart: "M12 20s-7-4.3-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.7-9 9-9 9Z",
  bell: "M6 16v-5a6 6 0 1 1 12 0v5l1.5 3h-15ZM10 21a2.2 2.2 0 0 0 4 0",
  chat: "M4 5h16v11H9l-5 4Z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0",
  calendar: "M5 6h14v14H5ZM5 10h14M8.5 4v4M15.5 4v4",
  pin: "M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Zm0-8.5a1.8 1.8 0 1 0 0-.01",
  card: "M3.5 6.5h17v11h-17ZM3.5 10h17",
  shield: "M12 3.5 5 6v5c0 4.6 3 7.8 7 9.5 4-1.7 7-4.9 7-9.5V6Z",
  gauge: "M4.5 19a9 9 0 1 1 15 0M12 14l4-4.5M12 14h.01",
  key: "M14.5 10.5a4.5 4.5 0 1 1-4.4 5.3L4 22v-4h4v-4h2.8a4.5 4.5 0 0 1 3.7-3.5Zm1.5 1.5h.01",
  chart: "M4 20V10M10 20V4M16 20v-8M21 20H3",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.6M17.5 14.5A6 6 0 0 1 21 20",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4 3a8.5 8.5 0 0 0 0-3.2l2-1.5-2-3.4-2.3 1a8.6 8.6 0 0 0-2.7-1.6L14 6.7h-4l-.4 2.6a8.6 8.6 0 0 0-2.7 1.6l-2.3-1-2 3.4 2 1.5a8.5 8.5 0 0 0 0 3.2l-2 1.5 2 3.4 2.3-1a8.6 8.6 0 0 0 2.7 1.6l.4 2.6h4l.4-2.6a8.6 8.6 0 0 0 2.7-1.6l2.3 1 2-3.4Z",
  star: "m12 4 2.3 4.9 5.2.6-3.9 3.6 1.1 5.1L12 15.7l-4.7 2.5 1.1-5.1-3.9-3.6 5.2-.6Z",
  seat: "M7 4v9h9M7 13l-1.5 7M16 13v4h3.5M7 8h6a3 3 0 0 1 3 3v2",
  fuel: "M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3.5 21h13M15 9l3.5 3.5V19a1.8 1.8 0 0 0 3.5 0v-7.5L18.5 8M7.5 7h5v4h-5Z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v5l3.5 2",
  check: "m5 12.5 4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  trash: "M4.5 6.5h15M9.5 6V4h5v2M6.5 6.5l1 14h9l1-14M10 10.5v6M14 10.5v6",
  edit: "M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17ZM14.5 6.5l3 3",
  logout: "M14 4h5v16h-5M10 8l-4 4 4 4M6 12h11",
  send: "M21 3 10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8Z",
  wallet: "M3.5 7A2.5 2.5 0 0 1 6 4.5h12V7H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14.5v-9H6",
  spark: "M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8",
  arrow: "M4 12h15M13.5 6l6 6-6 6",
  back: "M20 12H5M10.5 6l-6 6 6 6",
  doc: "M7 3.5h7L19 8v12.5H7ZM14 3.5V8h5M10 13h5M10 16.5h5",
};

export function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={P[name] || P.car} />
    </svg>
  );
}

// ------------------------------------------------------------------ pieces
export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function StatusPill({ status }) {
  return <span className={`pill pill-${status}`}>{statusLabel(status)}</span>;
}

export function PageHead({ eyebrow, title, sub, action }) {
  return (
    <div className="page-head">
      <div>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1>{title}</h1>
        {sub ? <p className="page-sub">{sub}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ icon, label, value, sub }) {
  return (
    <Glass className="stat-card" style={{ borderRadius: 22 }}>
      <div className="stat-icon"><Icon name={icon} size={19} /></div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {sub ? <div className="stat-sub">{sub}</div> : null}
    </Glass>
  );
}

export function SkeletonCards({ count = 6 }) {
  return (
    <div className="fleet-grid" aria-label={t("Loading cars")}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton-card">
          <div className="skeleton skeleton-img" />
          <div className="skeleton skeleton-line wide" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line short" />
        </div>
      ))}
    </div>
  );
}

export function Loading({ label }) {
  label = label || t("Loading…");
  return (
    <div className="loading-box">
      <Spinner size="lg" aria-label={label} />
      <span>{label}</span>
    </div>
  );
}

export function Empty({ icon = "car", title, sub, action }) {
  return (
    <Glass className="empty-box" style={{ borderRadius: 26 }}>
      <div className="empty-icon"><Icon name={icon} size={26} /></div>
      <h3>{title}</h3>
      {sub ? <p>{sub}</p> : null}
      {action}
    </Glass>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <Glass className="empty-box error-box" style={{ borderRadius: 26 }}>
      <h3>{t("Something went wrong")}</h3>
      <p>{message}</p>
      {onRetry ? <Button onClick={onRetry}>{t("Try again")}</Button> : null}
    </Glass>
  );
}

// Live countdown to a rental deadline (seconds tick down locally).
export function useCountdown(deadlineISO, fallbackSeconds) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  let seconds;
  if (deadlineISO) {
    seconds = Math.floor((new Date(deadlineISO).getTime() - now) / 1000);
  } else {
    seconds = fallbackSeconds ?? 0;
  }
  const late = seconds < 0;
  const abs = Math.abs(seconds);
  const d = Math.floor(abs / 86400);
  const h = Math.floor((abs % 86400) / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return {
    seconds,
    late,
    label: digits(isFa() ? `${d} روز و ${pad(h)}:${pad(m)}:${pad(s)}` : `${d}d ${pad(h)}:${pad(m)}:${pad(s)}`),
    short: digits(d > 0 ? (isFa() ? `${d} روز و ${h} ساعت` : `${d} day${d === 1 ? "" : "s"} ${h}h`) : `${pad(h)}:${pad(m)}:${pad(s)}`),
  };
}

export function Timeline({ status }) {
  const steps = ["Requested", "Approved", "Paid & active", "Returned"].map((x) => t(x));
  const reached = {
    pending_approval: 0,
    pending_payment: 1,
    active: 2,
    returned: 3,
    rejected: 0,
    cancelled: 0,
  }[status] ?? 0;
  const dead = status === "rejected" || status === "cancelled";
  return (
    <div className={`timeline ${dead ? "timeline-dead" : ""}`}>
      {steps.map((step, i) => (
        <div key={step} className={`timeline-step ${i <= reached && !dead ? "done" : ""} ${i === reached && !dead ? "current" : ""}`}>
          <span className="timeline-dot">{i < reached || status === "returned" ? <Icon name="check" size={11} /> : null}</span>
          <span className="timeline-label">{dead && i === 0 ? statusLabel(status) : step}</span>
        </div>
      ))}
    </div>
  );
}

export function CarCard({ car: rawCar, onOpen, onRent, onFavorite, user }) {
  const car = localizeCar(rawCar);
  return (
    <Glass className="car-card" style={{ borderRadius: 26 }}>
      <div className="car-card-media">
        <img data-glisse-backdrop="" src={carImage(rawCar)} alt={car.name} loading="lazy" />
        <span className={`avail-dot ${car.is_available ? "on" : "off"}`} title={t(car.is_available ? "Available" : "Unavailable")} />
        {user ? (
          <button
            type="button"
            className={`fav-btn ${car.is_favorite ? "active" : ""}`}
            aria-label={t(car.is_favorite ? "Remove from favorites" : "Add to favorites")}
            onClick={() => onFavorite && onFavorite(rawCar)}
          >
            <Icon name="heart" size={17} />
          </button>
        ) : null}
      </div>
      <div className="car-card-body">
        <div className="car-card-top">
          <div>
            <h3>{car.name}</h3>
            <div className="muted small">{car.category} · {digits(car.model_year)} · {car.location}</div>
          </div>
          <span className="rating"><Icon name="star" size={14} /> {num(car.rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
        </div>
        <div className="spec-row">
          <span><Icon name="seat" size={15} /> {t("{n} seats", { n: car.seats })}</span>
          <span><Icon name="gear" size={15} /> {car.transmission}</span>
          <span><Icon name="fuel" size={15} /> {car.fuel}</span>
        </div>
        <div className="car-card-foot">
          <div className="price">
            <strong>{money(car.daily_price)}</strong>
            <span>{t("/ day")}</span>
          </div>
          <div className="row-gap">
            <Button size="sm" onClick={() => onOpen(rawCar)}>{t("Details")}</Button>
            <Button
              size="sm"
              variant="filled"
              disabled={!car.is_available}
              onClick={() => onRent(rawCar)}
            >
              {t(car.is_available ? "Rent" : "Booked")}
            </Button>
          </div>
        </div>
      </div>
    </Glass>
  );
}
