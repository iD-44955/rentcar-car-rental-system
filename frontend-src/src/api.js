// Small API client for the Flask REST backend (JWT in localStorage).
import { translateText } from "./i18n.js";

export {
  t, display, displayFeatures, localizeCar, translateText,
  money, moneyShort, fmtDate, fmtDateTime, num, digits,
  statusLabel, roleLabel, getLang, isFa,
} from "./i18n.js";

const TOKEN_KEY = "rentcar_token";
const USER_KEY = "rentcar_user";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || "null");
  } catch {
    return null;
  }
}

export function storeSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function api(path, options = {}) {
  const { method = "GET", body } = options;
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(translateText("Cannot reach the server. Is the backend running?"));
  }
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok) {
    const error = new Error(translateText(data.error || `Request failed (${response.status})`));
    error.status = response.status;
    throw error;
  }
  return data;
}

// ------------------------------------------------------------ dates
export const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const addDaysISO = (iso, days) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + Number(days || 0));
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const daysBetween = (startISO, endISO) => {
  const a = new Date(`${startISO}T00:00:00`);
  const b = new Date(`${endISO}T00:00:00`);
  return Math.round((b - a) / 86400000);
};

// ------------------------------------------------------------ car imagery
const CAR_IMAGES = {
  "peugeot 207 automatic": "/assets/cars/peugeot-207.jpg",
  "dena plus turbo": "/assets/cars/dena-plus-turbo.jpg",
  "shahin g": "/assets/cars/shahin-g.jpg",
  "tara automatic": "/assets/cars/tara-automatic.jpg",
  "volvo ex30": "/assets/cars/volvo-ex30.jpg",
  "hyundai tucson": "/assets/cars/hyundai-tucson.jpg",
  "toyota corolla": "/assets/cars/toyota-corolla.jpg",
  "bmw 320i": "/assets/cars/bmw-320i.jpg",
};

export function carImage(car) {
  if (!car) return "/assets/cars/volvo-ex30-hero.jpg";
  const key = String(car.name || "").trim().toLowerCase();
  return CAR_IMAGES[key] || "/assets/cars/volvo-ex30.jpg";
}

export const HERO_IMAGE = "/assets/cars/volvo-ex30-hero.jpg";


export function toast(message, kind = "ok") {
  window.dispatchEvent(new CustomEvent("rentcar-toast", { detail: { message, kind } }));
}
