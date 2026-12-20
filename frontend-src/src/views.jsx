import React, { useEffect, useMemo, useState } from "react";
import {
  Button, Glass, Input, SearchField, SegmentedControl, Select, Stepper, Switch,
} from "glisse";
import {
  addDaysISO, api, carImage, daysBetween, digits, display, displayFeatures, fmtDate,
  HERO_IMAGE, localizeCar, money, num, t, toast, todayISO,
} from "./api.js";
import {
  CarCard, Empty, ErrorBox, Field, Icon, Loading, PageHead, SkeletonCards, StatusPill, Timeline,
} from "./ui.jsx";

function useFetch(loader, deps) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    loader()
      .then((data) => alive && setState({ loading: false, data, error: "" }))
      .catch((e) => alive && setState({ loading: false, data: null, error: e.message }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

export { useFetch };

// Pick-up cities offered in the UI; merged with whatever locations the
// fleet actually has so Tabriz is always selectable.
const LOCATIONS = ["Tehran", "Tabriz", "Karaj", "Isfahan", "Shiraz", "Mashhad"];

async function toggleFavorite(car, reload) {
  try {
    const res = await api(`/api/cars/${car.id}/favorite`, { method: "POST" });
    toast(res.is_favorite
      ? t("{name} added to favorites", { name: display(car.name) })
      : t("{name} removed from favorites", { name: display(car.name) }));
    reload && reload();
  } catch (e) {
    toast(e.message, "error");
  }
}
export { toggleFavorite };

// --------------------------------------------------------------------- HOME
export function Home({ user, go }) {
  const { loading, data, error, reload } = useFetch(
    () => api("/api/cars?available=0&sort=rating"), [],
  );
  const cars = data?.cars || [];
  const [selectedId, setSelectedId] = useState(null);
  const [mode, setMode] = useState("rent");
  const [location, setLocation] = useState("");
  const [start, setStart] = useState(todayISO());
  const [days, setDays] = useState(3);

  const car = useMemo(() => {
    if (!cars.length) return null;
    return (
      cars.find((c) => c.id === selectedId) ||
      cars.find((c) => c.name === "Volvo EX30") ||
      cars[0]
    );
  }, [cars, selectedId]);

  useEffect(() => {
    if (car && !location) setLocation(car.location);
  }, [car, location]);

  const end = addDaysISO(start, days);
  const total = car ? car.daily_price * days : 0;
  const locations = [...new Set([...LOCATIONS, ...cars.map((c) => c.location)])];
  const dcar = car ? localizeCar(car) : null;

  const continueBooking = () => {
    if (!car) return;
    if (!car.is_available) {
      toast(t("{name} is currently booked. Pick another car from the fleet.", { name: display(car.name) }), "error");
      return;
    }
    go("checkout", { carId: car.id, start, days });
  };

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-backdrop" data-glisse-backdrop="" aria-hidden="true">
          <div className="hero-glow" />
        </div>

        <div className="hero-top">
          <div className="hero-brand">
            <span className="brand-mark"><span /></span>
            <span>RentCar</span>
          </div>
          <SegmentedControl
            aria-label={t("Rent, buy or sell")}
            items={[
              { value: "rent", label: t("Rent") },
              { value: "buy", label: t("Buy") },
              { value: "sell", label: t("Sell") },
            ]}
            value={mode}
            onValueChange={(v) => {
              if (v !== "rent") {
                toast(t("This system is built for rentals — Rent stays selected."));
                setMode("rent");
              } else setMode(v);
            }}
          />
          <Glass className="hero-location" style={{ borderRadius: 999 }}>
            <Icon name="pin" size={15} />
            <span>{t("Your location")}&nbsp;<strong>{display(location || "Tehran")}</strong></span>
          </Glass>
        </div>

        <nav className="icon-rail" aria-label={t("Quick navigation")}>
          {[
            ["home", "home", "Home"],
            ["car", "fleet", "Fleet"],
            ["heart", "favorites", "Favorites"],
            ["bell", "notifications", "Notifications"],
            ["chat", "support", "Support"],
          ].map(([icon, route, label]) => (
            <Button
              key={route}
              icon={<Icon name={icon} size={18} />}
              aria-label={t(label)}
              title={t(label)}
              onClick={() => go(route)}
            />
          ))}
        </nav>

        <div className="hero-main">
          <div className="hero-copy">
            {loading ? (
              <>
                <div className="skeleton skeleton-line wide" />
                <div className="skeleton skeleton-line" />
              </>
            ) : car ? (
              <>
                <h1>{dcar.name}</h1>
                <p className="hero-sub">
                  {dcar.category} · {digits(car.model_year)} · {dcar.fuel} · {dcar.transmission}
                </p>
                <div className="hero-badges">
                  <span className="green-dot" />
                  <span>{car.is_available ? t("Available now") : t("Currently booked")}</span>
                  <span className="hero-rating"><Icon name="star" size={14} /> {num(car.rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
                  <span>{money(car.daily_price)} {t("/ day")}</span>
                </div>
                <div className="hero-chips" role="list" aria-label={t("Choose a car")}>
                  {cars.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`chip ${car.id === c.id ? "active" : ""}`}
                      onClick={() => { setSelectedId(c.id); setLocation(c.location); }}
                    >
                      {display(c.name)}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>

          <Glass className="assistant-card" style={{ borderRadius: 26 }}>
            <div className="assistant-head">
              <div>
                <strong>{t("Booking assistant")}</strong>
                <div className="muted small">{t("How can I help you?")}</div>
              </div>
              <span className="assistant-spark"><Icon name="spark" size={17} /></span>
            </div>
            <div className="assistant-grid">
              <button type="button" onClick={continueBooking}>
                <Icon name="key" size={17} /><span>{t("Book a rental")}</span><small>{t("Start now")}</small>
              </button>
              <button type="button" onClick={() => go("rentals")}>
                <Icon name="calendar" size={17} /><span>{t("My rentals")}</span><small>{t("Countdown")}</small>
              </button>
              <button type="button" onClick={() => car && go("car", { carId: car.id })}>
                <Icon name="shield" size={17} /><span>{t("Deposit & late fee")}</span><small>{t("Details")}</small>
              </button>
              <button type="button" onClick={() => go("support")}>
                <Icon name="chat" size={17} /><span>{t("Support")}</span><small>{t("Ask admin")}</small>
              </button>
            </div>
            <div className="assistant-summary">
              {car
                ? t("Arrange to rent this car for {days} day(s) — {total} total.", { days: digits(days), total: money(total) })
                : t("Pick a car to see your rental summary.")}
            </div>
            <div className="assistant-actions">
              <Button icon={<Icon name="car" size={16} />} aria-label={t("Browse fleet")} onClick={() => go("fleet")} />
              <Button icon={<Icon name="heart" size={16} />} aria-label={t("Favorites")} onClick={() => go("favorites")} />
              <Button variant="filled" onClick={continueBooking}>
                {t("Send")} <Icon name="send" size={15} />
              </Button>
            </div>
          </Glass>
        </div>

        <div className="hero-car-wrap">
          {car ? (
            <img
              key={car.id}
              className="hero-car"
              data-glisse-backdrop=""
              src={car.name === "Volvo EX30" ? HERO_IMAGE : carImage(car)}
              alt={display(car.name)}
            />
          ) : (
            <Loading label={t("Loading fleet…")} />
          )}
        </div>

        {error ? <ErrorBox message={error} onRetry={reload} /> : null}

        {/* Reservation panels BELOW the car, as the employer asked. */}
        <div className="booking-row">
          <Glass className="booking-card" style={{ borderRadius: 24 }}>
            <div className="booking-head">
              <div>
                <strong>{t("My Location")}</strong>
                <div className="muted small">{location ? display(location) : "—"}, {t("pick-up point")}</div>
              </div>
              <Icon name="pin" size={17} />
            </div>
            <Select
              aria-label={t("Pick-up location")}
              items={locations.map((l) => ({ value: l, label: display(l) }))}
              value={location || locations[0] || ""}
              onValueChange={setLocation}
            />
            <div className="mini-map" aria-hidden="true">
              <span className="mini-map-pin"><Icon name="pin" size={15} /></span>
            </div>
          </Glass>

          <Glass className="booking-card" style={{ borderRadius: 24 }}>
            <div className="booking-head">
              <div>
                <strong>{t("My Dates")}</strong>
                <div className="muted small">{fmtDate(start)} → {fmtDate(end)}</div>
              </div>
              <Icon name="calendar" size={17} />
            </div>
            <div className="date-grid">
              <Field label={t("Pick-up")}>
                <input
                  className="date-input"
                  type="date"
                  value={start}
                  min={todayISO()}
                  onChange={(e) => setStart(e.target.value || todayISO())}
                />
              </Field>
              <Field label={t("Days")}>
                <div className="stepper-wrap">
                  <Stepper aria-label={t("Rental days")} value={days} min={1} max={60} onValueChange={setDays} />
                  <strong>{digits(days)}</strong>
                </div>
              </Field>
            </div>
            <div className="muted small">{t("Return by end of {date}. Late fee {amount} / day.", { date: fmtDate(end), amount: car ? money(car.late_fee_per_day) : "—" })}</div>
          </Glass>

          <Glass className="booking-card" style={{ borderRadius: 24 }}>
            <div className="booking-head">
              <div>
                <strong>{t("Payment Method")}</strong>
                <div className="muted small">{t("Demo card payment")}</div>
              </div>
              <Icon name="card" size={17} />
            </div>
            <div className="pay-line">
              <span><Icon name="card" size={16} /> {t("Demo card")}</span>
              <span className="muted"><span dir="ltr">6037 •••• •••• 0000</span></span>
              <span className="green-dot" />
            </div>
            <div className="total-line">
              <span>{t("Total for {days} day(s)", { days: digits(days) })}</span>
              <strong>{money(total)}</strong>
            </div>
            <div className="muted small">{t("Refundable deposit {amount} (not charged in demo).", { amount: car ? money(car.deposit) : "—" })}</div>
            <Button variant="filled" size="lg" onClick={continueBooking}>
              {t("Continue to booking")} <Icon name="arrow" size={16} />
            </Button>
          </Glass>
        </div>

        {car ? (
          <div className="spec-strip">
            {[
              ["seat", t("{n} seats", { n: digits(car.seats) })],
              ["gear", dcar.transmission],
              ["fuel", dcar.fuel],
              ["star", t("{n} rating", { n: num(car.rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })],
              ["shield", t("Deposit {amount}", { amount: money(car.deposit) })],
              ["clock", t("Late fee {amount}/day", { amount: money(car.late_fee_per_day) })],
            ].map(([icon, label]) => (
              <Glass key={label} className="spec-chip" style={{ borderRadius: 18 }}>
                <Icon name={icon} size={16} /> {label}
              </Glass>
            ))}
          </div>
        ) : null}
      </section>

      <section className="home-fleet">
        <PageHead
          eyebrow={t("The fleet")}
          title={t("Iranian & foreign cars, ready to rent")}
          sub={t("Search, filter and compare daily prices, deposits and late fees before you book.")}
          action={<Button onClick={() => go("fleet")}>{t("View all cars")} <Icon name="arrow" size={15} /></Button>}
        />
        {loading ? (
          <SkeletonCards count={4} />
        ) : (
          <div className="fleet-grid">
            {cars.slice(0, 4).map((c) => (
              <CarCard
                key={c.id}
                car={c}
                user={user}
                onOpen={(x) => go("car", { carId: x.id })}
                onRent={(x) => go("checkout", { carId: x.id })}
                onFavorite={(x) => toggleFavorite(x, reload)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// -------------------------------------------------------------------- FLEET
export function Fleet({ user, go }) {
  const [q, setQ] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [transmission, setTransmission] = useState("");
  const [location, setLocation] = useState("");
  const [sort, setSort] = useState("price_asc");
  const [availableOnly, setAvailableOnly] = useState(true);
  const [maxPrice, setMaxPrice] = useState("");

  const filters = useFetch(() => api("/api/cars/filters"), []);
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (brand) params.set("brand", brand);
  if (category) params.set("category", category);
  if (transmission) params.set("transmission", transmission);
  if (location) params.set("location", location);
  if (maxPrice) params.set("max_price", maxPrice);
  params.set("sort", sort);
  params.set("available", availableOnly ? "1" : "0");

  const { loading, data, error, reload } = useFetch(
    () => api(`/api/cars?${params.toString()}`),
    [q, brand, category, transmission, location, sort, availableOnly, maxPrice],
  );
  const cars = data?.cars || [];
  const f = filters.data?.filters || { brands: [], categories: [], transmissions: [], locations: [] };
  const opts = (list, all) => [{ value: "", label: all }, ...list.map((v) => ({ value: v, label: display(v) }))];

  return (
    <div className="page">
      <PageHead
        eyebrow={t("Fleet")}
        title={t("Choose your car")}
        sub={t("Iranian and foreign cars with transparent daily price, deposit and late fee.")}
      />
      <Glass className="filter-bar" style={{ borderRadius: 24 }}>
        <SearchField
          aria-label={t("Search cars")}
          placeholder={t("Search name, brand or city…")}
          value={q}
          onValueChange={setQ}
        />
        <Select aria-label={t("Brand")} items={opts(f.brands, t("All brands"))} value={brand} onValueChange={setBrand} />
        <Select aria-label={t("Category")} items={opts(f.categories, t("All categories"))} value={category} onValueChange={setCategory} />
        <Select aria-label={t("Transmission")} items={opts(f.transmissions, t("Any gearbox"))} value={transmission} onValueChange={setTransmission} />
        <Select aria-label={t("Location")} items={opts([...new Set([...LOCATIONS, ...f.locations])], t("All cities"))} value={location} onValueChange={setLocation} />
        <Select
          aria-label={t("Sort")}
          items={[
            { value: "price_asc", label: t("Price: low to high") },
            { value: "price_desc", label: t("Price: high to low") },
            { value: "rating", label: t("Top rated") },
            { value: "newest", label: t("Newest") },
          ]}
          value={sort}
          onValueChange={setSort}
        />
        <Input
          aria-label={t("Maximum daily price in Toman")}
          placeholder={t("Max price / day")}
          inputMode="numeric"
          value={maxPrice}
          onValueChange={(v) => setMaxPrice(v.replace(/[^0-9]/g, ""))}
        />
        <label className="switch-row">
          <Switch aria-label={t("Available only")} checked={availableOnly} onCheckedChange={setAvailableOnly} />
          <span>{t("Available only")}</span>
        </label>
      </Glass>

      {loading ? <SkeletonCards /> : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : cars.length === 0 ? (
        <Empty
          title={t("No cars match your filters")}
          sub={t("Try a wider price range or clear the search.")}
          action={<Button onClick={() => { setQ(""); setBrand(""); setCategory(""); setTransmission(""); setLocation(""); setMaxPrice(""); }}>{t("Clear filters")}</Button>}
        />
      ) : (
        <>
          <div className="muted small result-count">{t("{n} cars found", { n: digits(cars.length) })}</div>
          <div className="fleet-grid">
            {cars.map((c) => (
              <CarCard
                key={c.id}
                car={c}
                user={user}
                onOpen={(x) => go("car", { carId: x.id })}
                onRent={(x) => go("checkout", { carId: x.id })}
                onFavorite={(x) => toggleFavorite(x, reload)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------- DETAIL
export function CarDetail({ user, go, params }) {
  const carId = params.carId;
  const { loading, data, error, reload } = useFetch(() => api(`/api/cars/${carId}`), [carId]);
  const car = data?.car;
  const [start, setStart] = useState(params.start || todayISO());
  const [days, setDays] = useState(params.days || 3);
  if (loading) return <div className="page"><Loading label={t("Loading car…")} /></div>;
  if (error || !car) return <div className="page"><ErrorBox message={error || t("Car not found.")} onRetry={reload} /></div>;
  const end = addDaysISO(start, days);
  const features = displayFeatures(car.features);
  const dcar = localizeCar(car);

  return (
    <div className="page">
      <Button size="sm" onClick={() => go("fleet")}><Icon name="back" size={15} /> {t("Back to fleet")}</Button>
      <div className="detail-grid">
        <Glass className="detail-media" style={{ borderRadius: 30 }}>
          <img data-glisse-backdrop="" src={carImage(car)} alt={dcar.name} />
          <div className="detail-media-foot">
            <span className={`avail-dot ${car.is_available ? "on" : "off"}`} />
            {car.is_available ? t("Available now") : t("Currently booked")}
            <span className="muted">· {t("Owner: {name}", { name: display(car.owner_name || "—") })}</span>
          </div>
        </Glass>
        <div className="detail-side">
          <div className="eyebrow">{dcar.brand} · {dcar.category}</div>
          <h1 className="detail-title">{dcar.name}</h1>
          <p className="page-sub">{dcar.description}</p>
          <div className="spec-strip left">
            {[
              ["calendar", t("Model {year}", { year: digits(car.model_year) })],
              ["seat", t("{n} seats", { n: digits(car.seats) })],
              ["gear", dcar.transmission],
              ["fuel", dcar.fuel],
              ["pin", dcar.location],
              ["star", t("{n} rating", { n: num(car.rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })],
            ].map(([icon, label]) => (
              <Glass key={label} className="spec-chip" style={{ borderRadius: 16 }}>
                <Icon name={icon} size={15} /> {label}
              </Glass>
            ))}
          </div>
          {features.length ? (
            <div className="feature-chips">
              {features.map((feat) => <span key={feat} className="chip static">{feat}</span>)}
            </div>
          ) : null}
          <Glass className="price-box" style={{ borderRadius: 24 }}>
            <div className="price-row"><span>{t("Daily price")}</span><strong>{money(car.daily_price)}</strong></div>
            <div className="price-row"><span>{t("Refundable deposit")}</span><span>{money(car.deposit)}</span></div>
            <div className="price-row"><span>{t("Late fee")}</span><span>{money(car.late_fee_per_day)} {t("/ day")}</span></div>
            <div className="date-grid">
              <Field label={t("Pick-up date")}>
                <input className="date-input" type="date" value={start} min={todayISO()}
                  onChange={(e) => setStart(e.target.value || todayISO())} />
              </Field>
              <Field label={t("Days")}>
                <div className="stepper-wrap">
                  <Stepper aria-label={t("Rental days")} value={days} min={1} max={60} onValueChange={setDays} />
                  <strong>{digits(days)}</strong>
                </div>
              </Field>
            </div>
            <div className="price-row total">
              <span>{t("Total")} · {fmtDate(start)} → {fmtDate(end)}</span>
              <strong>{money(car.daily_price * days)}</strong>
            </div>
            <div className="row-gap wrap">
              <Button
                variant="filled" size="lg" disabled={!car.is_available}
                onClick={() => go("checkout", { carId: car.id, start, days })}
              >
                {car.is_available ? t("Request this rental") : t("Currently booked")}
              </Button>
              {user ? (
                <Button size="lg" onClick={() => toggleFavorite(car, reload)}>
                  <Icon name="heart" size={16} /> {car.is_favorite ? t("Favorited") : t("Favorite")}
                </Button>
              ) : null}
            </div>
          </Glass>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------- CHECKOUT
export function Checkout({ user, go, params }) {
  const carId = params.carId;
  const { loading, data, error, reload } = useFetch(() => api(`/api/cars/${carId}`), [carId]);
  const car = data?.car;
  const [start, setStart] = useState(params.start || todayISO());
  const [days, setDays] = useState(params.days || 3);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);

  if (!user) {
    return (
      <div className="page narrow">
        <Empty
          icon="user"
          title={t("Sign in to book")}
          sub={t("Rental requests need an account so the owner can approve them and you can track the countdown.")}
          action={<Button variant="filled" onClick={() => go("login", { next: "checkout", carId })}>{t("Sign in")}</Button>}
        />
      </div>
    );
  }
  if (loading) return <div className="page"><Loading label={t("Loading checkout…")} /></div>;
  if (error || !car) return <div className="page"><ErrorBox message={error || t("Car not found.")} onRetry={reload} /></div>;

  const end = addDaysISO(start, days);
  const total = car.daily_price * days;

  const submit = async () => {
    setBusy(true);
    try {
      const res = await api("/api/rentals", {
        method: "POST",
        body: { car_id: car.id, start_date: start, days },
      });
      setCreated(res.rental);
      toast(t("Rental request sent — waiting for owner approval."));
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    return (
      <div className="page narrow">
        <Glass className="success-box" style={{ borderRadius: 28 }}>
          <div className="success-icon"><Icon name="check" size={26} /></div>
          <h1>{t("Request sent")}</h1>
          <p className="page-sub">
            {display(created.car_name)} · {fmtDate(created.start_date)} → {fmtDate(created.end_date)} · {money(created.total_amount)}
          </p>
          <StatusPill status={created.status} />
          <Timeline status={created.status} />
          <p className="muted">
            {t("The car owner (or admin) reviews your request next. Once approved, you will complete the demo payment from “My rentals” and the rental becomes active.")}
          </p>
          <div className="row-gap center wrap">
            <Button variant="filled" onClick={() => go("rentals")}>{t("Go to my rentals")}</Button>
            <Button onClick={() => go("fleet")}>{t("Browse more cars")}</Button>
          </div>
        </Glass>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHead eyebrow={t("Checkout")} title={t("Rental request")} sub={t("Pick your dates — the owner approves before any payment.")} />
      <div className="detail-grid">
        <Glass className="detail-media" style={{ borderRadius: 30 }}>
          <img data-glisse-backdrop="" src={carImage(car)} alt={display(car.name)} />
          <div className="detail-media-foot">
            <strong>{display(car.name)}</strong>
            <span className="muted">· {display(car.location)} · {t("Owner: {name}", { name: display(car.owner_name || "—") })}</span>
          </div>
        </Glass>
        <Glass className="price-box" style={{ borderRadius: 26 }}>
          <div className="date-grid">
            <Field label={t("Pick-up date")}>
              <input className="date-input" type="date" value={start} min={todayISO()}
                onChange={(e) => setStart(e.target.value || todayISO())} />
            </Field>
            <Field label={t("Return date")}>
              <input
                className="date-input" type="date" value={end} min={addDaysISO(start, 1)}
                onChange={(e) => {
                  const d = daysBetween(start, e.target.value);
                  if (d >= 1 && d <= 365) setDays(d);
                }}
              />
            </Field>
          </div>
          <Field label={t("Rental days")}>
            <div className="stepper-wrap">
              <Stepper aria-label={t("Rental days")} value={days} min={1} max={365} onValueChange={setDays} />
              <strong>{t("{days} day(s)", { days: digits(days) })}</strong>
            </div>
          </Field>
          <div className="price-row"><span>{money(car.daily_price)} × {t("{days} day(s)", { days: digits(days) })}</span><span>{money(total)}</span></div>
          <div className="price-row"><span>{t("Refundable deposit (held, demo)")}</span><span>{money(car.deposit)}</span></div>
          <div className="price-row"><span>{t("Late fee if returned late")}</span><span>{money(car.late_fee_per_day)} {t("/ day")}</span></div>
          <div className="price-row total"><span>{t("Total to pay after approval")}</span><strong>{money(total)}</strong></div>
          {user.role === "admin" ? (
            <p className="warn-note">{t("Admins cannot create rental requests. Sign in as the demo renter (user / User1234) to book.")}</p>
          ) : null}
          <Button variant="filled" size="lg" loading={busy} disabled={!car.is_available || user.role === "admin"} onClick={submit}>
            {t("Send rental request")}
          </Button>
          <p className="muted small">{t("No real payment happens in this demo. After approval you will see a display-only payment page.")}</p>
        </Glass>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ PAYMENT
export function Payment({ user, go, params }) {
  const rentalId = params.rentalId;
  const { loading, data, error, reload } = useFetch(
    () => api(`/api/rentals/${rentalId}`), [rentalId],
  );
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  if (!user) return <div className="page narrow"><Empty icon="user" title={t("Sign in first")} action={<Button variant="filled" onClick={() => go("login")}>{t("Sign in")}</Button>} /></div>;
  if (loading) return <div className="page"><Loading label={t("Loading payment…")} /></div>;
  if (error || !data?.rental) return <div className="page"><ErrorBox message={error || t("Rental not found.")} onRetry={reload} /></div>;
  const rental = done || data.rental;
  const payment = data.payment || {};

  const pay = async () => {
    setBusy(true);
    try {
      const res = await api(`/api/rentals/${rental.id}/pay-demo`, { method: "POST" });
      setDone(res.rental);
      toast(t("Demo payment recorded — rental is now active."));
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page narrow">
      <PageHead eyebrow={t("Demo payment")} title={t("Payment")} sub={t("Display-only payment page. No real transaction is made.")} />
      <Glass className="price-box" style={{ borderRadius: 28 }}>
        <div className="price-row"><span>{t("Car")}</span><strong>{display(rental.car_name)}</strong></div>
        <div className="price-row"><span>{t("Period")}</span><span>{fmtDate(rental.start_date)} → {fmtDate(rental.end_date)} ({t("{days} day(s)", { days: digits(rental.days) })})</span></div>
        <div className="price-row"><span>{t("Status")}</span><StatusPill status={rental.status} /></div>
        <Timeline status={rental.status} />
        <div className="pay-card">
          <div className="pay-card-top"><Icon name="card" size={20} /><span>{display(payment.bank_name || "Demo Bank")}</span></div>
          <div className="pay-card-number">{payment.card_number || "6037-0000-0000-0000"}</div>
          <div className="pay-card-name">{display(payment.account_name || "Car Rental System")}</div>
        </div>
        <div className="price-row"><span>{t("Rental total")}</span><span>{money(rental.total_amount)}</span></div>
        <div className="price-row"><span>{t("Refundable deposit")}</span><span>{money(rental.deposit)}</span></div>
        <div className="price-row total"><span>{t("Amount due (demo)")}</span><strong>{money(rental.total_amount)}</strong></div>
        <p className="muted small">{display(payment.note || "This page is a demo only; no real transaction takes place.")}</p>
        {rental.status === "pending_payment" ? (
          <Button variant="filled" size="lg" loading={busy} onClick={pay}>
            {t("Pay {amount} (demo)", { amount: money(rental.total_amount) })}
          </Button>
        ) : rental.status === "active" ? (
          <>
            <p className="ok-note"><Icon name="check" size={16} /> {t("Paid — your rental is active. Track the remaining time in My rentals.")}</p>
            <Button variant="filled" size="lg" onClick={() => go("rentals")}>{t("Go to my rentals")}</Button>
          </>
        ) : rental.status === "pending_approval" ? (
          <p className="warn-note">{t("Still waiting for owner approval. Payment opens once the request is approved.")}</p>
        ) : (
          <Button size="lg" onClick={() => go("rentals")}>{t("Back to my rentals")}</Button>
        )}
      </Glass>
    </div>
  );
}

// --------------------------------------------------------------------- AUTH
const DEMO_ACCOUNTS = [
  { label: "Admin", username: "admin", password: "Admin1234" },
  { label: "Car owner", username: "owner", password: "Owner1234" },
  { label: "Renter", username: "user", password: "User1234" },
];

export function Auth({ go, params, onAuth }) {
  const [mode, setMode] = useState(params.mode === "register" ? "register" : "login");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("user");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const res = mode === "login"
        ? await api("/api/auth/login", { method: "POST", body: { username, password } })
        : await api("/api/auth/register", {
            method: "POST",
            body: { full_name: fullName, username, phone, password, role },
          });
      onAuth(res.token, res.user);
      toast(t("Welcome, {name}.", { name: display(res.user.full_name) }));
      if (params.next === "checkout" && params.carId) go("checkout", { carId: params.carId });
      else if (res.user.role === "admin") go("admin");
      else if (res.user.role === "owner") go("owner");
      else go("home");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page narrow auth-page">
      <Glass className="auth-box" style={{ borderRadius: 30 }}>
        <div className="brand-mark big"><span /></div>
        <h1>{mode === "login" ? t("Welcome back") : t("Create your account")}</h1>
        <p className="page-sub">
          {mode === "login"
            ? t("Sign in to book cars, track rentals and chat with support.")
            : t("Join as a renter to book cars, or as a car owner to list your own.")}
        </p>
        <SegmentedControl
          aria-label={t("Sign in or register")}
          items={[{ value: "login", label: t("Sign in") }, { value: "register", label: t("Register") }]}
          value={mode}
          onValueChange={setMode}
        />
        {mode === "register" ? (
          <>
            <SegmentedControl
              aria-label={t("Account type")}
              items={[{ value: "user", label: t("I rent cars") }, { value: "owner", label: t("I own cars") }]}
              value={role}
              onValueChange={setRole}
            />
            <Field label={t("Full name")}>
              <Input aria-label={t("Full name")} placeholder={t("e.g. Sara Ahmadi")} value={fullName} onValueChange={setFullName} />
            </Field>
            <Field label={t("Phone (optional)")}>
              <Input aria-label={t("Phone")} placeholder={digits("09…")} value={phone} onValueChange={setPhone} />
            </Field>
          </>
        ) : null}
        <Field label={t("Username")}>
          <Input aria-label={t("Username")} placeholder={t("Username")} value={username} onValueChange={setUsername} />
        </Field>
        <Field label={t("Password")}>
          <Input
            aria-label={t("Password")} type="password" placeholder="••••••••"
            value={password} onValueChange={setPassword}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
        </Field>
        <Button variant="filled" size="lg" loading={busy} onClick={submit}>
          {mode === "login" ? t("Sign in") : t("Create account")}
        </Button>
        <div className="demo-box">
          <div className="muted small">{t("Demo accounts — tap to fill:")}</div>
          <div className="row-gap wrap">
            {DEMO_ACCOUNTS.map((d) => (
              <Button
                key={d.username} size="sm"
                onClick={() => { setMode("login"); setUsername(d.username); setPassword(d.password); }}
              >
                {t(d.label)}: {d.username}
              </Button>
            ))}
          </div>
          <div className="muted small">{t("Passwords")}: Admin1234 · Owner1234 · User1234</div>
        </div>
      </Glass>
    </div>
  );
}
