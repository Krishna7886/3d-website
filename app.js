
/**
 * ==========================================================================
 * SRI DAKSHIN TIFFINS — APPLICATION & 3D INTERACTION ENGINE
 * ==========================================================================
 */

(function () {
  "use strict";

  const STORAGE_CART_KEY = "dakshin_tiffin_cart_v1";
  const STORAGE_CFG_KEY = "dakshin_tiffin_owner_preview_v1";

  // Deep clone default config so owner preview can reset cleanly
  const DEFAULT_CONFIG = JSON.parse(JSON.stringify(window.TIFFIN_CONFIG));
  let appConfig = loadEffectiveConfig();

  const state = {
    activeCategory: "All",
    searchQuery: "",
    cart: loadCart(),
    currentOrderDetails: null,
    active3DView: "platter"
  };

  // =========================================================================
  // 1. SAFE SVG FALLBACK GENERATOR FOR FOOD IMAGES
  // =========================================================================
  function getFoodFallbackSVG(title) {
    const safeTitle = String(title || "South Indian Tiffin").replace(/[<>&"]/g, "");
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 380">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFF0DF"/>
            <stop offset="100%" stop-color="#FFE0B5"/>
          </linearGradient>
        </defs>
        <rect width="600" height="380" fill="url(#bg)"/>
        <ellipse cx="300" cy="200" rx="165" ry="110" fill="#174B35" stroke="#E8ECEF" stroke-width="10"/>
        <path d="M195 190 Q285 135 395 180 Q320 235 195 190Z" fill="#E3902E"/>
        <circle cx="245" cy="235" r="28" fill="#FFFDF8"/>
        <circle cx="305" cy="240" r="28" fill="#FFFDF8"/>
        <circle cx="375" cy="222" r="24" fill="none" stroke="#C86D1F" stroke-width="16"/>
        <text x="300" y="340" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="bold" fill="#174B35">${safeTitle}</text>
      </svg>`;
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  function attachImageFallback(img, label) {
    img.addEventListener("error", function handleErr() {
      img.removeEventListener("error", handleErr);
      img.src = getFoodFallbackSVG(label);
    });
  }

  // =========================================================================
  // 2. CONFIG LOADING & BINDING
  // =========================================================================
  function loadEffectiveConfig() {
    try {
      const saved = localStorage.getItem(STORAGE_CFG_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_CONFIG,
          ...parsed,
          restaurant: { ...DEFAULT_CONFIG.restaurant, ...(parsed.restaurant || {}) }
        };
      }
    } catch (_) {
      // Ignore corrupted local preview storage
    }
    return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  }

  function applyRestaurantBindings() {
    const r = appConfig.restaurant;
    document.querySelectorAll('[data-config="name"]').forEach((el) => {
      el.textContent = r.name;
    });
    document.querySelectorAll('[data-config="tagline"]').forEach((el) => {
      el.textContent = r.tagline;
    });

    document.title = `${r.name} | Authentic South Indian Breakfast & Tiffin Centre`;
    setText("hero-hours-badge", r.openingHours);
    setText("mobile-open-hours", r.openingHours);
    setText("hero-special-badge", r.todaySpecial);
    setText("contact-address", r.address);
    setText("map-card-address", r.address);
    setText("contact-hours", r.openingHours);
    setText("contact-whatsapp-display", r.phoneDisplay);
    setText("current-year", String(new Date().getFullYear()));

    const phoneLink = document.getElementById("contact-phone-link");
    const callBtn = document.getElementById("action-call-btn");
    if (phoneLink) {
      phoneLink.textContent = r.phoneDisplay;
      phoneLink.href = `tel:${r.phoneTel}`;
    }
    if (callBtn) {
      callBtn.href = `tel:${r.phoneTel}`;
    }

    const dirBtn = document.getElementById("action-directions-btn");
    const mapLink = document.getElementById("map-open-link");
    if (dirBtn) dirBtn.href = r.googleMapsUrl;
    if (mapLink) mapLink.href = r.googleMapsUrl;

    const aboutImg = document.getElementById("about-feature-img");
    if (aboutImg) attachImageFallback(aboutImg, r.name);
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  // =========================================================================
  // 3. CART STATE & ACCURATE CALCULATIONS
  // =========================================================================
  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          Number.isFinite(Number(item.price)) &&
          Number(item.price) >= 0 &&
          Number.isInteger(Number(item.qty)) &&
          Number(item.qty) > 0
      );
    } catch (_) {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(state.cart));
    } catch (_) {
      // Storage full or disabled
    }
  }

  function findCatalogItem(id) {
    const fromMenu = appConfig.menuItems.find((m) => m.id === id);
    if (fromMenu) return { ...fromMenu, isCombo: false };

    const fromCombo = appConfig.combos.find((c) => c.id === id);
    if (fromCombo) {
      return {
        id: fromCombo.id,
        name: fromCombo.name,
        price: fromCombo.offerPrice,
        image: fromCombo.image,
        veg: fromCombo.veg !== false,
        available: true,
        isCombo: true
      };
    }
    return null;
  }

  function getItemQty(id) {
    const found = state.cart.find((item) => item.id === id);
    return found ? found.qty : 0;
  }

  function addToCart(id) {
    const item = findCatalogItem(id);
    if (!item || item.available === false) {
      showToast("Sorry, this dish is currently unavailable.");
      return;
    }

    const existing = state.cart.find((c) => c.id === id);
    if (existing) {
      if (existing.qty >= 50) {
        showToast("Maximum 50 portions per dish per online order.");
        return;
      }
      existing.qty += 1;
    } else {
      state.cart.push({
        id: item.id,
        name: item.name,
        price: Math.max(0, Math.round(Number(item.price))),
        image: item.image,
        qty: 1
      });
    }

    saveCart();
    syncAllCartUI();
    showToast(`${item.name} added to cart`);
  }

  function updateCartQty(id, delta) {
    const idx = state.cart.findIndex((c) => c.id === id);
    if (idx === -1) return;

    const nextQty = state.cart[idx].qty + delta;
    if (nextQty <= 0) {
      state.cart.splice(idx, 1);
    } else {
      state.cart[idx].qty = Math.min(50, nextQty);
    }
    saveCart();
    syncAllCartUI();
  }

  function removeFromCart(id) {
    state.cart = state.cart.filter((c) => c.id !== id);
    saveCart();
    syncAllCartUI();
  }

  function calculateTotals(orderType = "Home Delivery") {
    const subtotal = state.cart.reduce((sum, item) => {
      const qty = Math.max(0, Math.floor(Number(item.qty) || 0));
      const price = Math.max(0, Math.round(Number(item.price) || 0));
      return sum + qty * price;
    }, 0);

    const cfgCharge = Math.max(0, Math.round(Number(appConfig.restaurant.deliveryCharge) || 0));
    const freeThreshold = Math.max(0, Math.round(Number(appConfig.restaurant.freeDeliveryAbove) || 0));

    let deliveryCharge = 0;
    if (subtotal > 0 && orderType === "Home Delivery") {
      deliveryCharge = freeThreshold > 0 && subtotal >= freeThreshold ? 0 : cfgCharge;
    }

    const grandTotal = subtotal + deliveryCharge;
    const totalCount = state.cart.reduce((sum, item) => sum + item.qty, 0);

    return { subtotal, deliveryCharge, grandTotal, totalCount };
  }

  function syncAllCartUI() {
    const totals = calculateTotals("Home Delivery");

    setText("header-cart-count", String(totals.totalCount));
    setText("mobile-drawer-cart-count", String(totals.totalCount));
    setText("cart-drawer-subtitle", `${totals.totalCount} ${totals.totalCount === 1 ? "item" : "items"} added`);

    // Mobile sticky cart bar
    const stickyBar = document.getElementById("mobile-sticky-cart");
    if (totals.totalCount > 0) {
      stickyBar.hidden = false;
      document.body.classList.add("has-sticky-cart");
      setText("msc-count", `${totals.totalCount} ${totals.totalCount === 1 ? "item" : "items"}`);
      setText("msc-total", `Rs. ${totals.subtotal}`);
    } else {
      stickyBar.hidden = true;
      document.body.classList.remove("has-sticky-cart");
    }

    renderCartDrawerItems();
    renderMenuGrid();
    renderCombos();
  }

  // =========================================================================
  // 4. RENDERING SECTIONS (COMBOS, CATEGORIES, MENU, GALLERY, REVIEWS)
  // =========================================================================
  function renderCombos() {
    const grid = document.getElementById("combos-grid");
    if (!grid) return;
    grid.innerHTML = "";

    appConfig.combos.forEach((combo) => {
      const savings = Math.max(0, combo.originalPrice - combo.offerPrice);
      const qty = getItemQty(combo.id);

      const card = document.createElement("article");
      card.className = "combo-card";

      card.innerHTML = `
        <div class="combo-media">
          <img src="${combo.image}" alt="${escapeHtml(combo.name)}" loading="lazy" />
          ${savings > 0 ? `<span class="combo-savings-badge">Save Rs. ${savings}</span>` : ""}
        </div>
        <div class="combo-body">
          <div class="combo-title-row">
            <h3 class="combo-title">${escapeHtml(combo.name)}</h3>
            <span class="veg-dot-badge" aria-label="Vegetarian" title="Pure Veg"><span></span></span>
          </div>
          <p class="combo-items-list">${escapeHtml(combo.itemsText)}</p>
          <div class="combo-footer">
            <div class="price-stack">
              <span class="price-current">Rs. ${combo.offerPrice}</span>
              ${combo.originalPrice > combo.offerPrice ? `<span class="price-original">Rs. ${combo.originalPrice}</span>` : ""}
            </div>
            ${renderActionControl(combo.id, qty, true)}
          </div>
        </div>
      `;

      attachImageFallback(card.querySelector("img"), combo.name);
      grid.appendChild(card);
    });
  }

  function renderCategoryPills() {
    const container = document.getElementById("category-pills");
    if (!container) return;
    container.innerHTML = "";

    appConfig.categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cat-pill ${state.activeCategory === cat ? "active" : ""}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(state.activeCategory === cat));
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        state.activeCategory = cat;
        renderCategoryPills();
        renderMenuGrid();
      });
      container.appendChild(btn);
    });
  }

  function renderMenuGrid() {
    const grid = document.getElementById("menu-grid");
    const emptyState = document.getElementById("menu-empty-state");
    if (!grid) return;

    const query = state.searchQuery.trim().toLowerCase();
    const filtered = appConfig.menuItems.filter((item) => {
      const matchesCat = state.activeCategory === "All" || item.category === state.activeCategory;
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });

    grid.innerHTML = "";

    if (filtered.length === 0) {
      emptyState.hidden = false;
      return;
    }
    emptyState.hidden = true;

    filtered.forEach((item) => {
      const qty = getItemQty(item.id);
      const card = document.createElement("article");
      card.className = `food-card ${item.available === false ? "is-unavailable" : ""}`;

      card.innerHTML = `
        <div class="food-media">
          <img src="${item.image}" alt="${escapeHtml(item.name)}" loading="lazy" />
          ${item.tag ? `<span class="food-tag">${escapeHtml(item.tag)}</span>` : ""}
          ${item.available === false ? `<span class="sold-out-badge">Sold Out Today</span>` : ""}
        </div>
        <div class="food-body">
          <div class="food-title-row">
            <h3 class="food-name">${escapeHtml(item.name)}</h3>
            ${item.veg ? `<span class="veg-dot-badge" aria-label="Vegetarian" title="Pure Veg"><span></span></span>` : ""}
          </div>
          <p class="food-desc">${escapeHtml(item.description)}</p>
          <div class="food-footer">
            <span class="food-price">Rs. ${item.price}</span>
            ${renderActionControl(item.id, qty, item.available !== false)}
          </div>
        </div>
      `;

      attachImageFallback(card.querySelector("img"), item.name);
      grid.appendChild(card);
    });
  }

  function renderActionControl(id, qty, available) {
    if (!available) {
      return `<button type="button" class="btn btn-outline btn-sm" disabled>Unavailable</button>`;
    }
    if (qty > 0) {
      return `
        <div class="qty-stepper" data-id="${escapeHtml(id)}">
          <button type="button" class="qty-btn" data-action="dec" data-id="${escapeHtml(id)}" aria-label="Decrease quantity">&minus;</button>
          <span class="qty-val" aria-live="polite">${qty}</span>
          <button type="button" class="qty-btn" data-action="inc" data-id="${escapeHtml(id)}" aria-label="Increase quantity">+</button>
        </div>
      `;
    }
    return `<button type="button" class="btn btn-primary btn-sm" data-action="add" data-id="${escapeHtml(id)}">Add +</button>`;
  }

  function renderCartDrawerItems() {
    const list = document.getElementById("cart-list");
    const empty = document.getElementById("cart-empty-state");
    const footer = document.getElementById("cart-drawer-footer");
    const totals = calculateTotals("Home Delivery");

    if (state.cart.length === 0) {
      list.innerHTML = "";
      empty.hidden = false;
      footer.hidden = true;
      return;
    }

    empty.hidden = true;
    footer.hidden = false;
    list.innerHTML = "";

    state.cart.forEach((item) => {
      const li = document.createElement("li");
      li.className = "cart-item";
      li.innerHTML = `
        <img class="cart-item-img" src="${item.image}" alt="${escapeHtml(item.name)}" />
        <div class="cart-item-info">
          <div class="cart-item-top">
            <h3 class="cart-item-name">${escapeHtml(item.name)}</h3>
            <button type="button" class="cart-remove-btn" data-action="remove" data-id="${escapeHtml(item.id)}" aria-label="Remove ${escapeHtml(item.name)}">Remove</button>
          </div>
          <div class="cart-item-price">Rs. ${item.price} each</div>
          <div class="cart-item-bottom">
            <div class="qty-stepper">
              <button type="button" class="qty-btn" data-action="dec" data-id="${escapeHtml(item.id)}" aria-label="Decrease quantity">&minus;</button>
              <span class="qty-val">${item.qty}</span>
              <button type="button" class="qty-btn" data-action="inc" data-id="${escapeHtml(item.id)}" aria-label="Increase quantity">+</button>
            </div>
            <span class="cart-item-line-total">Rs. ${item.price * item.qty}</span>
          </div>
        </div>
      `;
      attachImageFallback(li.querySelector("img"), item.name);
      list.appendChild(li);
    });

    setText("cart-subtotal", `Rs. ${totals.subtotal}`);
    setText("cart-delivery", `Rs. ${totals.deliveryCharge}`);
    setText("cart-grand-total", `Rs. ${totals.grandTotal}`);
  }

  function renderGallery() {
    const grid = document.getElementById("gallery-grid");
    if (!grid) return;
    grid.innerHTML = "";

    appConfig.gallery.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gallery-item reveal";
      btn.innerHTML = `
        <img src="${item.image}" alt="${escapeHtml(item.title)}" loading="lazy" />
        <span class="gallery-caption-overlay">${escapeHtml(item.title)}</span>
      `;
      attachImageFallback(btn.querySelector("img"), item.title);
      btn.addEventListener("click", () => openLightbox(btn.querySelector("img").src, item.title));
      grid.appendChild(btn);
    });
  }

  function renderReviews() {
    const grid = document.getElementById("reviews-grid");
    const disclaimer = document.getElementById("reviews-disclaimer");
    if (!grid) return;
    grid.innerHTML = "";

    if (disclaimer) {
      disclaimer.hidden = !appConfig.reviewsAreSample;
    }

    appConfig.reviews.forEach((rev) => {
      const card = document.createElement("article");
      card.className = "review-card reveal";
      const stars = "★".repeat(Math.min(5, Math.max(1, rev.rating || 5)));
      card.innerHTML = `
        <div class="review-stars" aria-label="${rev.rating} out of 5 stars">${stars}</div>
        <p class="review-text">"${escapeHtml(rev.text)}"</p>
        <div class="review-author">
          <div class="review-avatar" aria-hidden="true">${escapeHtml(rev.initials || "G")}</div>
          <div class="review-meta">
            <strong>${escapeHtml(rev.name)}</strong>
            <small>${escapeHtml(rev.label || "Guest")}</small>
          </div>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  // =========================================================================
  // 5. EVENT DELEGATION FOR MENU, COMBOS, AND CART ACTIONS
  // =========================================================================
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (!id) return;

    if (action === "add") addToCart(id);
    if (action === "inc") updateCartQty(id, 1);
    if (action === "dec") updateCartQty(id, -1);
    if (action === "remove") removeFromCart(id);
  });

  // =========================================================================
  // 6. DRAWERS & MODALS (MOBILE NAV, CART, CHECKOUT, LIGHTBOX, OWNER STUDIO)
  // =========================================================================
  const mobileNavDrawer = document.getElementById("mobile-nav-drawer");
  const mobileNavBackdrop = document.getElementById("mobile-nav-backdrop");
  const cartDrawer = document.getElementById("cart-drawer");
  const cartBackdrop = document.getElementById("cart-backdrop");
  const checkoutBackdrop = document.getElementById("checkout-modal-backdrop");
  const lightboxBackdrop = document.getElementById("lightbox-backdrop");
  const ownerBackdrop = document.getElementById("owner-modal-backdrop");

  function openMobileNav() {
    mobileNavBackdrop.hidden = false;
    mobileNavDrawer.classList.add("open");
    mobileNavDrawer.setAttribute("aria-hidden", "false");
    document.getElementById("mobile-menu-btn").setAttribute("aria-expanded", "true");
    document.body.classList.add("drawer-open");
  }

  function closeMobileNav() {
    mobileNavBackdrop.hidden = true;
    mobileNavDrawer.classList.remove("open");
    mobileNavDrawer.setAttribute("aria-hidden", "true");
    document.getElementById("mobile-menu-btn").setAttribute("aria-expanded", "false");
    document.body.classList.remove("drawer-open");
  }

  function openCartDrawer() {
    closeMobileNav();
    cartBackdrop.hidden = false;
    cartDrawer.classList.add("open");
    cartDrawer.setAttribute("aria-hidden", "false");
    document.getElementById("header-cart-btn").setAttribute("aria-expanded", "true");
    document.body.classList.add("drawer-open");
  }

  function closeCartDrawer() {
    cartBackdrop.hidden = true;
    cartDrawer.classList.remove("open");
    cartDrawer.setAttribute("aria-hidden", "true");
    document.getElementById("header-cart-btn").setAttribute("aria-expanded", "false");
    document.body.classList.remove("drawer-open");
  }

  function openCheckoutModal() {
    if (state.cart.length === 0) {
      showToast("Add items to your cart before checking out.");
      return;
    }
    closeCartDrawer();
    showCheckoutStep(1);
    updateCheckoutMiniSummary();
    checkoutBackdrop.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeCheckoutModal() {
    checkoutBackdrop.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function openLightbox(src, caption) {
    const img = document.getElementById("lightbox-img");
    img.src = src;
    img.alt = caption;
    setText("lightbox-caption", caption);
    lightboxBackdrop.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeLightbox() {
    lightboxBackdrop.hidden = true;
    document.body.classList.remove("modal-open");
  }

  // Mobile Nav listeners
  document.getElementById("mobile-menu-btn").addEventListener("click", openMobileNav);
  document.getElementById("mobile-nav-close").addEventListener("click", closeMobileNav);
  mobileNavBackdrop.addEventListener("click", closeMobileNav);
  document.querySelectorAll(".mobile-nav-link, .mobile-nav-order-link").forEach((link) => {
    link.addEventListener("click", closeMobileNav);
  });
  document.getElementById("mobile-nav-cart-btn").addEventListener("click", openCartDrawer);

  // Cart listeners
  document.getElementById("header-cart-btn").addEventListener("click", openCartDrawer);
  document.getElementById("mobile-sticky-cart-btn").addEventListener("click", openCartDrawer);
  document.getElementById("cart-close-btn").addEventListener("click", closeCartDrawer);
  cartBackdrop.addEventListener("click", closeCartDrawer);
  document.getElementById("cart-continue-btn").addEventListener("click", closeCartDrawer);
  document.getElementById("cart-continue-empty-btn").addEventListener("click", () => {
    closeCartDrawer();
    document.getElementById("menu").scrollIntoView({ behavior: "smooth" });
  });
  document.getElementById("proceed-checkout-btn").addEventListener("click", openCheckoutModal);

  // Lightbox listeners
  document.getElementById("lightbox-close-btn").addEventListener("click", closeLightbox);
  lightboxBackdrop.addEventListener("click", (e) => {
    if (e.target === lightboxBackdrop) closeLightbox();
  });

  // Escape key closes active overlay
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!lightboxBackdrop.hidden) closeLightbox();
    else if (!ownerBackdrop.hidden) closeOwnerModal();
    else if (!checkoutBackdrop.hidden) closeCheckoutModal();
    else if (cartDrawer.classList.contains("open")) closeCartDrawer();
    else if (mobileNavDrawer.classList.contains("open")) closeMobileNav();
  });

  // =========================================================================
  // 7. WHATSAPP ORDERING & VALIDATION FLOW
  // =========================================================================
  const checkoutForm = document.getElementById("checkout-form");
  const reviewStep = document.getElementById("checkout-review-step");
  const addressGroup = document.getElementById("address-group");
  const addressInput = document.getElementById("cust-address");

  function getSelectedOrderType() {
    const checked = checkoutForm.querySelector('input[name="orderType"]:checked');
    return checked ? checked.value : "Home Delivery";
  }

  checkoutForm.querySelectorAll('input[name="orderType"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      const isDelivery = getSelectedOrderType() === "Home Delivery";
      addressGroup.hidden = !isDelivery;
      addressInput.required = isDelivery;
      if (!isDelivery) setText("err-address", "");
      updateCheckoutMiniSummary();
    });
  });

  function updateCheckoutMiniSummary() {
    const orderType = getSelectedOrderType();
    const t = calculateTotals(orderType);
    const summaryEl = document.getElementById("checkout-mini-summary");
    summaryEl.innerHTML = `
      <strong>${t.totalCount} ${t.totalCount === 1 ? "item" : "items"}</strong> &bull;
      Subtotal: Rs. ${t.subtotal} &bull;
      Delivery: Rs. ${t.deliveryCharge} &bull;
      <strong style="color: var(--green);">Total: Rs. ${t.grandTotal}</strong>
    `;
  }

  function showCheckoutStep(stepNum) {
    const postWa = document.getElementById("post-wa-actions");
    if (stepNum === 1) {
      checkoutForm.hidden = false;
      reviewStep.hidden = true;
      setText("checkout-step-label", "Step 1 of 2 • Customer Details");
      setText("checkout-modal-title", "Complete Your Order");
    } else {
      checkoutForm.hidden = true;
      reviewStep.hidden = false;
      postWa.hidden = true;
      setText("checkout-step-label", "Step 2 of 2 • Review & Send");
      setText("checkout-modal-title", "Confirm WhatsApp Order");
    }
  }

  function sanitizeDigits(str) {
    return String(str || "").replace(/\D/g, "");
  }

  function validateCheckoutForm() {
    let valid = true;
    const name = document.getElementById("cust-name").value.trim();
    const phoneRaw = document.getElementById("cust-phone").value.trim();
    const phoneDigits = sanitizeDigits(phoneRaw);
    const orderType = getSelectedOrderType();
    const address = addressInput.value.trim();

    setText("err-name", "");
    setText("err-phone", "");
    setText("err-address", "");

    if (name.length < 2) {
      setText("err-name", "Please enter your full name.");
      valid = false;
    }

    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      setText("err-phone", "Enter a valid 10-digit mobile number.");
      valid = false;
    }

    if (orderType === "Home Delivery" && address.length < 6) {
      setText("err-address", "Please enter your complete delivery address.");
      valid = false;
    }

    return valid;
  }

  function buildWhatsAppOrderMessage(details) {
    const r = appConfig.restaurant;
    const totals = calculateTotals(details.orderType);

    const itemsLines = state.cart
      .map((item, idx) => `${idx + 1}. ${item.name} x ${item.qty} = Rs. ${item.price * item.qty}`)
      .join("\n");

    const addressText =
      details.orderType === "Takeaway"
        ? "Takeaway Counter Pickup"
        : details.address;

    return [
      "NEW FOOD ORDER",
      `Restaurant: ${r.name}`,
      "",
      "CUSTOMER DETAILS",
      `Name: ${details.name}`,
      `Phone: ${details.phone}`,
      `Address: ${addressText}`,
      `Landmark: ${details.landmark || "N/A"}`,
      `Order Type: ${details.orderType}`,
      `Preferred Time: ${details.preferredTime}`,
      "",
      "ORDER ITEMS",
      itemsLines,
      "",
      `Subtotal: Rs. ${totals.subtotal}`,
      `Delivery Charge: Rs. ${totals.deliveryCharge}`,
      `TOTAL: Rs. ${totals.grandTotal}`,
      "",
      `Instructions: ${details.instructions || "None"}`,
      "",
      "Thank you!"
    ].join("\n");
  }

  function getValidWhatsAppNumber() {
    const digits = sanitizeDigits(appConfig.restaurant.whatsappNumber);
    if (digits.length < 10 || digits.length > 15) return null;
    return digits;
  }

  checkoutForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateCheckoutForm()) return;

    state.currentOrderDetails = {
      orderType: getSelectedOrderType(),
      name: document.getElementById("cust-name").value.trim(),
      phone: document.getElementById("cust-phone").value.trim(),
      address: addressInput.value.trim(),
      landmark: document.getElementById("cust-landmark").value.trim(),
      preferredTime: document.getElementById("cust-time").value,
      instructions: document.getElementById("cust-instructions").value.trim()
    };

    const msg = buildWhatsAppOrderMessage(state.currentOrderDetails);
    setText("whatsapp-message-preview", msg);

    const warnBanner = document.getElementById("whatsapp-config-warning");
    const confirmBtn = document.getElementById("confirm-whatsapp-btn");
    const waDigits = getValidWhatsAppNumber();

    if (!waDigits) {
      warnBanner.className = "notice-banner notice-warn";
      warnBanner.textContent =
        "Restaurant WhatsApp number is not configured yet. Please update whatsappNumber in config.js or copy your order text and call us directly.";
      warnBanner.hidden = false;
      confirmBtn.disabled = true;
    } else {
      warnBanner.hidden = true;
      confirmBtn.disabled = false;
    }

    showCheckoutStep(2);
  });

  document.getElementById("checkout-close-btn").addEventListener("click", closeCheckoutModal);
  checkoutBackdrop.addEventListener("click", (e) => {
    if (e.target === checkoutBackdrop) closeCheckoutModal();
  });
  document.getElementById("checkout-back-cart-btn").addEventListener("click", () => {
    closeCheckoutModal();
    openCartDrawer();
  });
  document.getElementById("review-edit-details-btn").addEventListener("click", () => showCheckoutStep(1));

  document.getElementById("copy-order-msg-btn").addEventListener("click", async () => {
    const text = document.getElementById("whatsapp-message-preview").textContent;
    try {
      await navigator.clipboard.writeText(text);
      showToast("Order message copied!");
    } catch (_) {
      showToast("Copy failed — please select and copy manually.");
    }
  });

  document.getElementById("confirm-whatsapp-btn").addEventListener("click", () => {
    const waDigits = getValidWhatsAppNumber();
    if (!waDigits) {
      showToast("WhatsApp number missing in restaurant config.");
      return;
    }
    const msg = document.getElementById("whatsapp-message-preview").textContent;
    const url = `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    // Preserve cart on return and remind user to press Send in WhatsApp
    document.getElementById("post-wa-actions").hidden = false;
  });

  document.getElementById("clear-cart-after-order-btn").addEventListener("click", () => {
    state.cart = [];
    saveCart();
    syncAllCartUI();
    closeCheckoutModal();
    showToast("Cart cleared. Thank you!");
  });

  // General WhatsApp Chat Buttons (Contact & Floating Button)
  function openDirectWhatsAppChat() {
    const waDigits = getValidWhatsAppNumber();
    if (!waDigits) {
      showToast("WhatsApp number not configured. Please call us instead.");
      return;
    }
    const greeting = `Hello ${appConfig.restaurant.name}! I would like to enquire about today's tiffins.`;
    const url = `https://wa.me/${waDigits}?text=${encodeURIComponent(greeting)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  document.getElementById("floating-whatsapp-btn").addEventListener("click", openDirectWhatsAppChat);
  document.getElementById("action-whatsapp-btn").addEventListener("click", openDirectWhatsAppChat);

  // =========================================================================
  // 8. MENU SEARCH & RESET CONTROLS
  // =========================================================================
  const searchInput = document.getElementById("menu-search");
  const searchClearBtn = document.getElementById("menu-search-clear");

  searchInput.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    searchClearBtn.hidden = state.searchQuery.length === 0;
    renderMenuGrid();
  });

  searchClearBtn.addEventListener("click", () => {
    state.searchQuery = "";
    searchInput.value = "";
    searchClearBtn.hidden = true;
    renderMenuGrid();
    searchInput.focus();
  });

  document.getElementById("reset-menu-filters").addEventListener("click", () => {
    state.activeCategory = "All";
    state.searchQuery = "";
    searchInput.value = "";
    searchClearBtn.hidden = true;
    renderCategoryPills();
    renderMenuGrid();
  });

  // =========================================================================
  // 9. OWNER LOCAL PREVIEW & CONFIG.JS EXPORTER
  // =========================================================================
  function openOwnerModal() {
    const r = appConfig.restaurant;
    document.getElementById("cfg-name").value = r.name;
    document.getElementById("cfg-whatsapp").value = r.whatsappNumber;
    document.getElementById("cfg-hours").value = r.openingHours;
    document.getElementById("cfg-delivery").value = r.deliveryCharge;
    document.getElementById("cfg-address").value = r.address;

    const list = document.getElementById("owner-menu-editor");
    list.innerHTML = "";
    appConfig.menuItems.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "owner-item-row";
      row.innerHTML = `
        <span><strong>${escapeHtml(item.name)}</strong></span>
        <input type="number" min="1" step="1" value="${item.price}" data-owner-price="${idx}" aria-label="Price for ${escapeHtml(item.name)}" />
        <label style="display:flex;align-items:center;gap:5px;font-size:0.8rem;cursor:pointer;">
          <input type="checkbox" ${item.available !== false ? "checked" : ""} data-owner-avail="${idx}" />
          Available
        </label>
      `;
      list.appendChild(row);
    });

    ownerBackdrop.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeOwnerModal() {
    ownerBackdrop.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function collectOwnerFormIntoConfig() {
    appConfig.restaurant.name = document.getElementById("cfg-name").value.trim() || DEFAULT_CONFIG.restaurant.name;
    appConfig.restaurant.whatsappNumber = sanitizeDigits(document.getElementById("cfg-whatsapp").value);
    appConfig.restaurant.openingHours = document.getElementById("cfg-hours").value.trim() || DEFAULT_CONFIG.restaurant.openingHours;
    appConfig.restaurant.deliveryCharge = Math.max(0, Math.round(Number(document.getElementById("cfg-delivery").value) || 0));
    appConfig.restaurant.address = document.getElementById("cfg-address").value.trim() || DEFAULT_CONFIG.restaurant.address;

    document.querySelectorAll("[data-owner-price]").forEach((input) => {
      const idx = Number(input.dataset.ownerPrice);
      const val = Math.max(1, Math.round(Number(input.value) || 1));
      if (appConfig.menuItems[idx]) appConfig.menuItems[idx].price = val;
    });
    document.querySelectorAll("[data-owner-avail]").forEach((cb) => {
      const idx = Number(cb.dataset.ownerAvail);
      if (appConfig.menuItems[idx]) appConfig.menuItems[idx].available = cb.checked;
    });
  }

  document.getElementById("open-owner-config-btn").addEventListener("click", openOwnerModal);
  document.getElementById("owner-close-btn").addEventListener("click", closeOwnerModal);
  ownerBackdrop.addEventListener("click", (e) => {
    if (e.target === ownerBackdrop) closeOwnerModal();
  });

  document.getElementById("owner-save-preview-btn").addEventListener("click", () => {
    collectOwnerFormIntoConfig();
    localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(appConfig));
    applyRestaurantBindings();
    syncAllCartUI();
    closeOwnerModal();
    showToast("Preview settings applied in this browser.");
  });

  document.getElementById("owner-reset-btn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_CFG_KEY);
    appConfig = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    applyRestaurantBindings();
    syncAllCartUI();
    closeOwnerModal();
    showToast("Reset to default config.js values.");
  });

  document.getElementById("owner-download-btn").addEventListener("click", () => {
    collectOwnerFormIntoConfig();
    const fileContent = `window.TIFFIN_CONFIG = ${JSON.stringify(appConfig, null, 2)};\n`;
    const blob = new Blob([fileContent], { type: "application/javascript" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "config.js";
    a.click();
    URL.revokeObjectURL(a.href);
    showToast("Downloaded updated config.js");
  });

  // =========================================================================
  // 10. INTERACTIVE 3D SOUTH INDIAN PLATTER (THREE.JS + FALLBACK)
  // =========================================================================
  function initHero3DScene() {
    const canvas = document.getElementById("hero-3d-canvas");
    const fallback = document.getElementById("hero-3d-fallback");
    const stage = document.getElementById("hero-3d-stage");
    const hint = document.getElementById("stage-hint");

    if (!canvas || typeof THREE === "undefined") {
      if (fallback) fallback.hidden = false;
      if (hint) hint.textContent = "Freshly plated South Indian classics";
      return;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch (_) {
      if (fallback) fallback.hidden = false;
      return;
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(38, stage.clientWidth / stage.clientHeight, 0.1, 100);
    camera.position.set(0, 4.1, 6.2);
    camera.lookAt(0, 0.2, 0);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Warm sunlit lighting
    const hemiLight = new THREE.HemisphereLight(0xfff9eb, 0x264b35, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff2d6, 1.25);
    keyLight.position.set(4.5, 7.5, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffb347, 0.6);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    // Procedural crispy dosa texture
    function createDosaTexture() {
      const texCanvas = document.createElement("canvas");
      texCanvas.width = 256;
      texCanvas.height = 256;
      const ctx = texCanvas.getContext("2d");
      const grad = ctx.createLinearGradient(0, 0, 256, 256);
      grad.addColorStop(0, "#E79D3B");
      grad.addColorStop(0.5, "#D37E24");
      grad.addColorStop(1, "#F2B84B");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(120, 52, 8, 0.25)" : "rgba(255, 224, 150, 0.22)";
        ctx.beginPath();
        ctx.arc(Math.random() * 256, Math.random() * 256, Math.random() * 5 + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(texCanvas);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      return tex;
    }

    const platterGroup = new THREE.Group();
    scene.add(platterGroup);

    // Brushed Stainless Steel Plate
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe6ebee, metalness: 0.78, roughness: 0.26 });
    const plateBase = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.32, 0.14, 48), steelMat);
    plateBase.receiveShadow = true;
    platterGroup.add(plateBase);

    const plateRim = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.08, 16, 48), steelMat);
    plateRim.rotation.x = Math.PI / 2;
    plateRim.position.y = 0.08;
    platterGroup.add(plateRim);

    // Fresh Banana Leaf
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e6b40, roughness: 0.48, metalness: 0.05 });
    const bananaLeaf = new THREE.Mesh(new THREE.CylinderGeometry(2.26, 2.26, 0.03, 40), leafMat);
    bananaLeaf.scale.set(1.02, 1, 0.86);
    bananaLeaf.position.y = 0.09;
    bananaLeaf.receiveShadow = true;
    platterGroup.add(bananaLeaf);

    // Leaf midrib vein
    const vein = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.018, 4.3, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b8c59, roughness: 0.6 })
    );
    vein.rotation.z = Math.PI / 2;
    vein.position.set(0, 0.11, 0.05);
    platterGroup.add(vein);

    // Crispy Golden Masala Dosa Cone
    const dosaMat = new THREE.MeshStandardMaterial({
      map: createDosaTexture(),
      roughness: 0.55,
      metalness: 0.05,
      side: THREE.DoubleSide
    });
    const dosaCone = new THREE.Mesh(new THREE.ConeGeometry(0.56, 2.35, 32, 1, true), dosaMat);
    dosaCone.rotation.z = Math.PI / 2.05;
    dosaCone.rotation.y = 0.35;
    dosaCone.position.set(-0.35, 0.54, -0.35);
    dosaCone.castShadow = true;
    platterGroup.add(dosaCone);

    // Potato masala peek inside dosa
    const masalaFill = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.8 })
    );
    masalaFill.position.set(0.65, 0.38, -0.72);
    platterGroup.add(masalaFill);

    // Steamed Fluffy Idlis (x2)
    const idliMat = new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.85 });
    function makeIdli(x, z) {
      const idli = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), idliMat);
      idli.scale.set(1, 0.54, 1);
      idli.position.set(x, 0.28, z);
      idli.castShadow = true;
      idli.receiveShadow = true;
      platterGroup.add(idli);
    }
    makeIdli(-1.05, 0.72);
    makeIdli(-0.22, 1.05);

    // Golden Medu Vada
    const vadaMat = new THREE.MeshStandardMaterial({ color: 0xc96e1f, roughness: 0.62 });
    const vada = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.145, 16, 28), vadaMat);
    vada.rotation.x = Math.PI / 2;
    vada.position.set(0.75, 0.25, 0.92);
    vada.castShadow = true;
    platterGroup.add(vada);

    // Three Steel Katoris: Sambar, Coconut Chutney, Red Chutney
    function makeKatori(x, z, liquidColor) {
      const group = new THREE.Group();
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.26, 0.28, 24), steelMat);
      cup.castShadow = true;
      group.add(cup);

      const liquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.33, 0.33, 0.05, 24),
        new THREE.MeshStandardMaterial({ color: liquidColor, roughness: 0.32 })
      );
      liquid.position.y = 0.125;
      group.add(liquid);

      group.position.set(x, 0.24, z);
      platterGroup.add(group);
    }
    makeKatori(1.38, -0.05, 0xd9611e); // Sambar
    makeKatori(0.95, -1.15, 0xfaf7ef); // Coconut Chutney
    makeKatori(-0.18, -1.32, 0xc83e22); // Tomato Kara Chutney

    // Brass Filter Coffee Davara & Tumbler
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.78, roughness: 0.24 });
    const coffeeGroup = new THREE.Group();
    const davara = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 0.26, 28), brassMat);
    davara.castShadow = true;
    coffeeGroup.add(davara);

    const tumbler = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.25, 0.62, 28), brassMat);
    tumbler.position.y = 0.31;
    tumbler.castShadow = true;
    coffeeGroup.add(tumbler);

    const coffeeFoam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.05, 24),
      new THREE.MeshStandardMaterial({ color: 0xb07241, roughness: 0.5 })
    );
    coffeeFoam.position.y = 0.60;
    coffeeGroup.add(coffeeFoam);

    coffeeGroup.position.set(1.85, 0.16, 1.35);
    platterGroup.add(coffeeGroup);

    // Floating Curry Leaves around platter
    const floatingLeaves = [];
    const curryLeafGeo = new THREE.SphereGeometry(0.11, 10, 8);
    const curryLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f8a4b, roughness: 0.5 });
    [
      [-2.1, 0.9, -0.8],
      [2.1, 1.1, -0.9],
      [-1.8, 0.85, 1.4]
    ].forEach((pos, idx) => {
      const leaf = new THREE.Mesh(curryLeafGeo, curryLeafMat);
      leaf.scale.set(1.6, 0.2, 0.7);
      leaf.position.set(pos[0], pos[1], pos[2]);
      leaf.userData = { baseY: pos[1], phase: idx * 2.1 };
      platterGroup.add(leaf);
      floatingLeaves.push(leaf);
    });

    // Camera Presets for Interactive Switcher
    const cameraViews = {
      platter: { pos: new THREE.Vector3(0, 4.1, 6.2), target: new THREE.Vector3(0, 0.2, 0) },
      dosa: { pos: new THREE.Vector3(-1.2, 2.5, 3.6), target: new THREE.Vector3(-0.3, 0.45, -0.3) },
      idli: { pos: new THREE.Vector3(-1.4, 2.4, 3.8), target: new THREE.Vector3(-0.2, 0.25, 0.85) },
      coffee: { pos: new THREE.Vector3(2.9, 2.1, 3.6), target: new THREE.Vector3(1.6, 0.45, 1.2) }
    };
    let targetCamPos = cameraViews.platter.pos.clone();
    let targetLookAt = cameraViews.platter.target.clone();
    const currentLookAt = cameraViews.platter.target.clone();

    document.querySelectorAll(".stage-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".stage-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        const v = cameraViews[chip.dataset.view] || cameraViews.platter;
        targetCamPos = v.pos.clone();
        targetLookAt = v.target.clone();
      });
    });

    // Drag to rotate interaction
    let isDragging = false;
    let prevX = 0;
    let targetRotY = -0.25;
    let currentRotY = -0.25;

    canvas.addEventListener("pointerdown", (e) => {
      isDragging = true;
      prevX = e.clientX;
    });
    window.addEventListener("pointerup", () => {
      isDragging = false;
    });
    window.addEventListener("pointermove", (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      prevX = e.clientX;
      targetRotY += dx * 0.009;
    });

    // Resize Observer
    const resizeObserver = new ResizeObserver(() => {
      if (!stage.clientWidth || !stage.clientHeight) return;
      camera.aspect = stage.clientWidth / stage.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    });
    resizeObserver.observe(stage);

    // Pause animation loop when hero is scrolled out of view for mobile battery/FPS
    let isVisible = true;
    const visObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0].isIntersecting;
      },
      { threshold: 0.05 }
    );
    visObserver.observe(stage);

    const clock = new THREE.Clock();
    function animate() {
      requestAnimationFrame(animate);
      if (!isVisible) return;

      const t = clock.getElapsedTime();
      if (!prefersReducedMotion && !isDragging) {
        targetRotY += 0.0022;
      }

      currentRotY += (targetRotY - currentRotY) * 0.08;
      platterGroup.rotation.y = currentRotY;

      if (!prefersReducedMotion) {
        platterGroup.position.y = Math.sin(t * 1.4) * 0.05;
        floatingLeaves.forEach((leaf) => {
          leaf.position.y = leaf.userData.baseY + Math.sin(t * 2 + leaf.userData.phase) * 0.1;
          leaf.rotation.z = Math.sin(t * 1.6 + leaf.userData.phase) * 0.25;
        });
      }

      camera.position.lerp(targetCamPos, 0.07);
      currentLookAt.lerp(targetLookAt, 0.07);
      camera.lookAt(currentLookAt);

      renderer.render(scene, camera);
    }
    animate();
  }

  // =========================================================================
  // 11. SCROLL EFFECTS, PARALLAX & REVEAL OBSERVERS
  // =========================================================================
  function initScrollAndEffects() {
    const header = document.getElementById("site-header");
    window.addEventListener(
      "scroll",
      () => {
        header.classList.toggle("scrolled", window.scrollY > 18);
      },
      { passive: true }
    );

    const revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

    // Subtle spice parallax on pointer move (desktop)
    const spices = document.querySelectorAll("[data-parallax]");
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && spices.length) {
      window.addEventListener(
        "mousemove",
        (e) => {
          const nx = e.clientX / window.innerWidth - 0.5;
          const ny = e.clientY / window.innerHeight - 0.5;
          spices.forEach((el) => {
            const strength = Number(el.dataset.parallax) || 10;
            el.style.transform = `translate3d(${nx * strength}px, ${ny * strength}px, 0)`;
          });
        },
        { passive: true }
      );
    }
  }

  // =========================================================================
  // 12. UTILITIES & INITIALIZATION
  // =========================================================================
  function showToast(message) {
    const region = document.getElementById("toast-region");
    if (!region) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    region.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function init() {
    applyRestaurantBindings();
    renderCategoryPills();
    renderCombos();
    renderMenuGrid();
    renderGallery();
    renderReviews();
    syncAllCartUI();
    initHero3DScene();
    initScrollAndEffects();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
