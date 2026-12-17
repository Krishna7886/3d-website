/**
 * ==========================================================================
 * SRI DAKSHIN TIFFINS — SHARED AUTH, GOOGLE SHEETS SYNC & NOTIFICATIONS
 * Shared across index.html (Storefront), customer.html (Customer Portal),
 * and owner.html (Owner Kitchen & Global Price Studio).
 * ==========================================================================
 */
(function (global) {
  "use strict";

  const KEYS = {
    CFG: "dakshin_tiffin_owner_preview_v1",
    ORDERS: "dakshin_tiffin_orders_v1",
    ACCOUNTS: "dakshin_tiffin_accounts_v2",
    CUSTOMER_SESSION: "dakshin_tiffin_customer_session_v2",
    OWNER_SESSION: "dakshin_tiffin_owner_session_v2",
    WEBAPP_URL: "dakshin_tiffin_gsheet_webapp_url_v1"
  };

  const DEFAULT_ORDERS = [
    {
      id: "SDT-1042",
      createdAt: "2026-12-17 08:15",
      customerName: "Ananya R.",
      phone: "9876501234",
      customerEmail: "ananya@example.com",
      orderType: "Home Delivery",
      address: "18 Luz Church Road, Malleswaram",
      landmark: "Near Temple Gate",
      preferredTime: "As soon as possible (25-35 mins)",
      items: "Masala Dosa x 2, Madras Filter Coffee x 2",
      subtotal: 170,
      delivery: 20,
      total: 190,
      status: "On the Way",
      instructions: "Extra coconut chutney"
    },
    {
      id: "SDT-1041",
      createdAt: "2026-12-17 07:50",
      customerName: "Vikram K.",
      phone: "9840112233",
      customerEmail: "vikram@example.com",
      orderType: "Home Delivery",
      address: "7 Temple Road, Bengaluru",
      landmark: "Opp. Park",
      preferredTime: "Morning (7:30 AM - 9:00 AM)",
      items: "Family Breakfast Feast x 1",
      subtotal: 225,
      delivery: 20,
      total: 245,
      status: "Delivered",
      instructions: "Less spicy sambar"
    },
    {
      id: "SDT-1040",
      createdAt: "2026-12-17 07:25",
      customerName: "Sneha P.",
      phone: "9940223344",
      customerEmail: "sneha@example.com",
      orderType: "Takeaway",
      address: "Counter Pickup",
      landmark: "-",
      preferredTime: "As soon as possible (25-35 mins)",
      items: "Ghee Ven Pongal x 1, Medu Vada (2 Pcs) x 1",
      subtotal: 85,
      delivery: 0,
      total: 85,
      status: "Ordered",
      instructions: "None"
    }
  ];

  const DEFAULT_ACCOUNTS = [
    {
      role: "customer",
      name: "Ananya R.",
      phone: "9876501234",
      email: "ananya@example.com",
      password: "User@1234",
      address: "18 Luz Church Road, Malleswaram"
    },
    {
      role: "owner",
      name: "Kitchen & Price Manager",
      phone: "919876543210",
      email: "owner@sridakshin.in",
      password: "Admin@1234",
      address: "42 Temple Road, Malleswaram, Bengaluru 560003"
    }
  ];

  const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("dakshin_tiffin_sync") : null;

  function normDigits(v) {
    return String(v || "").replace(/\D/g, "");
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function getBaseConfig() {
    return global.TIFFIN_CONFIG ? clone(global.TIFFIN_CONFIG) : { restaurant: {}, categories: [], menuItems: [], combos: [], gallery: [], reviews: [], googleSheets: {} };
  }

  function loadEffectiveConfig() {
    const base = getBaseConfig();
    try {
      const raw = localStorage.getItem(KEYS.CFG);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return {
        ...base,
        ...parsed,
        restaurant: { ...base.restaurant, ...(parsed.restaurant || {}) },
        googleSheets: { ...(base.googleSheets || {}), ...(parsed.googleSheets || {}) },
        menuItems: Array.isArray(parsed.menuItems) ? parsed.menuItems : base.menuItems,
        combos: Array.isArray(parsed.combos) ? parsed.combos : base.combos
      };
    } catch (_) {
      return base;
    }
  }

  function saveEffectiveConfig(cfg) {
    try {
      localStorage.setItem(KEYS.CFG, JSON.stringify(cfg));
      if (channel) channel.postMessage({ type: "config_updated" });
    } catch (_) {
      // ignore
    }
  }

  function getWebAppUrl() {
    try {
      const override = localStorage.getItem(KEYS.WEBAPP_URL);
      if (override && override.trim()) return override.trim();
    } catch (_) {
      // ignore
    }
    const cfg = loadEffectiveConfig();
    return (cfg.googleSheets && cfg.googleSheets.webAppUrl ? cfg.googleSheets.webAppUrl : "").trim();
  }

  function setWebAppUrl(url) {
    const clean = String(url || "").trim();
    try {
      if (clean) localStorage.setItem(KEYS.WEBAPP_URL, clean);
      else localStorage.removeItem(KEYS.WEBAPP_URL);
    } catch (_) {
      // ignore
    }
    const cfg = loadEffectiveConfig();
    if (!cfg.googleSheets) cfg.googleSheets = {};
    cfg.googleSheets.webAppUrl = clean;
    saveEffectiveConfig(cfg);
  }

  function loadOrders() {
    try {
      const raw = localStorage.getItem(KEYS.ORDERS);
      if (!raw) {
        localStorage.setItem(KEYS.ORDERS, JSON.stringify(DEFAULT_ORDERS));
        return clone(DEFAULT_ORDERS);
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : clone(DEFAULT_ORDERS);
    } catch (_) {
      return clone(DEFAULT_ORDERS);
    }
  }

  function saveOrders(orders) {
    try {
      localStorage.setItem(KEYS.ORDERS, JSON.stringify(orders));
      if (channel) channel.postMessage({ type: "orders_updated" });
    } catch (_) {
      // ignore
    }
  }

  function loadAccounts() {
    try {
      const raw = localStorage.getItem(KEYS.ACCOUNTS);
      if (!raw) {
        localStorage.setItem(KEYS.ACCOUNTS, JSON.stringify(DEFAULT_ACCOUNTS));
        return clone(DEFAULT_ACCOUNTS);
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : clone(DEFAULT_ACCOUNTS);
    } catch (_) {
      return clone(DEFAULT_ACCOUNTS);
    }
  }

  function saveAccounts(accounts) {
    try {
      localStorage.setItem(KEYS.ACCOUNTS, JSON.stringify(accounts));
    } catch (_) {
      // ignore
    }
  }

  function getSession(role) {
    const k = role === "owner" ? KEYS.OWNER_SESSION : KEYS.CUSTOMER_SESSION;
    try {
      const raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function setSession(role, user) {
    const k = role === "owner" ? KEYS.OWNER_SESSION : KEYS.CUSTOMER_SESSION;
    try {
      if (user) localStorage.setItem(k, JSON.stringify(user));
      else localStorage.removeItem(k);
      if (channel) channel.postMessage({ type: "session_updated", role });
    } catch (_) {
      // ignore
    }
  }

  async function postSheet(payload) {
    const url = getWebAppUrl();
    if (!url) return { ok: false, offline: true, error: "No Google Apps Script Web App URL connected." };
    try {
      const res = await fetch(url, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
      const text = await res.text();
      return JSON.parse(text);
    } catch (err) {
      return { ok: false, offline: true, error: String(err) };
    }
  }

  async function syncFromSheet() {
    const url = getWebAppUrl();
    if (!url) return { ok: false, offline: true };
    try {
      const sep = url.includes("?") ? "&" : "?";
      const res = await fetch(`${url}${sep}action=getAll&t=${Date.now()}`, { redirect: "follow" });
      const data = await res.json();
      if (!data || !data.ok) return { ok: false, error: (data && data.error) || "Invalid sheet response" };

      if (Array.isArray(data.orders)) {
        saveOrders(data.orders);
      }

      const cfg = loadEffectiveConfig();
      let cfgChanged = false;
      if (data.prices || data.availability) {
        [...cfg.menuItems, ...cfg.combos].forEach((entry) => {
          if (data.prices && typeof data.prices[entry.id] === "number" && data.prices[entry.id] > 0) {
            if ("price" in entry) entry.price = data.prices[entry.id];
            if ("offerPrice" in entry) entry.offerPrice = data.prices[entry.id];
            cfgChanged = true;
          }
          if (data.availability && typeof data.availability[entry.id] === "boolean" && "available" in entry) {
            entry.available = data.availability[entry.id];
            cfgChanged = true;
          }
        });
      }
      if (data.storeConfig) {
        Object.keys(data.storeConfig).forEach((k) => {
          if (k === "deliveryCharge" || k === "freeDeliveryAbove") {
            cfg.restaurant[k] = Number(data.storeConfig[k]) || 0;
          } else if (data.storeConfig[k] !== "") {
            cfg.restaurant[k] = data.storeConfig[k];
          }
          cfgChanged = true;
        });
      }
      if (cfgChanged) saveEffectiveConfig(cfg);
      return { ok: true, data };
    } catch (err) {
      return { ok: false, offline: true, error: String(err) };
    }
  }

  // Strict Single-Account Auth (1 unique login per email/phone + password verification)
  async function loginAccount(role, identifier, password) {
    const idRaw = String(identifier || "").trim().toLowerCase();
    const idDigits = normDigits(idRaw);
    const pass = String(password || "");
    if (!idRaw || !pass) return { ok: false, error: "Please enter both login ID and password." };

    // Try live Google Sheet verification first if connected
    const remote = await postSheet({ action: "login", role, identifier: idRaw, password: pass });
    if (!remote.offline) {
      if (remote.ok && remote.user) {
        setSession(role, remote.user);
      }
      return remote;
    }

    // Local verification fallback (strict single account + password check)
    const accounts = loadAccounts();
    const matched = accounts.find((a) => {
      if (a.role !== role) return false;
      const eMatch = a.email && a.email.toLowerCase() === idRaw;
      const pMatch = idDigits && normDigits(a.phone) === idDigits;
      return eMatch || pMatch;
    });

    if (!matched) {
      return {
        ok: false,
        error: role === "owner"
          ? "Owner account not found. Use owner@sridakshin.in"
          : "No account found for this phone or email. Please create an account first."
      };
    }
    if (matched.password !== pass) {
      return { ok: false, error: "Incorrect password. Please try again." };
    }

    const user = {
      role: matched.role,
      name: matched.name,
      phone: matched.phone,
      email: matched.email,
      address: matched.address || ""
    };
    setSession(role, user);
    return { ok: true, user };
  }

  async function registerCustomer({ name, phone, email, password, address }) {
    const cleanName = String(name || "").trim();
    const cleanPhone = String(phone || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const pass = String(password || "");
    const cleanAddr = String(address || "").trim();
    const phoneDigits = normDigits(cleanPhone);

    if (cleanName.length < 2) return { ok: false, error: "Please enter your full name." };
    if (phoneDigits.length < 10) return { ok: false, error: "Please enter a valid 10-digit mobile number." };
    if (!cleanEmail.includes("@")) return { ok: false, error: "Please enter a valid email address." };
    if (pass.length < 4) return { ok: false, error: "Password must be at least 4 characters." };

    const accounts = loadAccounts();
    const duplicate = accounts.find((a) => {
      const samePhone = phoneDigits && normDigits(a.phone) === phoneDigits;
      const sameEmail = cleanEmail && a.email && a.email.toLowerCase() === cleanEmail;
      return samePhone || sameEmail;
    });
    if (duplicate) {
      return { ok: false, error: "An account already exists with this mobile number or email. Each user can have only one login — please sign in." };
    }

    const remote = await postSheet({
      action: "register",
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      password: pass,
      address: cleanAddr
    });
    if (!remote.offline && !remote.ok) {
      return remote;
    }

    const newAcc = {
      role: "customer",
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      password: pass,
      address: cleanAddr
    };
    accounts.push(newAcc);
    saveAccounts(accounts);

    const user = { role: "customer", name: cleanName, phone: cleanPhone, email: cleanEmail, address: cleanAddr };
    setSession("customer", user);
    return { ok: true, user, syncedToSheet: !remote.offline && remote.ok };
  }

  async function recordOrder(order, notifyEmail) {
    const orders = loadOrders();
    orders.unshift(order);
    saveOrders(orders);
    const remote = await postSheet({ action: "createOrder", order, notifyEmail: !!notifyEmail });
    return { order, syncedToSheet: !remote.offline && remote.ok, emailSent: !!remote.emailSent };
  }

  async function updateOrderStatus(orderId, status, notifyEmail) {
    const orders = loadOrders();
    const target = orders.find((o) => o.id === orderId);
    if (target) {
      target.status = status;
      saveOrders(orders);
    }
    const remote = await postSheet({ action: "updateStatus", orderId, status, notifyEmail: !!notifyEmail });
    return { order: target, syncedToSheet: !remote.offline && remote.ok, emailSent: !!remote.emailSent };
  }

  function buildStatusWhatsAppUrl(order) {
    const cfg = loadEffectiveConfig();
    const rName = (cfg.restaurant && cfg.restaurant.name) || "Sri Dakshin Tiffins";
    let digits = normDigits(order.phone);
    if (digits.length === 10) digits = "91" + digits;
    const text = [
      `Namaskara ${order.customerName}!`,
      `Order Update from *${rName}*`,
      `Order ID: *${order.id}*`,
      `Status: *${String(order.status || "Ordered").toUpperCase()}*`,
      `Items: ${order.items}`,
      `Total: Rs. ${order.total}`,
      `Type: ${order.orderType} (${order.address})`,
      `Thank you for ordering with us!`
    ].join("\n");
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }

  function buildStatusMailtoUrl(order) {
    const cfg = loadEffectiveConfig();
    const rName = (cfg.restaurant && cfg.restaurant.name) || "Sri Dakshin Tiffins";
    const to = encodeURIComponent(order.customerEmail || "");
    const subject = encodeURIComponent(`Order ${order.id} Status: ${order.status} — ${rName}`);
    const body = encodeURIComponent([
      `Namaskara ${order.customerName},`,
      "",
      `Your order ${order.id} status is now: ${String(order.status || "Ordered").toUpperCase()}`,
      `Items: ${order.items}`,
      `Order Type: ${order.orderType}`,
      `Address: ${order.address}`,
      `Grand Total: Rs. ${order.total}`,
      "",
      `Warm regards,`,
      rName
    ].join("\n"));
    return `mailto:${to}?subject=${subject}&body=${body}`;
  }

  global.DAKSHIN_SYNC = {
    KEYS,
    channel,
    normDigits,
    loadEffectiveConfig,
    saveEffectiveConfig,
    getWebAppUrl,
    setWebAppUrl,
    loadOrders,
    saveOrders,
    loadAccounts,
    saveAccounts,
    getSession,
    setSession,
    postSheet,
    syncFromSheet,
    loginAccount,
    registerCustomer,
    recordOrder,
    updateOrderStatus,
    buildStatusWhatsAppUrl,
    buildStatusMailtoUrl
  };
})(window);
