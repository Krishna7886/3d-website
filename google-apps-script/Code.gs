/**
 * Google Apps Script Web App for Sri Dakshin Tiffins
 * Bound to Spreadsheet ID: 1klyu-iix7I-0Q5KKAkAGe1zPD6aQ75YGk4FFIdGa8RE
 *
 * Deploy steps:
 * 1. Open https://docs.google.com/spreadsheets/d/1klyu-iix7I-0Q5KKAkAGe1zPD6aQ75YGk4FFIdGa8RE/edit
 * 2. Extensions -> Apps Script -> paste this Code.gs
 * 3. Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone
 * 4. Copy the Web App URL into config.js (googleSheets.webAppUrl) or Owner Portal Settings.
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
    instructions: String(r[13] || "None")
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

function doGet(e) {
  try {
    const book = getBook_();
    const action = (e && e.parameter && e.parameter.action) || "getAll";
    if (action === "getOrders") {
      return jsonOut_({ ok: true, orders: readOrders_(book) });
    }
    if (action === "getPrices") {
      return jsonOut_({ ok: true, ...readMenuPrices_(book) });
    }
    return jsonOut_({
      ok: true,
      orders: readOrders_(book),
      ...readMenuPrices_(book)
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

    if (action === "createOrder") {
      const sheet = book.getSheetByName("Orders");
      const o = body.order || {};
      sheet.appendRow([
        o.id || ("SDT-" + Math.floor(1000 + Math.random() * 9000)),
        o.createdAt || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm"),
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
        o.instructions || "None"
      ]);
      return jsonOut_({ ok: true, orders: readOrders_(book) });
    }

    if (action === "updateStatus") {
      const sheet = book.getSheetByName("Orders");
      const values = sheet.getDataRange().getValues();
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0]) === String(body.orderId)) {
          sheet.getRange(i + 1, 13).setValue(body.status);
          break;
        }
      }
      return jsonOut_({ ok: true, orders: readOrders_(book) });
    }

    if (action === "updatePrice") {
      const sheet = book.getSheetByName("MenuPrices");
      const values = sheet.getDataRange().getValues();
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0]) === String(body.itemId)) {
          if (typeof body.price === "number" && body.price > 0) {
            sheet.getRange(i + 1, 4).setValue(body.price);
          }
          if (typeof body.available === "boolean") {
            sheet.getRange(i + 1, 5).setValue(body.available ? "TRUE" : "FALSE");
          }
          break;
        }
      }
      return jsonOut_({ ok: true, ...readMenuPrices_(book) });
    }

    return jsonOut_({ ok: false, error: "Unknown action" });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}
