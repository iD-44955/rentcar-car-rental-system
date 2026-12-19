import React, { useCallback, useEffect, useState } from "react";
import { Button, Glass, Menu, SegmentedControl, Spinner } from "glisse";
import {
  api, clearSession, digits, display, getStoredUser, getToken, roleLabel,
  storeSession, t, translateText,
} from "./api.js";
import { getLang, setStoredLang } from "./i18n.js";
import { Icon } from "./ui.jsx";
import { Auth, CarDetail, Checkout, Fleet, Home, Payment } from "./views.jsx";
import { Favorites, MyRentals, Notifications, Profile, Support } from "./account.jsx";
import { AdminDashboard, OwnerDashboard } from "./dashboards.jsx";

// Hash routing: #/fleet, #/car/3, #/checkout/3, #/payment/5, #/login …
function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const [name, arg] = raw.split("/");
  const routes = {
    "": "home", home: "home", fleet: "fleet", car: "car", checkout: "checkout",
    payment: "payment", login: "login", register: "register", rentals: "rentals",
    favorites: "favorites", notifications: "notifications", support: "support",
    profile: "profile", owner: "owner", admin: "admin",
  };
  const route = routes[name] ?? "home";
  const params = {};
  if (route === "car" || route === "checkout") params.carId = Number(arg) || null;
  if (route === "payment") params.rentalId = Number(arg) || null;
  if (route === "register") params.mode = "register";
  return { route, params };
}

function toHash(route, params = {}) {
  if (route === "home") return "#/";
  if ((route === "car" || route === "checkout") && params.carId) return `#/${route}/${params.carId}`;
  if (route === "payment" && params.rentalId) return `#/payment/${params.rentalId}`;
  return `#/${route}`;
}

export default function App() {
  const [location, setLocation] = useState(parseHash);
  const [extraParams, setExtraParams] = useState({});
  const [user, setUser] = useState(getStoredUser);
  const [unread, setUnread] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [booting, setBooting] = useState(!!getToken());
  const [lang, setLang] = useState(getLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
    document.title = lang === "fa" ? "RentCar — اجاره خودرو" : "RentCar — Car Rental";
  }, [lang]);

  const changeLang = (next) => {
    setStoredLang(next);
    setLang(next);
  };

  const go = useCallback((route, params = {}) => {
    setExtraParams(params);
    const hash = toHash(route, params);
    if (window.location.hash === hash) {
      setLocation(parseHash());
      window.scrollTo({ top: 0 });
    } else {
      window.location.hash = hash;
    }
  }, []);

  useEffect(() => {
    const onHash = () => {
      setLocation(parseHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onToast = (e) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, ...e.detail }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
    };
    window.addEventListener("rentcar-toast", onToast);
    return () => window.removeEventListener("rentcar-toast", onToast);
  }, []);

  const refreshUnread = useCallback(async () => {
    if (!getToken()) { setUnread(0); return; }
    try {
      const res = await api("/api/notifications/unread-count");
      setUnread(res.unread_count || 0);
    } catch {
      setUnread(0);
    }
  }, []);

  // Validate a stored session once on load.
  useEffect(() => {
    if (!getToken()) { setBooting(false); return; }
    api("/api/auth/me")
      .then((res) => {
        setUser(res.user);
        storeSession(null, res.user);
      })
      .catch(() => {
        clearSession();
        setUser(null);
      })
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    refreshUnread();
    if (!user) return undefined;
    const t = setInterval(refreshUnread, 30000);
    return () => clearInterval(t);
  }, [user, refreshUnread, location.route]);

  const onAuth = (token, nextUser) => {
    storeSession(token, nextUser);
    setUser(nextUser);
  };
  const onUserUpdate = (nextUser) => {
    storeSession(null, nextUser);
    setUser(nextUser);
  };
  const onLogout = () => {
    clearSession();
    setUser(null);
    setUnread(0);
    go("home");
  };

  const { route } = location;
  const params = { ...extraParams, ...location.params };
  const navItems = [
    ["home", t("Home")],
    ["fleet", t("Fleet")],
    ["rentals", t("My rentals")],
    ["support", t("Support")],
  ];
  if (user?.role === "owner" || user?.role === "admin") navItems.push(["owner", t("Owner panel")]);
  if (user?.role === "admin") navItems.push(["admin", t("Admin")]);

  let view;
  if (booting) {
    view = (
      <div className="boot-box">
        <Spinner size="lg" aria-label={t("Loading RentCar…")} />
        <span>{t("Loading RentCar…")}</span>
      </div>
    );
  } else {
    switch (route) {
      case "fleet": view = <Fleet user={user} go={go} />; break;
      case "car": view = <CarDetail user={user} go={go} params={params} />; break;
      case "checkout": view = <Checkout user={user} go={go} params={params} />; break;
      case "payment": view = <Payment user={user} go={go} params={params} />; break;
      case "login":
      case "register": view = <Auth go={go} params={params} onAuth={onAuth} />; break;
      case "rentals": view = <MyRentals user={user} go={go} />; break;
      case "favorites": view = <Favorites user={user} go={go} />; break;
      case "notifications":
        view = <Notifications user={user} go={go} refreshUnread={refreshUnread} />; break;
      case "support": view = <Support user={user} go={go} />; break;
      case "profile":
        view = <Profile user={user} go={go} onUserUpdate={onUserUpdate} onLogout={onLogout} />; break;
      case "owner": view = <OwnerDashboard user={user} go={go} />; break;
      case "admin": view = <AdminDashboard user={user} go={go} />; break;
      default: view = <Home user={user} go={go} />;
    }
  }

  return (
    <div className="app" data-theme="light">
      <header className="topbar-wrap">
        <Glass className="topbar" style={{ borderRadius: 999 }}>
          <button type="button" className="brand" onClick={() => go("home")} aria-label={t("RentCar home")}>
            <span className="brand-mark"><span /></span>
            <strong>RentCar</strong>
          </button>
          <nav className="topnav" aria-label={t("Main navigation")}>
            {navItems.map(([r, label]) => (
              <button
                key={r} type="button"
                className={`topnav-link ${route === r ? "active" : ""}`}
                onClick={() => go(r)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="topbar-actions">
            <SegmentedControl
              size="sm"
              aria-label={t("Language")}
              items={[
                { value: "en", label: "EN" },
                { value: "fa", label: "فارسی" },
              ]}
              value={lang}
              onValueChange={changeLang}
            />
            {user ? (
              <>
                <span className="bell-wrap">
                  <Button
                    icon={<Icon name="bell" size={17} />}
                    aria-label={t("Notifications") + (unread ? `, ${t("{n} unread", { n: unread })}` : "")}
                    onClick={() => go("notifications")}
                  />
                  {unread > 0 ? <span className="bell-badge">{digits(unread)}</span> : null}
                </span>
                <Menu
                  aria-label={t("Account menu")}
                  icon={<Icon name="user" size={17} />}
                  items={[
                    { label: `${display(user.full_name)} · ${roleLabel(user.role)}`, disabled: true },
                    "separator",
                    { label: t("My rentals"), icon: <Icon name="calendar" size={15} />, onSelect: () => go("rentals") },
                    { label: t("Favorites"), icon: <Icon name="heart" size={15} />, onSelect: () => go("favorites") },
                    { label: t("Notifications"), icon: <Icon name="bell" size={15} />, onSelect: () => go("notifications") },
                    { label: t("Profile"), icon: <Icon name="user" size={15} />, onSelect: () => go("profile") },
                    "separator",
                    { label: t("Sign out"), icon: <Icon name="logout" size={15} />, destructive: true, onSelect: onLogout },
                  ]}
                />
              </>
            ) : (
              <>
                <Button size="sm" onClick={() => go("login")}>{t("Sign in")}</Button>
                <Button size="sm" variant="filled" onClick={() => go("register", { mode: "register" })}>
                  {t("Register")}
                </Button>
              </>
            )}
          </div>
        </Glass>
      </header>

      <main className="main">{view}</main>

      <footer className="footer">
        <span className="brand-mark small"><span /></span>
        <span>{t("RentCar — modern minimal car rental. Demo payment only; no real transactions.")}</span>
        <span className="muted">Python REST API · JWT · SQLite · React + Glisse</span>
      </footer>

      <div className="toast-stack" aria-live="polite">
        {toasts.map((toastItem) => (
          <Glass key={toastItem.id} className={`toast ${toastItem.kind === "error" ? "toast-error" : ""}`} style={{ borderRadius: 18 }}>
            <Icon name={toastItem.kind === "error" ? "x" : "check"} size={16} />
            <span>{translateText(toastItem.message)}</span>
          </Glass>
        ))}
      </div>
    </div>
  );
}
