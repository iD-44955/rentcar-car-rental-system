// Bilingual UI: English (default) + Persian. The chosen language persists in
// localStorage; App.jsx sets <html lang/dir> and re-renders the tree, so the
// formatting helpers below can simply read the stored language.
//
// t("English string", { name }) looks the English source string up in FA and
// falls back to English. Seed/demo data coming from the API is localized for
// display through display()/localizeCar(); user-entered data is untouched.

const LANG_KEY = "rentcar_lang";

export function getLang() {
  try {
    return localStorage.getItem(LANG_KEY) === "fa" ? "fa" : "en";
  } catch {
    return "en";
  }
}

export function setStoredLang(lang) {
  try {
    localStorage.setItem(LANG_KEY, lang === "fa" ? "fa" : "en");
  } catch {
    /* storage unavailable */
  }
}

export const isFa = () => getLang() === "fa";

// ------------------------------------------------------------ formatting
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

// Convert standalone Latin digits to Persian digits, keeping model codes
// such as EX30 / 320i / G untouched.
export function digits(value) {
  const s = String(value ?? "");
  if (!isFa()) return s;
  return s.replace(/(?<![A-Za-z])\d+(?![A-Za-z])/g, (run) =>
    run.replace(/\d/g, (d) => FA_DIGITS[Number(d)]));
}

export function num(value, options) {
  const n = Number(value || 0);
  return isFa()
    ? n.toLocaleString("fa-IR", options)
    : n.toLocaleString("en-US", options);
}

export const money = (value) =>
  isFa() ? `${num(value)} تومان` : `${num(value)} Toman`;

export const moneyShort = (value) => {
  const n = Number(value || 0);
  if (isFa()) {
    if (n >= 1_000_000) return `${num(n / 1_000_000, { maximumFractionDigits: 2 })} میلیون تومان`;
    if (n >= 1_000) return `${num(n / 1_000)} هزار تومان`;
    return `${num(n)} تومان`;
  }
  if (n >= 1_000_000) return `${num(n / 1_000_000, { maximumFractionDigits: 2 })}M Toman`;
  if (n >= 1_000) return `${num(n / 1_000)}K Toman`;
  return `${n} Toman`;
};

export const fmtDate = (iso) => {
  if (!iso) return "—";
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return isFa()
    ? d.toLocaleDateString("fa-IR", { day: "numeric", month: "long", year: "numeric" })
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

export const fmtDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(String(iso).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return fmtDate(iso);
  return isFa()
    ? d.toLocaleString("fa-IR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

// ------------------------------------------------------------ dictionary
const FA = {
  // shell / nav
  "Home": "خانه",
  "Fleet": "خودروها",
  "My rentals": "اجاره‌های من",
  "Support": "پشتیبانی",
  "Owner panel": "پنل مالک",
  "Admin": "مدیر",
  "Sign in": "ورود",
  "Register": "ثبت‌نام",
  "Sign out": "خروج",
  "Favorites": "علاقه‌مندی‌ها",
  "Notifications": "اعلان‌ها",
  "Profile": "پروفایل",
  "Account menu": "منوی حساب",
  "Main navigation": "ناوبری اصلی",
  "RentCar home": "خانه RentCar",
  "Loading RentCar…": "در حال بارگذاری RentCar…",
  "RentCar — modern minimal car rental. Demo payment only; no real transactions.":
    "RentCar — اجاره خودروی مدرن و مینیمال. پرداخت فقط نمایشی است و تراکنش واقعی انجام نمی‌شود.",
  "Language": "زبان",
  "{n} unread": "{n} خوانده‌نشده",
  // generic
  "Loading…": "در حال بارگذاری…",
  "Something went wrong": "مشکلی پیش آمد",
  "Try again": "دوباره تلاش کنید",
  "Details": "جزئیات",
  "Rent": "اجاره",
  "Booked": "رزرو شده",
  "Available": "در دسترس",
  "Unavailable": "در دسترس نیست",
  "Available now": "هم‌اکنون در دسترس",
  "Currently booked": "در حال حاضر رزرو شده",
  "Add to favorites": "افزودن به علاقه‌مندی‌ها",
  "Remove from favorites": "حذف از علاقه‌مندی‌ها",
  "Loading cars": "در حال بارگذاری خودروها",
  "{n} seats": "{n} صندلی",
  "{n} rating": "امتیاز {n}",
  "/ day": " / روز",
  "per day": "در روز",
  "Cancel": "لغو",
  "Delete": "حذف",
  "Edit": "ویرایش",
  "Save changes": "ذخیره تغییرات",
  "Send": "ارسال",
  "All": "همه",
  "Active": "فعال",
  "Inactive": "غیرفعال",
  "Open": "باز",
  "Answered": "پاسخ داده شده",
  "Closed": "بسته شده",
  "Pending": "در انتظار",
  "Returned": "برگشت داده شده",
  "Approve": "تأیید",
  "Reject": "رد",
  "Record return": "ثبت برگشت",
  "Return": "برگشت",
  "Back home": "بازگشت به خانه",
  "Sign in first": "ابتدا وارد شوید",
  "Sign in or register": "ورود یا ثبت‌نام",
  "Nothing here yet": "هنوز چیزی اینجا نیست",
  "Car": "خودرو",
  "Cars": "خودروها",
  "Users": "کاربران",
  "Rentals": "اجاره‌ها",
  "Status": "وضعیت",
  "Total": "مبلغ کل",
  "Deposit": "ودیعه",
  "Late fee": "جریمه تأخیر",
  "Daily price": "قیمت روزانه",
  "Features": "امکانات",
  "Description": "توضیحات",
  "Location": "موقعیت",
  "Brand": "برند",
  "Category": "دسته‌بندی",
  "Transmission": "گیربکس",
  "Fuel": "سوخت",
  "Seats": "صندلی‌ها",
  "Rating": "امتیاز",
  "Model year": "سال مدل",
  "Owner": "مالک",
  "Account": "حساب کاربری",
  "Username": "نام کاربری",
  "Password": "رمز عبور",
  "Full name": "نام و نام خانوادگی",
  "Phone": "تلفن",
  "Phone (optional)": "تلفن (اختیاری)",
  "Message": "پیام",
  "Subject": "موضوع",
  "Note": "یادداشت",
  "Days": "روزها",
  "Pick-up": "تحویل",
  "Pick-up date": "تاریخ تحویل",
  "Return date": "تاریخ برگشت",
  "Pick-up location": "محل تحویل",
  "Rental days": "روزهای اجاره",
  "Checkout": "تسویه",
  "Payment": "پرداخت",
  "Overview": "نمای کلی",
  "Quick navigation": "ناوبری سریع",
  // statuses & roles
  "Pending approval": "در انتظار تأیید",
  "Pending payment": "در انتظار پرداخت",
  "Rejected": "رد شده",
  "Cancelled": "لغو شده",
  "Admin role": "مدیر سیستم",
  "Car owner": "مالک خودرو",
  "Renter": "اجاره‌کننده",
  // timeline
  "Requested": "درخواست شده",
  "Approved": "تأیید شده",
  "Paid & active": "پرداخت و فعال",
  // home / hero
  "Rent": "اجاره",
  "Buy": "خرید",
  "Sell": "فروش",
  "Rent, buy or sell": "اجاره، خرید یا فروش",
  "This system is built for rentals — Rent stays selected.":
    "این سامانه برای اجاره ساخته شده است؛ گزینه اجاره انتخاب می‌ماند.",
  "Your location": "موقعیت شما",
  "Booking assistant": "دستیار رزرو",
  "How can I help you?": "چطور می‌توانم کمک کنم؟",
  "Book a rental": "رزرو اجاره",
  "Start now": "شروع کنید",
  "Countdown": "شمارش معکوس",
  "Deposit & late fee": "ودیعه و جریمه تأخیر",
  "Ask admin": "پرسش از مدیر",
  "Arrange to rent this car for {days} day(s) — {total} total.":
    "اجاره این خودرو برای {days} روز — مجموع {total}.",
  "My Location": "موقعیت من",
  "My Dates": "تاریخ‌های من",
  "Payment Method": "روش پرداخت",
  "Demo card payment": "پرداخت نمایشی با کارت",
  "Demo card": "کارت نمایشی",
  "Total for {days} day(s)": "مجموع برای {days} روز",
  "Refundable deposit {amount} (not charged in demo).":
    "ودیعه قابل برگشت {amount} (در نسخه نمایشی دریافت نمی‌شود).",
  "Continue to booking": "ادامه رزرو",
  "Return by end of {date}. Late fee {amount} / day.":
    "برگشت تا پایان {date}. جریمه تأخیر روزانه {amount}.",
  "pick-up point": "نقطه تحویل",
  "Deposit {amount}": "ودیعه {amount}",
  "Late fee {amount}/day": "جریمه تأخیر روزانه {amount}",
  "The fleet": "ناوگان",
  "Iranian & foreign cars, ready to rent": "خودروهای ایرانی و خارجی، آماده اجاره",
  "Search, filter and compare daily prices, deposits and late fees before you book.":
    "پیش از رزرو، قیمت روزانه، ودیعه و جریمه تأخیر را جستجو، فیلتر و مقایسه کنید.",
  "View all cars": "مشاهده همه خودروها",
  "Browse fleet": "مشاهده خودروها",
  "Choose a car": "یک خودرو انتخاب کنید",
  // fleet
  "Choose your car": "خودروی خود را انتخاب کنید",
  "Iranian and foreign cars with transparent daily price, deposit and late fee.":
    "خودروهای ایرانی و خارجی با قیمت روزانه، ودیعه و جریمه تأخیر شفاف.",
  "Search name, brand or city…": "جستجوی نام، برند یا شهر…",
  "Search cars": "جستجوی خودروها",
  "All brands": "همه برندها",
  "All categories": "همه دسته‌بندی‌ها",
  "Any gearbox": "هر گیربکسی",
  "All cities": "همه شهرها",
  "Price: low to high": "قیمت: کم به زیاد",
  "Price: high to low": "قیمت: زیاد به کم",
  "Top rated": "بالاترین امتیاز",
  "Newest": "جدیدترین",
  "Sort": "مرتب‌سازی",
  "Max price / day": "حداکثر قیمت روزانه",
  "Maximum daily price in Toman": "حداکثر قیمت روزانه به تومان",
  "Available only": "فقط در دسترس‌ها",
  "Clear filters": "پاک کردن فیلترها",
  "{n} cars found": "{n} خودرو یافت شد",
  "No cars match your filters": "خودرویی با فیلترهای شما مطابقت ندارد",
  "Try a wider price range or clear the search.":
    "بازه قیمت گسترده‌تری را امتحان کنید یا جستجو را پاک کنید.",
  "Loading fleet…": "در حال بارگذاری خودروها…",
  // car detail
  "Back to fleet": "بازگشت به خودروها",
  "Car not found.": "خودرو پیدا نشد.",
  "Loading car…": "در حال بارگذاری خودرو…",
  "Model {year}": "مدل {year}",
  "Refundable deposit": "ودیعه قابل برگشت",
  "Late fee if returned late": "جریمه تأخیر در صورت برگشت دیرهنگام",
  "Request this rental": "درخواست این اجاره",
  "Sign in to book": "برای رزرو وارد شوید",
  "Owner: {name}": "مالک: {name}",
  "{name} is currently booked. Pick another car from the fleet.":
    "{name} در حال حاضر رزرو شده است. خودروی دیگری از ناوگان انتخاب کنید.",
  "{name} added to favorites": "{name} به علاقه‌مندی‌ها اضافه شد",
  "{name} removed from favorites": "{name} از علاقه‌مندی‌ها حذف شد",
  // auth
  "Welcome back": "خوش برگشتید",
  "Create your account": "حساب خود را بسازید",
  "Sign in to book cars, track rentals and chat with support.":
    "برای رزرو خودرو، پیگیری اجاره‌ها و گفتگو با پشتیبانی وارد شوید.",
  "Join as a renter to book cars, or as a car owner to list your own.":
    "به‌عنوان اجاره‌کننده برای رزرو خودرو یا به‌عنوان مالک برای ثبت خودروهای خود عضو شوید.",
  "Create account": "ساخت حساب",
  "Account type": "نوع حساب",
  "I rent cars": "خودرو اجاره می‌کنم",
  "I own cars": "مالک خودرو هستم",
  "Enter": "ورود",
  "Demo accounts — tap to fill:": "حساب‌های نمایشی — برای پر شدن ضربه بزنید:",
  "Passwords: Admin1234 · Owner1234 · User1234": "رمزها: Admin1234 · Owner1234 · User1234",
  "Welcome, {name}.": "خوش آمدید، {name}.",
  "You need an account to see {what}.": "برای مشاهده {what} به حساب کاربری نیاز دارید.",
  "your profile": "پروفایل خود",
  "support": "پشتیبانی",
  "your rentals": "اجاره‌های خود",
  "your favorites": "علاقه‌مندی‌های خود",
  "notifications": "اعلان‌ها",
  // checkout / payment
  "Rental request": "درخواست اجاره",
  "Pick your dates — the owner approves before any payment.":
    "تاریخ‌ها را انتخاب کنید؛ مالک پیش از هر پرداختی درخواست را تأیید می‌کند.",
  "Loading checkout…": "در حال بارگذاری تسویه…",
  "Pick a car to see your rental summary.": "برای مشاهده خلاصه اجاره، یک خودرو انتخاب کنید.",
  "Browse more cars": "مشاهده خودروهای بیشتر",
  "Refundable deposit (held, demo)": "ودیعه قابل برگشت (نگه‌داری نمایشی)",
  "Total to pay after approval": "مبلغ قابل پرداخت پس از تأیید",
  "Send rental request": "ارسال درخواست اجاره",
  "No real payment happens in this demo. After approval you will see a display-only payment page.":
    "در این نسخه نمایشی پرداخت واقعی انجام نمی‌شود. پس از تأیید، صفحه پرداخت نمایشی را خواهید دید.",
  "Rental request sent — waiting for owner approval.":
    "درخواست اجاره ارسال شد؛ در انتظار تأیید مالک.",
  "Request sent": "درخواست ارسال شد",
  "The car owner (or admin) reviews your request next. Once approved, you will complete the demo payment from “My rentals” and the rental becomes active.":
    "مالک خودرو (یا مدیر) درخواست شما را بررسی می‌کند. پس از تأیید، پرداخت نمایشی را از بخش «اجاره‌های من» تکمیل می‌کنید و اجاره فعال می‌شود.",
  "Go to my rentals": "رفتن به اجاره‌های من",
  "Admins cannot create rental requests. Sign in as the demo renter (user / User1234) to book.":
    "مدیران نمی‌توانند درخواست اجاره ثبت کنند. برای رزرو با حساب اجاره‌کننده نمایشی (user / User1234) وارد شوید.",
  "Rental requests need an account so the owner can approve them and you can track the countdown.":
    "درخواست اجاره به حساب کاربری نیاز دارد تا مالک آن را تأیید کند و شما شمارش معکوس را پیگیری کنید.",
  "Demo payment": "پرداخت نمایشی",
  "Display-only payment page. No real transaction is made.":
    "صفحه پرداخت فقط نمایشی است و تراکنش واقعی انجام نمی‌شود.",
  "Loading payment…": "در حال بارگذاری پرداخت…",
  "Rental not found.": "اجاره پیدا نشد.",
  "Amount due (demo)": "مبلغ قابل پرداخت (نمایشی)",
  "Rental total": "مجموع اجاره",
  "Period": "بازه",
  "Still waiting for owner approval. Payment opens once the request is approved.":
    "هنوز در انتظار تأیید مالک است. پرداخت پس از تأیید درخواست فعال می‌شود.",
  "Paid — your rental is active. Track the remaining time in My rentals.":
    "پرداخت شد؛ اجاره شما فعال است. زمان باقی‌مانده را در «اجاره‌های من» پیگیری کنید.",
  "Back to my rentals": "بازگشت به اجاره‌های من",
  "Demo payment recorded — rental is now active.":
    "پرداخت نمایشی ثبت شد؛ اجاره اکنون فعال است.",
  "This page is a demo only; no real transaction takes place.":
    "این صفحه فقط نمایشی است و تراکنش واقعی انجام نمی‌شود.",
  "Pay demo amount": "پرداخت مبلغ نمایشی",
  "{days} day(s)": "{days} روز",
  "Pay {amount} (demo)": "پرداخت {amount} (نمایشی)",
  "e.g. Sara Ahmadi": "مثلاً سارا احمدی",
  "Passwords": "رمزها",
  "Account name": "نام حساب",
  "Card number": "شماره کارت",
  "Bank name": "نام بانک",
  // my rentals
  "Your trips & countdown": "سفرها و شمارش معکوس شما",
  "Approval, demo payment, live remaining time and late penalties — all in one place.":
    "تأیید، پرداخت نمایشی، زمان باقی‌مانده زنده و جریمه‌های تأخیر؛ همه در یک جا.",
  "Loading rentals…": "در حال بارگذاری اجاره‌ها…",
  "No rentals yet": "هنوز اجاره‌ای ندارید",
  "Pick a car from the fleet and send your first rental request.":
    "یک خودرو از ناوگان انتخاب کنید و نخستین درخواست اجاره را بفرستید.",
  "Browse the fleet": "مشاهده ناوگان",
  "Book another car": "رزرو خودروی دیگر",
  "{label} remaining": "{label} باقی مانده",
  "Late by {label}": "تأخیر: {label}",
  "Rental time elapsed": "زمان اجاره به پایان رسیده است",
  "On time · no penalty": "سر وقت؛ بدون جریمه",
  "Current penalty: {amount} ({days} late day(s)).":
    "جریمه فعلی: {amount} ({days} روز تأخیر).",
  "Late fee after that: {amount} / day.": "جریمه تأخیر پس از آن: روزانه {amount}.",
  "{days} day(s) late · penalty {amount}": "{days} روز تأخیر؛ جریمه {amount}",
  "Waiting for the owner to approve…": "در انتظار تأیید مالک…",
  "Cancel request": "لغو درخواست",
  "Pay (demo)": "پرداخت (نمایشی)",
  "Return car": "برگرداندن خودرو",
  "Request cancelled.": "درخواست لغو شد.",
  "Car returned. Thank you!": "خودرو برگشت داده شد. ممنون!",
  "Deposit / late fee": "ودیعه / جریمه تأخیر",
  "{start} → {end} · {days} day(s)": "{start} تا {end} · {days} روز",
  "Total {amount} · deposit {deposit}": "مجموع {amount} · ودیعه {deposit}",
  // favorites
  "Cars you saved": "خودروهای ذخیره‌شده شما",
  "Tap the heart on any car to keep it here.":
    "برای نگه داشتن هر خودرو اینجا، روی قلب آن ضربه بزنید.",
  "Loading favorites…": "در حال بارگذاری علاقه‌مندی‌ها…",
  "No favorites yet": "هنوز علاقه‌مندی‌ای ندارید",
  "Browse the fleet and tap the heart on cars you like.":
    "ناوگان را ببینید و روی قلب خودروهای موردعلاقه ضربه بزنید.",
  "Favorite": "علاقه‌مندی",
  "Favorited": "در علاقه‌مندی‌ها",
  // notifications
  "Inbox": "صندوق ورودی",
  "Rental approvals, expiry reminders, late warnings and support replies.":
    "تأیید اجاره‌ها، یادآوری پایان، هشدار تأخیر و پاسخ‌های پشتیبانی.",
  "Mark all read": "همه را خوانده‌شده علامت بزن",
  "Mark read": "خوانده‌شده علامت بزن",
  "Loading notifications…": "در حال بارگذاری اعلان‌ها…",
  "No notifications": "اعلانی نیست",
  "Approvals, reminders and support replies will appear here.":
    "تأییدها، یادآوری‌ها و پاسخ‌های پشتیبانی اینجا نمایش داده می‌شوند.",
  "All notifications marked as read.": "همه اعلان‌ها خوانده‌شده علامت خوردند.",
  "Notification deleted.": "اعلان حذف شد.",
  "Delete notification": "حذف اعلان",
  // support
  "Talk to the admin": "گفتگو با مدیر",
  "Questions about pick-up, deposits or late returns — open a ticket.":
    "پرسش درباره تحویل، ودیعه یا برگشت دیرهنگام؟ یک تیکت باز کنید.",
  "New ticket": "تیکت جدید",
  "Ticket subject": "موضوع تیکت",
  "e.g. Question about return time": "مثلاً پرسش درباره زمان برگشت",
  "How can we help?": "چطور می‌توانیم کمک کنیم؟",
  "Open ticket": "باز کردن تیکت",
  "Ticket status filter": "فیلتر وضعیت تیکت",
  "Loading tickets…": "در حال بارگذاری تیکت‌ها…",
  "No tickets": "تیکتی نیست",
  "Your support conversations will appear here.":
    "گفتگوهای پشتیبانی شما اینجا نمایش داده می‌شوند.",
  "Loading thread…": "در حال بارگذاری گفتگو…",
  "Ticket not found.": "تیکت پیدا نشد.",
  "{n} message(s)": "{n} پیام",
  "Support ticket created.": "تیکت پشتیبانی ساخته شد.",
  "Message sent.": "پیام ارسال شد.",
  "Write a reply…": "پاسخ بنویسید…",
  "Reply message": "پیام پاسخ",
  "Close ticket": "بستن تیکت",
  "Reopen ticket": "باز کردن دوباره تیکت",
  "This ticket is closed.": "این تیکت بسته شده است.",
  "Ticket {status}.": "تیکت {status}.",
  "(you)": "(شما)",
  // profile
  "Save profile": "ذخیره پروفایل",
  "Profile updated.": "پروفایل به‌روزرسانی شد.",
  "Change password": "تغییر رمز عبور",
  "Current password": "رمز عبور فعلی",
  "New password": "رمز عبور جدید",
  "Password changed.": "رمز عبور تغییر کرد.",
  "Signed in as {role} · @{username}": "ورود با نقش {role} · @{username}",
  "Return by end of {date}.": "برگشت تا پایان {date}.",
  "Member since {date}.": "عضو از {date}.",
  // dashboards common
  "No access to this panel": "به این پنل دسترسی ندارید",
  "This panel is for {roles} accounts. You are signed in as {role}.":
    "این پنل برای حساب‌های {roles} است. شما با نقش {role} وارد شده‌اید.",
  "Request status filter": "فیلتر وضعیت درخواست",
  "Rental requests": "درخواست‌های اجاره",
  "Rental requests ({n})": "درخواست‌های اجاره ({n})",
  "No requests here": "درخواستی اینجا نیست",
  "New rental requests will appear in this list.":
    "درخواست‌های اجاره جدید در این فهرست نمایش داده می‌شوند.",
  "Request approved — renter can pay now.":
    "درخواست تأیید شد؛ اجاره‌کننده اکنون می‌تواند پرداخت کند.",
  "Request rejected.": "درخواست رد شد.",
  "Return recorded.": "برگشت ثبت شد.",
  "· Owner: {name}": "· مالک: {name}",
  "· LATE {days}d · penalty {amount}": "· {days} روز تأخیر · جریمه {amount}",
  "· returned {days}d late · penalty {amount}":
    "· با {days} روز تأخیر برگشت · جریمه {amount}",
  "Delete {label}?": "{label} حذف شود؟",
  "This cannot be undone. Cars with rental history cannot be deleted — mark them unavailable instead.":
    "این کار قابل برگشت نیست. خودروهای دارای سابقه اجاره حذف نمی‌شوند؛ آن‌ها را در دسترس‌ناپذیر علامت بزنید.",
  "Car added.": "خودرو اضافه شد.",
  "Car updated.": "خودرو به‌روزرسانی شد.",
  "Car deleted.": "خودرو حذف شد.",
  "Car is now available.": "خودرو اکنون در دسترس است.",
  "Car marked unavailable.": "خودرو در دسترس‌ناپذیر علامت خورد.",
  "Available for rent": "در دسترس برای اجاره",
  "{name} available": "در دسترس بودن {name}",
  "Edit {name}": "ویرایش {name}",
  "Add a car": "افزودن خودرو",
  "Add car": "افزودن خودرو",
  "Car name": "نام خودرو",
  "Daily price (Toman)": "قیمت روزانه (تومان)",
  "Deposit (Toman)": "ودیعه (تومان)",
  "Late fee / day (Toman)": "جریمه تأخیر روزانه (تومان)",
  "Rating (0–5)": "امتیاز (۰ تا ۵)",
  "Accent color": "رنگ تأکیدی",
  "Features (comma separated)": "امکانات (جدا شده با ویرگول)",
  "Cruise control, Rear camera, Sunroof": "کروز کنترل، دوربین عقب، سانروف",
  "Short description for renters…": "توضیح کوتاه برای اجاره‌کننده‌ها…",
  "Sedan": "سدان",
  "Hatchback": "هاچ‌بک",
  "SUV": "شاسی‌بلند",
  "Electric SUV": "شاسی‌بلند برقی",
  "Luxury Sedan": "سدان لوکس",
  "Coupe": "کوپه",
  "Automatic": "اتوماتیک",
  "Manual": "دنده‌ای",
  "Petrol": "بنزین",
  "Diesel": "دیزل",
  "Electric": "برقی",
  "Hybrid": "هیبریدی",
  // owner dashboard
  "Your cars & income": "خودروها و درآمد شما",
  "List cars, set daily prices, approve rental requests and record returns.":
    "خودرو ثبت کنید، قیمت روزانه تعیین کنید، درخواست‌ها را تأیید و برگشت‌ها را ثبت کنید.",
  "Loading owner panel…": "در حال بارگذاری پنل مالک…",
  "Loading statistics…": "در حال بارگذاری آمار…",
  "My cars": "خودروهای من",
  "Total income": "درآمد کل",
  "Active rentals": "اجاره‌های فعال",
  "Pending requests": "درخواست‌های در انتظار",
  "{n} available": "{n} در دسترس",
  "{n} awaiting payment": "{n} در انتظار پرداخت",
  "{n} completed": "{n} تکمیل‌شده",
  "{late} late · {done} completed": "{late} دیرکرد · {done} تکمیل‌شده",
  "Penalties {amount}": "جریمه‌ها {amount}",
  "No cars yet": "هنوز خودرویی نیست",
  "Add your first car with its daily price, deposit and late fee.":
    "نخستین خودرو را با قیمت روزانه، ودیعه و جریمه تأخیر اضافه کنید.",
  // admin dashboard
  "Admin panel": "پنل مدیر",
  "Admin sections": "بخش‌های مدیر",
  "System control": "کنترل سیستم",
  "Users, cars, rental requests, support and demo payment settings.":
    "کاربران، خودروها، درخواست‌های اجاره، پشتیبانی و تنظیمات پرداخت نمایشی.",
  "Open tickets": "تیکت‌های باز",
  "{owners} owners · {renters} renters": "{owners} مالک · {renters} اجاره‌کننده",
  "{n} total": "مجموع {n}",
  "Search users": "جستجوی کاربران",
  "Search users…": "جستجوی کاربران…",
  "Role of {username}": "نقش {username}",
  "{username} active": "فعال بودن {username}",
  "{username} is now {role}.": "{username} اکنون {role} است.",
  "Account activated.": "حساب فعال شد.",
  "Account deactivated.": "حساب غیرفعال شد.",
  "User deleted.": "کاربر حذف شد.",
  "No support tickets": "تیکت پشتیبانی نیست",
  "User tickets will appear here.": "تیکت‌های کاربران اینجا نمایش داده می‌شوند.",
  "Demo payment settings": "تنظیمات پرداخت نمایشی",
  "Shown on the display-only payment page after a request is approved. No real transaction happens.":
    "پس از تأیید درخواست، در صفحه پرداخت نمایشی نشان داده می‌شود. تراکنش واقعی انجام نمی‌شود.",
  "Loading payment settings…": "در حال بارگذاری تنظیمات پرداخت…",
  "Save payment settings": "ذخیره تنظیمات پرداخت",
  "Payment settings updated.": "تنظیمات پرداخت به‌روزرسانی شد.",
  "Assign owner": "تخصیص مالک",
  "e.g. Dena Plus Turbo": "مثلاً دنا پلاس توربو",
  "e.g. Iran Khodro": "مثلاً ایران‌خودرو",
  "Me (admin)": "خودم (مدیر)",
  "no phone": "بدون تلفن",
  "since {date}": "از {date}",
  "No owner": "بدون مالک",
  // backend errors / messages (translated when shown)
  "Cannot reach the server. Is the backend running?":
    "ارتباط با سرور برقرار نشد. آیا بک‌اند در حال اجراست؟",
  "The numeric filter is not valid.": "فیلتر عددی معتبر نیست.",
  "The requested car was not found.": "خودروی درخواستی پیدا نشد.",
  "The selected role is not valid.": "نقش انتخاب‌شده معتبر نیست.",
  "Please enter the full name.": "لطفاً نام و نام خانوادگی را وارد کنید.",
  "The username must be at least 3 characters and contain no spaces.":
    "نام کاربری باید دست‌کم ۳ نویسه و بدون فاصله باشد.",
  "The password must be at least 6 characters.":
    "رمز عبور باید دست‌کم ۶ نویسه باشد.",
  "This username is already registered.": "این نام کاربری قبلاً ثبت شده است.",
  "The username or password is incorrect.": "نام کاربری یا رمز عبور نادرست است.",
  "Your account has been deactivated; please contact support.":
    "حساب شما غیرفعال شده است؛ لطفاً با پشتیبانی تماس بگیرید.",
  "The current password is incorrect.": "رمز عبور فعلی نادرست است.",
  "The new password must be at least 6 characters.":
    "رمز عبور جدید باید دست‌کم ۶ نویسه باشد.",
  "The system admin cannot create rental requests; please sign in with a renter account.":
    "مدیر سیستم نمی‌تواند درخواست اجاره ثبت کند؛ لطفاً با حساب اجاره‌کننده وارد شوید.",
  "Please select a valid car.": "لطفاً یک خودروی معتبر انتخاب کنید.",
  "Please enter the number of days or an end date.":
    "لطفاً تعداد روزها یا تاریخ پایان را وارد کنید.",
  "The start date cannot be in the past.": "تاریخ شروع نمی‌تواند در گذشته باشد.",
  "The rental period must be between 1 and 365 days.":
    "بازه اجاره باید بین ۱ تا ۳۶۵ روز باشد.",
  "This car is not currently available for rent.":
    "این خودرو در حال حاضر برای اجاره در دسترس نیست.",
  "You cannot rent your own car.": "نمی‌توانید خودروی خودتان را اجاره کنید.",
  "This car already has a request or active rental for the selected period.":
    "این خودرو برای بازه انتخاب‌شده درخواست یا اجاره فعال دارد.",
  "Rental request not found.": "درخواست اجاره پیدا نشد.",
  "Access to this request is not allowed.": "دسترسی به این درخواست مجاز نیست.",
  "Only the car owner or an admin can approve this request.":
    "فقط مالک خودرو یا مدیر می‌تواند این درخواست را تأیید کند.",
  "This request cannot be approved in its current status.":
    "این درخواست در وضعیت فعلی قابل تأیید نیست.",
  "Only the car owner or an admin can reject this request.":
    "فقط مالک خودرو یا مدیر می‌تواند این درخواست را رد کند.",
  "This request cannot be rejected.": "این درخواست قابل رد کردن نیست.",
  "The request has not been approved yet.": "درخواست هنوز تأیید نشده است.",
  "This rental cannot be paid for in its current status.":
    "این اجاره در وضعیت فعلی قابل پرداخت نیست.",
  "An active or completed rental cannot be cancelled.":
    "اجاره فعال یا تکمیل‌شده قابل لغو نیست.",
  "Access to this rental is not allowed.": "دسترسی به این اجاره مجاز نیست.",
  "Only an active rental can be returned.": "فقط اجاره فعال قابل برگشت است.",
  "The role is not valid.": "نقش معتبر نیست.",
  "User not found.": "کاربر پیدا نشد.",
  "You cannot change the role or active status of your own account.":
    "نمی‌توانید نقش یا وضعیت فعال بودن حساب خودتان را تغییر دهید.",
  "The system must have at least one active admin.":
    "سیستم باید دست‌کم یک مدیر فعال داشته باشد.",
  "You cannot delete your own account.": "نمی‌توانید حساب خودتان را حذف کنید.",
  "An admin account cannot be deleted; change its role first.":
    "حساب مدیر قابل حذف نیست؛ ابتدا نقش آن را تغییر دهید.",
  "The owner ID is not valid.": "شناسه مالک معتبر نیست.",
  "A car with an active rental cannot be made available until it is returned.":
    "خودروی دارای اجاره فعال تا زمان برگشت نمی‌تواند در دسترس شود.",
  "Please specify the car availability.": "لطفاً وضعیت در دسترس بودن خودرو را مشخص کنید.",
  "A car with rental history cannot be deleted; deactivate it instead.":
    "خودروی دارای سابقه اجاره حذف نمی‌شود؛ آن را غیرفعال کنید.",
  "The ticket status is not valid.": "وضعیت تیکت معتبر نیست.",
  "Please enter a reply.": "لطفاً پاسخ را وارد کنید.",
  "Please enter all demo payment details.":
    "لطفاً همه جزئیات پرداخت نمایشی را وارد کنید.",
  "Car not found or it does not belong to you.":
    "خودرو پیدا نشد یا متعلق به شما نیست.",
  "Notification not found.": "اعلان پیدا نشد.",
  "Please enter a complete ticket subject.": "لطفاً موضوع کامل تیکت را وارد کنید.",
  "Please enter a support message.": "لطفاً پیام پشتیبانی را وارد کنید.",
  "Access to this ticket is not allowed.": "دسترسی به این تیکت مجاز نیست.",
  "Only an admin can mark a ticket as answered.":
    "فقط مدیر می‌تواند تیکت را پاسخ‌داده‌شده علامت بزند.",
  "The requested route was not found.": "مسیر درخواستی پیدا نشد.",
  "The request method is not allowed for this route.":
    "روش درخواست برای این مسیر مجاز نیست.",
  "Please sign in to continue.": "لطفاً برای ادامه وارد شوید.",
  "Access to the admin panel is not allowed.": "دسترسی به پنل مدیر مجاز نیست.",
  "Access to the owner panel is not allowed.": "دسترسی به پنل مالک مجاز نیست.",
};

// ------------------------------------------------------- seed data mapping
const DATA_FA = {
  // cars
  "Peugeot 207 Automatic": "پژو ۲۰۷ اتوماتیک",
  "Dena Plus Turbo": "دنا پلاس توربو",
  "Shahin G": "شاهین G",
  "Tara Automatic": "تارا اتوماتیک",
  "Hyundai Tucson": "هیوندای توسان",
  "Volvo EX30": "ولوو EX30",
  "Toyota Corolla": "تویوتا کرولا",
  "BMW 320i": "بی‌ام‌و 320i",
  // brands
  "Peugeot": "پژو",
  "Iran Khodro": "ایران‌خودرو",
  "Saipa": "سایپا",
  "Hyundai": "هیوندای",
  "Volvo": "ولوو",
  "Toyota": "تویوتا",
  "BMW": "بی‌ام‌و",
  // categories / gearbox / fuel (also in FA, repeated for display())
  "Sedan": "سدان", "Hatchback": "هاچ‌بک", "SUV": "شاسی‌بلند",
  "Electric SUV": "شاسی‌بلند برقی", "Luxury Sedan": "سدان لوکس", "Coupe": "کوپه",
  "Automatic": "اتوماتیک", "Manual": "دنده‌ای",
  "Petrol": "بنزین", "Diesel": "دیزل", "Electric": "برقی", "Hybrid": "هیبریدی",
  // locations
  "Tehran": "تهران", "Tabriz": "تبریز", "Karaj": "کرج", "Mashhad": "مشهد",
  "Isfahan": "اصفهان", "Shiraz": "شیراز",
  // demo users
  "System Admin": "مدیر سیستم",
  "Demo Owner": "مالک نمونه",
  "Demo Renter": "اجاره‌کننده نمونه",
  // payment settings
  "Car Rental Demo Account": "حساب نمایشی اجاره خودرو",
  "Car Rental System": "سامانه اجاره خودرو",
  "Demo Bank": "بانک نمونه",
  "Demo only: this payment page is for display purposes and no real transaction will be made.":
    "فقط نمایشی: این صفحه پرداخت برای نمایش است و تراکنش واقعی انجام نمی‌شود.",
  // features
  "Cruise control": "کروز کنترل",
  "rear camera": "دوربین عقب",
  "Rear camera": "دوربین عقب",
  "display": "نمایشگر",
  "Display": "نمایشگر",
  "parking sensors": "سنسور پارک",
  "Sunroof": "سانروف",
  "power seats": "صندلی برقی",
  "cruise control": "کروز کنترل",
  "Panoramic roof": "سقف پانوراما",
  "heated seats": "صندلی گرم‌کن",
  "360-degree camera": "دوربین ۳۶۰ درجه",
  "sport mode": "حالت اسپرت",
  "electric steering": "فرمان برقی",
  "keyless start": "استارت بدون کلید",
  "driver assistance": "دستیار راننده",
  "fast charging": "شارژ سریع",
  "Blind-spot monitoring": "پایش نقطه کور",
  "adaptive cruise control": "کروز کنترل تطبیقی",
  "Leather seats": "صندلی چرم",
  "ambient lighting": "نورپردازی داخلی",
  "sport plus mode": "حالت اسپرت پلاس",
  // descriptions
  "Ideal for city and intercity trips, with economical fuel use and a smooth drive.":
    "مناسب سفرهای شهری و بین‌شهری، با مصرف سوخت اقتصادی و رانندگی نرم.",
  "A spacious cabin with full comfort features, well suited to families.":
    "کابین جادار با امکانات رفاهی کامل، مناسب خانواده‌ها.",
  "A comfortable and dependable SUV for long trips and mountain roads.":
    "شاسی‌بلندی راحت و مطمئن برای سفرهای طولانی و جاده‌های کوهستانی.",
  "An economical choice for daily use and short trips.":
    "انتخابی اقتصادی برای استفاده روزانه و سفرهای کوتاه.",
  "A comfortable automatic sedan with a quiet cabin for everyday driving.":
    "سدان اتوماتیک راحت با کابین آرام برای رانندگی روزانه.",
  "A fully electric compact SUV with quick acceleration and modern safety features.":
    "شاسی‌بلند جمع‌وجور کاملاً برقی با شتاب سریع و امکانات ایمنی مدرن.",
  "High build quality, economical fuel use, and a smooth ride.":
    "کیفیت ساخت بالا، مصرف سوخت اقتصادی و سواری نرم.",
  "A luxury sport driving experience for special occasions.":
    "تجربه رانندگی لوکس و اسپرت برای مناسبت‌های خاص.",
  // seeded support ticket
  "Question about car return time": "پرسش درباره زمان برگشت خودرو",
  "Hello, by what time should I return the car?":
    "سلام، خودرو را تا چه ساعتی باید برگردانم؟",
  "Hello, please return the car by the end of the final rental day; a daily late fee will apply if it is returned late.":
    "سلام، لطفاً خودرو را تا پایان آخرین روز اجاره برگردانید؛ در صورت تأخیر، جریمه روزانه اعمال می‌شود.",
  // notification titles
  "New user": "کاربر جدید",
  "New rental request": "درخواست اجاره جدید",
  "Rental request approved": "درخواست اجاره تأیید شد",
  "Rental request rejected": "درخواست اجاره رد شد",
  "Rental activated": "اجاره فعال شد",
  "Rental request cancelled": "درخواست اجاره لغو شد",
  "Car returned": "خودرو برگشت داده شد",
  "Car return recorded": "برگشت خودرو ثبت شد",
  "Late car return": "تأخیر در برگشت خودرو",
  "Rental ending soon": "پایان اجاره نزدیک است",
  "Account status changed": "وضعیت حساب تغییر کرد",
  "A new car was registered for you": "خودروی جدیدی برای شما ثبت شد",
  "New owner car": "خودروی جدید مالک",
  "Support reply": "پاسخ پشتیبانی",
  "New support message": "پیام پشتیبانی جدید",
  "New support ticket": "تیکت پشتیبانی جدید",
  "Your account role or active status was updated by the system admin.":
    "نقش یا وضعیت فعال بودن حساب شما توسط مدیر سیستم به‌روزرسانی شد.",
};

// Localize a single display value (seed data); unknown/user data passes through.
export function display(value) {
  if (value == null) return value;
  const s = String(value);
  if (!isFa()) return s;
  return DATA_FA[s] ?? FA[s] ?? s;
}

export function displayFeatures(features) {
  if (!features) return [];
  return String(features).split(",").map((f) => display(f.trim())).filter(Boolean);
}

// Return a copy of a car with localized display fields (raw values stay in
// the original object for forms/API calls).
export function localizeCar(car) {
  if (!car || !isFa()) return car;
  return {
    ...car,
    name: display(car.name),
    brand: display(car.brand),
    category: display(car.category),
    transmission: display(car.transmission),
    fuel: display(car.fuel),
    location: display(car.location),
    description: display(car.description),
    owner_name: car.owner_name ? display(car.owner_name) : car.owner_name,
  };
}

// ------------------------------------------------------------ translation
function fill(template, vars) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] === undefined ? `{${k}}` : String(vars[k]));
}

export function t(source, vars) {
  if (!isFa()) return fill(source, vars);
  const translated = FA[source] ?? DATA_FA[source] ?? source;
  return digits(fill(translated, vars));
}

// Translate a free-form message coming from the API (errors, notifications).
// Known patterns are localized; anything else (user-entered text) is kept.
export function translateText(text) {
  if (!text || !isFa()) return text;
  const s = String(text);
  if (FA[s]) return digits(FA[s]);
  if (DATA_FA[s]) return digits(DATA_FA[s]);

  const car = (name) => display(name.trim());
  let m;
  if ((m = s.match(/^The rental of (.+) ends on (\d{4}-\d{2}-\d{2})\.$/)))
    return `اجاره ${car(m[1])} در تاریخ ${fmtDate(m[2])} به پایان می‌رسد.`;
  if ((m = s.match(/^The rental of (.+) is (\d+) day\(s\) late and the current penalty is ([\d,]+) Toman\.$/)))
    return `اجاره ${car(m[1])} ${digits(m[2])} روز تأخیر دارد و جریمه فعلی ${money(m[3].replace(/,/g, ""))} است.`;
  if ((m = s.match(/^A rental request for (.+) for (\d+) day\(s\), from (\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2}), was submitted\.$/)))
    return `درخواست اجاره ${car(m[1])} برای ${digits(m[2])} روز، از ${fmtDate(m[3])} تا ${fmtDate(m[4])}، ثبت شد.`;
  if ((m = s.match(/^Your rental request for (.+) was approved; complete the demo payment to activate the rental\.$/)))
    return `درخواست اجاره شما برای ${car(m[1])} تأیید شد؛ برای فعال شدن اجاره، پرداخت نمایشی را تکمیل کنید.`;
  if ((m = s.match(/^Your rental request for (.+) was rejected\.$/)))
    return `درخواست اجاره شما برای ${car(m[1])} رد شد.`;
  if ((m = s.match(/^The demo payment for (.+) was recorded and the rental is now active\.$/)))
    return `پرداخت نمایشی ${car(m[1])} ثبت شد و اجاره اکنون فعال است.`;
  if ((m = s.match(/^The rental request for (.+) was cancelled by the renter\.$/)))
    return `درخواست اجاره ${car(m[1])} توسط اجاره‌کننده لغو شد.`;
  if ((m = s.match(/^The (.+) was returned\.(?: A delay of (\d+) day\(s\) and a penalty of ([\d,]+) Toman were recorded\.)?$/)))
    return `${car(m[1])} برگشت داده شد.` +
      (m[2] ? ` تأخیر ${digits(m[2])} روزه و جریمه ${money(m[3].replace(/,/g, ""))} ثبت شد.` : "");
  if ((m = s.match(/^(.+) registered as an (owner|renter)\.$/)))
    return `${display(m[1])} به‌عنوان ${m[2] === "owner" ? "مالک" : "اجاره‌کننده"} ثبت‌نام کرد.`;
  if ((m = s.match(/^The system admin registered the (.+) for you\.$/)))
    return `مدیر سیستم ${car(m[1])} را برای شما ثبت کرد.`;
  if ((m = s.match(/^(.+) registered the (.+)\.$/)))
    return `${display(m[1])} ${car(m[2])} را ثبت کرد.`;
  if ((m = s.match(/^A new reply was added to ticket '(.+)'\.$/)))
    return `پاسخ جدیدی به تیکت «${display(m[1])}» اضافه شد.`;
  if ((m = s.match(/^A new message was added to ticket '(.+)'\.$/)))
    return `پیام جدیدی به تیکت «${display(m[1])}» اضافه شد.`;
  if ((m = s.match(/^(.+) created ticket '(.+)'\.$/)))
    return `${display(m[1])} تیکت «${display(m[2])}» را ساخت.`;
  if ((m = s.match(/^Request failed \((\d+)\)$/)))
    return `درخواست ناموفق بود (${digits(m[1])})`;
  return s;
}

export const STATUS_LABELS_EN = {
  pending_approval: "Pending approval",
  pending_payment: "Pending payment",
  active: "Active",
  returned: "Returned",
  rejected: "Rejected",
  cancelled: "Cancelled",
  open: "Open",
  answered: "Answered",
  closed: "Closed",
};

export function statusLabel(status) {
  const en = STATUS_LABELS_EN[status] || status;
  return t(en);
}

export function roleLabel(role) {
  const en = { admin: "Admin role", owner: "Car owner", user: "Renter" }[role] || role;
  // English UI historically shows "Admin" for the admin role.
  if (!isFa() && role === "admin") return "Admin";
  return t(en);
}
