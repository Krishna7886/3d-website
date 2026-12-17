/**
 * Google Apps Script Web App for Sri Dakshin Tiffins
 * Bound to Spreadsheet ID: 1klyu-iix7I-0Q5KKAkAGe1zPD6aQ75YGk4FFIdGa8RE
 *
 * Tabs:
 * - Orders (A:O)
 * - MenuPrices (A:F)
 * - Accounts (A:F)
 * - StoreConfig (A:B)
 *
 * Deploy steps:
 * 1. Open https://docs.google.com/spreadsheets/d/1klyu-iix7I-0Q5KKAkAGe1zPD6aQ75YGk4FFIdGa8RE/edit
 * 2. Extensions -> Apps Script -> paste this entire file -> Save
 * 3. Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone
 * 4. Copy the Web App URL into Owner Portal -> Google Sheet & Store (or config.js)
 */

const SPREADSHEET_ID = "1klyu-iix7I-0Q5KKAkAGe1zPD6aQ75YGk4FFIdGa8RE";

function getBook_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function normDigits_(v) {
  return String(v || "").replace(/\D/g, "");
}

function readOrders_(book) {
  const sheet = book.getSheetByName("Orders");
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  return values.slice(1).filter(r => r[0]).map(r => ({
    id: String(r[0]),
    createdAt: String(r[1]),
    customerName: String(r[2]),
    phone: String(r[3]),
    orderType: String(r[4]),
    address: String(r[5]),
    landmark: String(r[6]),
    preferredTime: String(r[7]),
    items: String(r[8]),
    subtotal: Number(r[9]) || 0,
    delivery: Number(r[10]) || 0,
    total: Number(r[11]) || 0,
    status: String(r[12]) || "Ordered",
    instructions: String(r[13] || "None"),
    customerEmail: String(r[14] || "")
  })).reverse();
}

function readMenuPrices_(book) {
  const sheet = book.getSheetByName("MenuPrices");
  const values = sheet.getDataRange().getValues();
  const prices = {};
  const availability = {};
  for (let i = 1; i < values.length; i++) {
    const id = String(values[i][0] || "").trim();
    if (!id) continue;
    prices[id] = Number(values[i][3]) || 0;
    availability[id] = String(values[i][4]).toUpperCase() !== "FALSE";
  }
  return { prices, availability };
}

function readStoreConfig_(book) {
  const sheet = book.getSheetByName("StoreConfig");
  if (!sheet) return {};
  const values = sheet.getDataRange().getValues();
  const cfg = {};
  for (let i = 1; i < values.length; i++) {
    const k = String(values[i][0] || "").trim();
    if (k) cfg[k] = String(values[i][1] ?? "");
  }
  return cfg;
}

function readAccountsSafe_(book) {
  const sheet = book.getSheetByName("Accounts");
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  return values.slice(1).filter(r => r[0]).map(r => ({
    role: String(r[0]),
    name: String(r[1]),
    phone: String(r[2]),
    email: String(r[3]),
    address: String(r[5] || "")
  }));
}

function sendStatusEmail_(toEmail, order, statusText) {
  if (!toEmail || toEmail.indexOf("@") === -1) return false;
  try {
    const subject = "Order " + order.id + " Status: " + statusText + " — Sri Dakshin Tiffins";
    const body =
      "Namaskara " + order.customerName + ",\n\n" +
      "Your order (" + order.id + ") status is now: " + statusText.toUpperCase() + "\n\n" +
      "Order Type: " + order.orderType + "\n" +
      "Items: " + order.items + "\n" +
      "Total: Rs. " + order.total + "\n" +
      "Address: " + order.address + "\n\n" +
      "Thank you for ordering from Sri Dakshin Tiffins!";
    MailApp.sendEmail(toEmail, subject, body);
    return true;
  } catch (_) {
    return false;
  }
}

function doGet(e) {
  try {
    const book = getBook_();
    const action = (e && e.parameter && e.parameter.action) || "getAll";
    if (action === "ping") {
      return jsonOut_({ ok: true, sheetTitle: book.getName(), spreadsheetId: SPREADSHEET_ID });
    }
    if (action === "getOrders") {
      return jsonOut_({ ok: true, orders: readOrders_(book) });
    }
    if (action === "getPrices") {
      return jsonOut_({ ok: true, ...readMenuPrices_(book), storeConfig: readStoreConfig_(book) });
    }
    return jsonOut_({
      ok: true,
      orders: readOrders_(book),
      ...readMenuPrices_(book),
      storeConfig: readStoreConfig_(book),
      accounts: readAccountsSafe_(book)
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const book = getBook_();
    const action = body.action;

    if (action === "login") {
      const sheet = book.getSheetByName("Accounts");
      const rows = sheet.getDataRange().getValues();
      const role = String(body.role || "customer").toLowerCase();
      const idRaw = String(body.identifier || "").trim().toLowerCase();
      const idDigits = normDigits_(idRaw);
      const pass = String(body.password || "");

      for (let i = 1; i < rows.length; i++) {
        const rRole = String(rows[i][0] || "").trim().toLowerCase();
        if (rRole !== role) continue;
        const rPhone = String(rows[i][2] || "").trim();
        const rEmail = String(rows[i][3] || "").trim().toLowerCase();
        const rPass = String(rows[i][4] || "");
        const matchId = (rEmail && rEmail === idRaw) || (idDigits && normDigits_(rPhone) === idDigits);
        if (matchId) {
          if (rPass !== pass) {
            return jsonOut_({ ok: false, error: "Incorrect password for this account." });
          }
          return jsonOut_({
            ok: true,
            user: {
              role: rRole,
              name: String(rows[i][1]),
              phone: rPhone,
              email: rEmail,
              address: String(rows[i][5] || "")
            }
          });
        }
      }
      return jsonOut_({ ok: false, error: "Account not found. Please check your login ID or register." });
    }

    if (action === "register") {
      const sheet = book.getSheetByName("Accounts");
      const rows = sheet.getDataRange().getValues();
      const name = String(body.name || "").trim();
      const phone = String(body.phone || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const pass = String(body.password || "");
      const address = String(body.address || "").trim();
      const phoneDigits = normDigits_(phone);

      if (!name || (!phoneDigits && !email) || pass.length < 4) {
        return jsonOut_({ ok: false, error: "Name, phone/email, and password (4+ chars) are required." });
      }

      for (let i = 1; i < rows.length; i++) {
        const rPhone = normDigits_(rows[i][2]);
        const rEmail = String(rows[i][3] || "").trim().toLowerCase();
        if ((phoneDigits && rPhone === phoneDigits) || (email && rEmail === email)) {
          return jsonOut_({ ok: false, error: "An account already exists for this phone or email. Please sign in." });
        }
      }

      sheet.appendRow(["customer", name, phone, email, pass, address]);
      return jsonOut_({
        ok: true,
        user: { role: "customer", name, phone, email, address }
      });
    }

    if (action === "createOrder") {
      const sheet = book.getSheetByName("Orders");
      const o = body.order || {};
      const orderId = o.id || ("SDT-" + Math.floor(1000 + Math.random() * 9000));
      const createdAt = o.createdAt || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm");
      sheet.appendRow([
        orderId,
        createdAt,
        o.customerName || "",
        o.phone || "",
        o.orderType || "Home Delivery",
        o.address || "",
        o.landmark || "-",
        o.preferredTime || "As soon as possible",
        o.items || "",
        Number(o.subtotal) || 0,
        Number(o.delivery) || 0,
        Number(o.total) || 0,
        o.status || "Ordered",
        o.instructions || "None",
        o.customerEmail || ""
      ]);
      const emailSent = body.notifyEmail ? sendStatusEmail_(o.customerEmail, { ...o, id: orderId }, o.status || "Ordered") : false;
      return jsonOut_({ ok: true, emailSent, orders: readOrders_(book) });
    }

    if (action === "updateStatus") {
      const sheet = book.getSheetByName("Orders");
      const values = sheet.getDataRange().getValues();
      let emailSent = false;
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0]) === String(body.orderId)) {
          sheet.getRange(i + 1, 13).setValue(body.status);
          if (body.notifyEmail) {
            emailSent = sendStatusEmail_(String(values[i][14] || ""), {
              id: String(values[i][0]),
              customerName: String(values[i][2]),
              orderType: String(values[i][4]),
              address: String(values[i][5]),
              items: String(values[i][8]),
              total: Number(values[i][11]) || 0
            }, body.status);
          }
          break;
        }
      }
      return jsonOut_({ ok: true, emailSent, orders: readOrders_(book) });
    }

    if (action === "updatePrice") {
      const sheet = book.getSheetByName("MenuPrices");
      const values = sheet.getDataRange().getValues();
      const updates = Array.isArray(body.items) ? body.items : [{ itemId: body.itemId, price: body.price, available: body.available }];
      updates.forEach(u => {
        for (let i = 1; i < values.length; i++) {
          if (String(values[i][0]) === String(u.itemId)) {
            if (typeof u.price === "number" && u.price > 0) {
              sheet.getRange(i + 1, 4).setValue(u.price);
            }
            if (typeof u.available === "boolean") {
              sheet.getRange(i + 1, 5).setValue(u.available ? "TRUE" : "FALSE");
            }
            break;
          }
        }
      });
      return jsonOut_({ ok: true, ...readMenuPrices_(book) });
    }

    if (action === "updateStoreConfig") {
      const sheet = book.getSheetByName("StoreConfig");
      const values = sheet.getDataRange().getValues();
      const updates = body.storeConfig || {};
      Object.keys(updates).forEach(k => {
        let found = false;
        for (let i = 1; i < values.length; i++) {
          if (String(values[i][0]) === k) {
            sheet.getRange(i + 1, 2).setValue(String(updates[k]));
            found = true;
            break;
          }
        }
        if (!found) sheet.appendRow([k, String(updates[k])]);
      });
      return jsonOut_({ ok: true, storeConfig: readStoreConfig_(book) });
    }

    return jsonOut_({ ok: false, error: "Unknown action: " + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}
