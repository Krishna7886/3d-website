
/**
 * ==========================================================================
 * SRI DAKSHIN TIFFINS — APPLICATION & 3D INTERACTION ENGINE
 * ==========================================================================
 */

(function () {
  "use strict";

  const STORAGE_CART_KEY = "dakshin_tiffin_cart_v1";
  const STORAGE_CFG_KEY = "dakshin_tiffin_owner_preview_v1";
  const STORAGE_ORDERS_KEY = "dakshin_tiffin_orders_v1";
  const STORAGE_CUSTOMER_KEY = "dakshin_tiffin_customer_session_v1";
  const STORAGE_OWNER_KEY = "dakshin_tiffin_owner_session_v1";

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
  const customerBackdrop = document.getElementById("customer-portal-backdrop");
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
    // Auto-fill signed-in customer details if available
    const cust = loadCustomerSession();
    if (cust) {
      const nEl = document.getElementById("cust-name");
      const pEl = document.getElementById("cust-phone");
      const aEl = document.getElementById("cust-address");
      if (nEl && !nEl.value.trim()) nEl.value = cust.name || "";
      if (pEl && !pEl.value.trim()) pEl.value = cust.phone || "";
      if (aEl && !aEl.value.trim() && cust.address) aEl.value = cust.address;
    }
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
    else if (customerBackdrop && !customerBackdrop.hidden) closeCustomerPortal();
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

  // =========================================================================
  // 7B. GOOGLE SHEETS SYNC & ORDERS STORE
  // =========================================================================
  const DEFAULT_ORDERS = [
    {
      id: "SDT-1042",
      createdAt: "2026-12-17 08:15",
      customerName: "Ananya R.",
      phone: "9876501234",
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

  const syncChannel = typeof BroadcastChannel === "function" ? new BroadcastChannel("dakshin_tiffin_sync") : null;
  if (syncChannel) {
    syncChannel.addEventListener("message", () => {
      applyRestaurantBindings();
      renderCustomerOrders();
      renderOwnerOrdersTable();
    });
  }

  function loadOrdersStore() {
    try {
      const raw = localStorage.getItem(STORAGE_ORDERS_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(DEFAULT_ORDERS));
        return JSON.parse(JSON.stringify(DEFAULT_ORDERS));
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : JSON.parse(JSON.stringify(DEFAULT_ORDERS));
    } catch (_) {
      return JSON.parse(JSON.stringify(DEFAULT_ORDERS));
    }
  }

  function saveOrdersStore(orders) {
    try {
      localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
      if (syncChannel) syncChannel.postMessage({ type: "orders_updated" });
    } catch (_) {
      // ignore storage quota
    }
  }

  function getSheetWebAppUrl() {
    return (appConfig.googleSheets && appConfig.googleSheets.webAppUrl ? appConfig.googleSheets.webAppUrl : "").trim();
  }

  async function syncFromGoogleSheet(silent) {
    const url = getSheetWebAppUrl();
    if (!url) return false;
    try {
      const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}action=getAll`);
      const data = await res.json();
      if (!data || !data.ok) return false;
      if (Array.isArray(data.orders) && data.orders.length) {
        saveOrdersStore(data.orders);
      }
      if (data.prices || data.availability) {
        let changed = false;
        [...appConfig.menuItems, ...appConfig.combos].forEach((entry) => {
          if (data.prices && typeof data.prices[entry.id] === "number" && data.prices[entry.id] > 0) {
            if ("price" in entry) entry.price = data.prices[entry.id];
            if ("offerPrice" in entry) entry.offerPrice = data.prices[entry.id];
            changed = true;
          }
          if (data.availability && typeof data.availability[entry.id] === "boolean" && "available" in entry) {
            entry.available = data.availability[entry.id];
            changed = true;
          }
        });
        if (changed) {
          localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(appConfig));
          applyRestaurantBindings();
          syncAllCartUI();
        }
      }
      renderCustomerOrders();
      renderOwnerOrdersTable();
      if (!silent) showToast("Synced live data from Google Sheets.");
      return true;
    } catch (_) {
      if (!silent) showToast("Could not reach Apps Script Web App URL — using local sync.");
      return false;
    }
  }

  async function postToGoogleSheet(payload) {
    const url = getSheetWebAppUrl();
    if (!url) return false;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      return !!(data && data.ok);
    } catch (_) {
      return false;
    }
  }

  function createAndRecordOrder(details) {
    const totals = calculateTotals(details.orderType);
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const createdAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const itemsText = state.cart.map((item) => `${item.name} x ${item.qty}`).join(", ");
    const order = {
      id: `SDT-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt,
      customerName: details.name,
      phone: sanitizeDigits(details.phone) || details.phone,
      orderType: details.orderType,
      address: details.orderType === "Takeaway" ? "Counter Pickup" : details.address,
      landmark: details.landmark || "-",
      preferredTime: details.preferredTime,
      items: itemsText,
      subtotal: totals.subtotal,
      delivery: totals.deliveryCharge,
      total: totals.grandTotal,
      status: "Ordered",
      instructions: details.instructions || "None"
    };

    const orders = loadOrdersStore();
    orders.unshift(order);
    saveOrdersStore(orders);
    postToGoogleSheet({ action: "createOrder", order });
    renderCustomerOrders();
    renderOwnerOrdersTable();
    return order;
  }

  document.getElementById("checkout-close-btn").addEventListener("click", closeCheckoutModal);
  checkoutBackdrop.addEventListener("click", (e) => {
    if (e.target === checkoutBackdrop) closeCheckoutModal();
  });
  document.getElementById("checkout-back-cart-btn").addEventListener("click", () => {
    closeCheckoutModal();
    openCartDrawer();
  });
  document.getElementById("review-edit-details-btn").addEventListener("click", () => showCheckoutStep(1));

  const submitSheetBtn = document.getElementById("submit-sheet-order-btn");
  if (submitSheetBtn) {
    submitSheetBtn.addEventListener("click", () => {
      if (!state.currentOrderDetails || state.cart.length === 0) return;
      const order = createAndRecordOrder(state.currentOrderDetails);
      const statusMsg = document.getElementById("post-order-status-msg");
      if (statusMsg) {
        statusMsg.innerHTML = `Order <strong>${escapeHtml(order.id)}</strong> recorded (${escapeHtml(order.status)})! Track its status in the <strong>Customer Portal</strong>.`;
      }
      document.getElementById("post-wa-actions").hidden = false;
      showToast(`Order ${order.id} saved!`);
    });
  }

  document.getElementById("confirm-whatsapp-btn").addEventListener("click", () => {
    const waDigits = getValidWhatsAppNumber();
    if (!waDigits) {
      showToast("WhatsApp number missing in restaurant config.");
      return;
    }
    if (state.currentOrderDetails && state.cart.length > 0) {
      const order = createAndRecordOrder(state.currentOrderDetails);
      const statusMsg = document.getElementById("post-order-status-msg");
      if (statusMsg) {
        statusMsg.innerHTML = `Order <strong>${escapeHtml(order.id)}</strong> saved &amp; WhatsApp opened! Tap <strong>Send</strong> in WhatsApp to confirm.`;
      }
    }
    const msg = document.getElementById("whatsapp-message-preview").textContent;
    const url = `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    document.getElementById("post-wa-actions").hidden = false;
  });

  const postTrackerBtn = document.getElementById("post-open-tracker-btn");
  if (postTrackerBtn) {
    postTrackerBtn.addEventListener("click", () => {
      closeCheckoutModal();
      openCustomerPortal();
    });
  }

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
  // 9A. CUSTOMER LOGIN & LIVE ORDER TRACKER PORTAL
  // =========================================================================
  function loadCustomerSession() {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOMER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveCustomerSession(session) {
    try {
      if (session) localStorage.setItem(STORAGE_CUSTOMER_KEY, JSON.stringify(session));
      else localStorage.removeItem(STORAGE_CUSTOMER_KEY);
    } catch (_) {
      // ignore
    }
    syncHeaderPortalBadges();
  }

  function getStatusClass(status) {
    const s = String(status || "Ordered").toLowerCase().replace(/\s+/g, "");
    if (s === "preparing") return "status-preparing";
    if (s === "ontheway") return "status-ontheway";
    if (s === "delivered") return "status-delivered";
    if (s === "cancelled") return "status-cancelled";
    return "status-ordered";
  }

  function renderCustomerOrders() {
    const listEl = document.getElementById("customer-orders-list");
    if (!listEl) return;
    const cust = loadCustomerSession();
    const showAll = document.getElementById("customer-show-all-toggle")?.checked;
    const allOrders = loadOrdersStore();
    const custDigits = cust ? sanitizeDigits(cust.phone) : "";

    const orders = showAll || !custDigits
      ? allOrders
      : allOrders.filter((o) => sanitizeDigits(o.phone) === custDigits || o.phone === cust.phone);

    if (!orders.length) {
      listEl.innerHTML = `<div class="empty-state"><p>No orders found for <strong>${escapeHtml(cust?.phone || "your account")}</strong> yet. Place an order from the menu or toggle "Show all store demo orders".</p></div>`;
      return;
    }

    listEl.innerHTML = orders.map((o) => `
      <div class="portal-order-card">
        <div class="portal-order-top">
          <span class="portal-order-id">${escapeHtml(o.id)} &bull; ${escapeHtml(o.createdAt)}</span>
          <span class="status-badge ${getStatusClass(o.status)}">${escapeHtml(o.status)}</span>
        </div>
        <div><strong>${escapeHtml(o.items)}</strong></div>
        <div style="font-size:0.8rem;color:var(--muted);">
          ${escapeHtml(o.orderType)} &bull; ${escapeHtml(o.address)} &bull; <strong style="color:var(--yellow);">Rs. ${o.total}</strong>
        </div>
      </div>
    `).join("");
  }

  function syncCustomerPortalView() {
    const cust = loadCustomerSession();
    const form = document.getElementById("customer-login-form");
    const dash = document.getElementById("customer-dashboard-view");
    if (!form || !dash) return;

    if (cust) {
      form.hidden = true;
      dash.hidden = false;
      setText("customer-welcome-name", `Welcome, ${cust.name}`);
      setText("customer-welcome-phone", cust.phone + (cust.address ? ` • ${cust.address}` : ""));
      renderCustomerOrders();
    } else {
      form.hidden = false;
      dash.hidden = true;
    }
  }

  function openCustomerPortal() {
    closeMobileNav();
    syncCustomerPortalView();
    if (customerBackdrop) {
      customerBackdrop.hidden = false;
      document.body.classList.add("modal-open");
    }
  }

  function closeCustomerPortal() {
    if (customerBackdrop) customerBackdrop.hidden = true;
    document.body.classList.remove("modal-open");
  }

  // =========================================================================
  // 9B. OWNER / STAFF LOGIN, GOOGLE SHEETS ORDERS & PRICE STUDIO
  // =========================================================================
  function isOwnerLoggedIn() {
    try {
      return localStorage.getItem(STORAGE_OWNER_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function setOwnerLoggedIn(flag) {
    try {
      if (flag) localStorage.setItem(STORAGE_OWNER_KEY, "1");
      else localStorage.removeItem(STORAGE_OWNER_KEY);
    } catch (_) {
      // ignore
    }
    syncHeaderPortalBadges();
  }

  function renderOwnerOrdersTable() {
    const tbody = document.getElementById("owner-orders-tbody");
    if (!tbody) return;
    const orders = loadOrdersStore();

    setText("kpi-total-orders", String(orders.length));
    setText("kpi-pending-orders", String(orders.filter((o) => o.status === "Ordered" || o.status === "Preparing").length));
    setText("kpi-transit-orders", String(orders.filter((o) => o.status === "On the Way").length));
    setText("kpi-delivered-orders", String(orders.filter((o) => o.status === "Delivered").length));
    const totalRev = orders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    setText("kpi-total-revenue", `Rs. ${totalRev}`);

    const q = (document.getElementById("owner-order-search")?.value || "").trim().toLowerCase();
    const st = document.getElementById("owner-status-filter")?.value || "All";

    const filtered = orders.filter((o) => {
      const okSt = st === "All" || o.status === st;
      const okQ = !q || [o.id, o.customerName, o.phone, o.items, o.address].some((v) => String(v || "").toLowerCase().includes(q));
      return okSt && okQ;
    });

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:18px;">No orders match current filters.</td></tr>`;
      return;
    }

    const statuses = ["Ordered", "Preparing", "On the Way", "Delivered", "Cancelled"];
    tbody.innerHTML = filtered.map((o) => `
      <tr>
        <td style="color:var(--yellow);font-family:monospace;white-space:nowrap;">${escapeHtml(o.id)}</td>
        <td style="white-space:nowrap;color:var(--muted);">${escapeHtml(o.createdAt)}</td>
        <td><strong>${escapeHtml(o.customerName)}</strong></td>
        <td style="white-space:nowrap;">${escapeHtml(o.phone)}</td>
        <td><small>${escapeHtml(o.orderType)}</small><br/><span style="color:var(--muted);">${escapeHtml(o.address)}</span></td>
        <td>${escapeHtml(o.items)}</td>
        <td style="white-space:nowrap;color:var(--yellow);font-weight:700;">Rs. ${o.total}</td>
        <td>
          <select class="owner-status-select" data-order-status-id="${escapeHtml(o.id)}" aria-label="Status for ${escapeHtml(o.id)}">
            ${statuses.map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
          </select>
        </td>
      </tr>
    `).join("");

    tbody.querySelectorAll("[data-order-status-id]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const orderId = sel.dataset.orderStatusId;
        const newStatus = sel.value;
        const list = loadOrdersStore();
        const item = list.find((o) => o.id === orderId);
        if (item) {
          item.status = newStatus;
          saveOrdersStore(list);
          renderOwnerOrdersTable();
          renderCustomerOrders();
          postToGoogleSheet({ action: "updateStatus", orderId, status: newStatus });
          showToast(`${orderId} updated to ${newStatus}`);
        }
      });
    });
  }

  function renderOwnerPriceEditor() {
    const list = document.getElementById("owner-menu-editor");
    if (!list) return;
    list.innerHTML = "";

    appConfig.menuItems.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "owner-item-row";
      row.innerHTML = `
        <span><strong>${escapeHtml(item.name)}</strong><br/><small style="color:var(--muted);">${escapeHtml(item.category)}</small></span>
        <input type="number" min="1" step="1" value="${item.price}" data-owner-price="${idx}" aria-label="Price for ${escapeHtml(item.name)}" />
        <label style="display:flex;align-items:center;gap:5px;font-size:0.78rem;cursor:pointer;">
          <input type="checkbox" ${item.available !== false ? "checked" : ""} data-owner-avail="${idx}" />
          Avail
        </label>
      `;
      list.appendChild(row);
    });

    appConfig.combos.forEach((combo, cIdx) => {
      const row = document.createElement("div");
      row.className = "owner-item-row";
      row.innerHTML = `
        <span><strong>${escapeHtml(combo.name)}</strong><br/><small style="color:var(--yellow);">Combo Offer</small></span>
        <input type="number" min="1" step="1" value="${combo.offerPrice}" data-owner-combo-price="${cIdx}" aria-label="Offer price for ${escapeHtml(combo.name)}" />
        <button type="button" class="btn btn-outline btn-sm" data-save-single-combo="${cIdx}">Save</button>
      `;
      list.appendChild(row);
    });

    list.querySelectorAll("[data-owner-price], [data-owner-avail]").forEach((el) => {
      el.addEventListener("change", () => {
        collectOwnerFormIntoConfig();
        localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(appConfig));
        applyRestaurantBindings();
        syncAllCartUI();
        const idx = Number(el.dataset.ownerPrice ?? el.dataset.ownerAvail);
        const item = appConfig.menuItems[idx];
        if (item) {
          postToGoogleSheet({ action: "updatePrice", itemId: item.id, price: item.price, available: item.available !== false });
          showToast(`Updated ${item.name} -> Rs. ${item.price}`);
        }
      });
    });

    list.querySelectorAll("[data-save-single-combo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cIdx = Number(btn.dataset.saveSingleCombo);
        const inp = list.querySelector(`[data-owner-combo-price="${cIdx}"]`);
        const val = Math.max(1, Math.round(Number(inp.value) || 1));
        if (appConfig.combos[cIdx]) {
          appConfig.combos[cIdx].offerPrice = val;
          localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(appConfig));
          applyRestaurantBindings();
          syncAllCartUI();
          postToGoogleSheet({ action: "updatePrice", itemId: appConfig.combos[cIdx].id, price: val, available: true });
          showToast(`Updated ${appConfig.combos[cIdx].name} -> Rs. ${val}`);
        }
      });
    });
  }

  function populateOwnerStoreInputs() {
    const r = appConfig.restaurant;
    document.getElementById("cfg-name").value = r.name;
    document.getElementById("cfg-whatsapp").value = r.whatsappNumber;
    document.getElementById("cfg-hours").value = r.openingHours;
    document.getElementById("cfg-delivery").value = r.deliveryCharge;
    document.getElementById("cfg-address").value = r.address;
    const gsInput = document.getElementById("cfg-gsheet-webapp");
    if (gsInput) gsInput.value = getSheetWebAppUrl();
  }

  function syncOwnerPortalView() {
    const logged = isOwnerLoggedIn();
    const form = document.getElementById("owner-login-form");
    const dash = document.getElementById("owner-dashboard-view");
    if (!form || !dash) return;
    form.hidden = logged;
    dash.hidden = !logged;
    if (logged) {
      populateOwnerStoreInputs();
      renderOwnerOrdersTable();
      renderOwnerPriceEditor();
    }
  }

  function openOwnerModal() {
    closeMobileNav();
    syncOwnerPortalView();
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
    const gsInput = document.getElementById("cfg-gsheet-webapp");
    if (gsInput) {
      if (!appConfig.googleSheets) appConfig.googleSheets = {};
      appConfig.googleSheets.webAppUrl = gsInput.value.trim();
    }

    document.querySelectorAll("[data-owner-price]").forEach((input) => {
      const idx = Number(input.dataset.ownerPrice);
      const val = Math.max(1, Math.round(Number(input.value) || 1));
      if (appConfig.menuItems[idx]) appConfig.menuItems[idx].price = val;
    });
    document.querySelectorAll("[data-owner-avail]").forEach((cb) => {
      const idx = Number(cb.dataset.ownerAvail);
      if (appConfig.menuItems[idx]) appConfig.menuItems[idx].available = cb.checked;
    });
    document.querySelectorAll("[data-owner-combo-price]").forEach((input) => {
      const cIdx = Number(input.dataset.ownerComboPrice);
      const val = Math.max(1, Math.round(Number(input.value) || 1));
      if (appConfig.combos[cIdx]) appConfig.combos[cIdx].offerPrice = val;
    });
  }

  function syncHeaderPortalBadges() {
    const cust = loadCustomerSession();
    const custLabel = document.getElementById("header-customer-label");
    if (custLabel) custLabel.textContent = cust ? cust.name.split(" ")[0] : "Customer";

    const ownerLabel = document.getElementById("header-owner-label");
    if (ownerLabel) ownerLabel.textContent = isOwnerLoggedIn() ? "Owner ✓" : "Owner";
  }

  function initPortals() {
    syncHeaderPortalBadges();

    // Portal open triggers
    ["open-customer-portal-btn", "mobile-customer-portal-btn", "footer-customer-portal-btn"].forEach((id) => {
      document.getElementById(id)?.addEventListener("click", openCustomerPortal);
    });
    ["open-owner-portal-btn", "mobile-owner-portal-btn", "open-owner-config-btn"].forEach((id) => {
      document.getElementById(id)?.addEventListener("click", openOwnerModal);
    });

    document.getElementById("customer-portal-close-btn")?.addEventListener("click", closeCustomerPortal);
    customerBackdrop?.addEventListener("click", (e) => {
      if (e.target === customerBackdrop) closeCustomerPortal();
    });

    document.getElementById("customer-demo-fill-btn")?.addEventListener("click", () => {
      document.getElementById("cust-login-name").value = "Ananya R.";
      document.getElementById("cust-login-phone").value = "9876501234";
      document.getElementById("cust-login-pass").value = "1234";
      document.getElementById("cust-login-addr").value = "18 Luz Church Road, Malleswaram";
    });

    document.getElementById("customer-login-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("cust-login-name").value.trim();
      const phone = document.getElementById("cust-login-phone").value.trim();
      const pass = document.getElementById("cust-login-pass").value.trim();
      const address = document.getElementById("cust-login-addr").value.trim();
      const err = document.getElementById("customer-login-error");

      if (name.length < 2 || phone.length < 4 || pass.length < 3) {
        err.textContent = "Please enter your name, mobile/email, and passcode (min 3 characters).";
        return;
      }
      err.textContent = "";
      saveCustomerSession({ name, phone, address });
      syncCustomerPortalView();
      showToast(`Signed in as ${name}`);
    });

    document.getElementById("customer-logout-btn")?.addEventListener("click", () => {
      saveCustomerSession(null);
      syncCustomerPortalView();
      showToast("Signed out from Customer Portal.");
    });

    document.getElementById("customer-refresh-orders-btn")?.addEventListener("click", async () => {
      await syncFromGoogleSheet(false);
      renderCustomerOrders();
    });
    document.getElementById("customer-show-all-toggle")?.addEventListener("change", renderCustomerOrders);

    // Owner login & dashboard controls
    document.getElementById("owner-close-btn")?.addEventListener("click", closeOwnerModal);
    ownerBackdrop?.addEventListener("click", (e) => {
      if (e.target === ownerBackdrop) closeOwnerModal();
    });

    document.getElementById("owner-demo-fill-btn")?.addEventListener("click", () => {
      document.getElementById("owner-login-id").value = "owner@sridakshin.in";
      document.getElementById("owner-login-pass").value = "admin123";
    });

    document.getElementById("owner-login-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("owner-login-id").value.trim().toLowerCase();
      const pass = document.getElementById("owner-login-pass").value.trim();
      const err = document.getElementById("owner-login-error");
      if ((id === "owner@sridakshin.in" || id === "owner") && pass === "admin123") {
        err.textContent = "";
        setOwnerLoggedIn(true);
        syncOwnerPortalView();
        syncFromGoogleSheet(true);
        showToast("Signed in to Owner Studio.");
      } else {
        err.textContent = "Invalid Owner credentials. Use owner@sridakshin.in / admin123.";
      }
    });

    document.getElementById("owner-logout-btn")?.addEventListener("click", () => {
      setOwnerLoggedIn(false);
      syncOwnerPortalView();
      showToast("Signed out from Owner Studio.");
    });

    document.querySelectorAll("[data-owner-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.ownerTab;
        document.querySelectorAll("[data-owner-tab]").forEach((t) => t.classList.toggle("active", t === tab));
        ["orders", "prices", "sheets"].forEach((name) => {
          const panel = document.getElementById(`owner-panel-${name}`);
          if (panel) panel.hidden = name !== target;
        });
      });
    });

    document.getElementById("owner-order-search")?.addEventListener("input", renderOwnerOrdersTable);
    document.getElementById("owner-status-filter")?.addEventListener("change", renderOwnerOrdersTable);
    document.getElementById("owner-sync-orders-btn")?.addEventListener("click", () => syncFromGoogleSheet(false));

    document.getElementById("owner-export-csv-btn")?.addEventListener("click", () => {
      const orders = loadOrdersStore();
      const header = ["Order ID", "Timestamp", "Customer Name", "Phone", "Order Type", "Address", "Landmark", "Preferred Time", "Items", "Subtotal", "Delivery", "Grand Total", "Status", "Instructions"];
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [header.map(esc).join(",")].concat(
        orders.map((o) => [o.id, o.createdAt, o.customerName, o.phone, o.orderType, o.address, o.landmark, o.preferredTime, o.items, o.subtotal, o.delivery, o.total, o.status, o.instructions].map(esc).join(","))
      );
      const blob = new Blob([rows.join("\n")], { type: "text/csv" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "sri-dakshin-orders.csv";
      a.click();
      URL.revokeObjectURL(a.href);
      showToast("Exported orders CSV.");
    });

    document.getElementById("cfg-save-webapp-btn")?.addEventListener("click", async () => {
      collectOwnerFormIntoConfig();
      localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(appConfig));
      const ok = await syncFromGoogleSheet(false);
      if (!ok && !getSheetWebAppUrl()) showToast("Web App URL cleared — using local sheet sync.");
    });

    document.getElementById("owner-save-preview-btn")?.addEventListener("click", () => {
      collectOwnerFormIntoConfig();
      localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(appConfig));
      applyRestaurantBindings();
      syncAllCartUI();
      showToast("Store settings & prices saved.");
    });

    document.getElementById("owner-reset-btn")?.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_CFG_KEY);
      appConfig = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
      applyRestaurantBindings();
      syncAllCartUI();
      syncOwnerPortalView();
      showToast("Reset to default config.js values.");
    });

    document.getElementById("owner-download-btn")?.addEventListener("click", () => {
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
  }

  // =========================================================================
  // 10. INTERACTIVE 3D SOUTH INDIAN PLATTER (BLENDER GLB + STEAM + HOVER)
  // =========================================================================
  function initHero3DScene() {
    const canvas = document.getElementById("hero-3d-canvas");
    const fallback = document.getElementById("hero-3d-fallback");
    const stage = document.getElementById("hero-3d-stage");
    const hint = document.getElementById("stage-hint");
    const loaderEl = document.getElementById("hero-3d-loader");
    const dishCard = document.getElementById("stage-dish-card");
    const dishBadge = document.getElementById("stage-dish-badge");
    const dishTitle = document.getElementById("stage-dish-title");
    const dishDesc = document.getElementById("stage-dish-desc");
    const dishAddBtn = document.getElementById("stage-dish-add");

    if (!canvas || typeof THREE === "undefined" || typeof THREE.GLTFLoader !== "function") {
      if (loaderEl) loaderEl.classList.add("hidden");
      if (fallback) fallback.hidden = false;
      if (hint) hint.textContent = "Freshly plated South Indian classics";
      return;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch (_) {
      if (loaderEl) loaderEl.classList.add("hidden");
      if (fallback) fallback.hidden = false;
      return;
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();

    const initialAspect = (stage.clientWidth || 400) / Math.max(1, stage.clientHeight || 360);
    const camera = new THREE.PerspectiveCamera(36, initialAspect, 0.1, 100);
    camera.position.set(0, 4.3, 4.8);
    camera.lookAt(0, 0.15, 0);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Procedural Warm Studio Environment Map for realistic Brass & Liquid reflections
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x2b241d);

      const box1 = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff5e0, side: THREE.DoubleSide })
      );
      box1.position.set(-4, 5, 4);
      box1.lookAt(0, 0, 0);
      envScene.add(box1);

      const box2 = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd79a, side: THREE.DoubleSide })
      );
      box2.position.set(5, 3, -3);
      box2.lookAt(0, 0, 0);
      envScene.add(box2);

      const floorBounce = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 12),
        new THREE.MeshBasicMaterial({ color: 0x4b5c3b, side: THREE.DoubleSide })
      );
      floorBounce.rotation.x = -Math.PI / 2;
      floorBounce.position.y = -3;
      envScene.add(floorBounce);

      scene.environment = pmrem.fromScene(envScene, 0.04).texture;
      pmrem.dispose();
    } catch (_) {
      // Safe fallback if PMREM unsupported
    }

    // Warm sunlit food-photography lighting
    const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0x3b2a1a, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff3dc, 1.55);
    keyLight.position.set(-3.5, 7.0, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -3.5;
    keyLight.shadow.camera.right = 3.5;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -3.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xfff8ef, 0.65);
    fillLight.position.set(4.5, 4.0, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffbe6b, 0.9);
    rimLight.position.set(1.5, 4.5, -5.0);
    scene.add(rimLight);

    const platterGroup = new THREE.Group();
    scene.add(platterGroup);

    // Ground contact shadow catcher underneath the platter
    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 48),
      new THREE.ShadowMaterial({ opacity: 0.18 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.01;
    shadowPlane.receiveShadow = true;
    platterGroup.add(shadowPlane);

    // Dish metadata for per-object interactivity & menu integration
    const DISH_INFO = {
      dosa: {
        view: "dosa",
        badge: "Crispy Roast",
        title: "Masala Dosa",
        desc: "Golden spiral-rolled crepe with spiced potato palya inside",
        menuId: "masala-dosa"
      },
      idli: {
        view: "idli",
        badge: "Steamed Trio",
        title: "Soft Idli (3 Pcs)",
        desc: "Fluffy fermented rice cakes steamed to airy perfection",
        menuId: "plain-idli"
      },
      vada: {
        view: "idli",
        badge: "Golden Crunch",
        title: "Medu Vada",
        desc: "Crispy urad dal savoury donut spiced with black pepper",
        menuId: "medu-vada"
      },
      sambar: {
        view: "sambar",
        badge: "Hot & Tangy",
        title: "Drumstick Sambar",
        desc: "Simmered toor dal stew with moringa, tomato & curry leaves",
        menuId: null
      },
      chutney: {
        view: "sambar",
        badge: "Fresh Ground",
        title: "Coconut Chutney",
        desc: "Creamy coconut paste tempered with mustard & curry leaves",
        menuId: null
      },
      coffee: {
        view: "coffee",
        badge: "Brass Tumbler",
        title: "Madras Filter Kaapi",
        desc: "Steaming Chikmagalur decoction frothed in a brushed brass tumbler",
        menuId: "filter-coffee"
      },
      leaf: {
        view: "platter",
        badge: "Traditional",
        title: "Fresh Banana Leaf",
        desc: "Aromatic tropical leaf lining that enhances warm tiffins",
        menuId: null
      },
      plate: {
        view: "platter",
        badge: "Handcrafted",
        title: "Terracotta Platter",
        desc: "Hand-painted earthenware plate with traditional white border",
        menuId: null
      }
    };

    const ROOT_TO_DISH_KEY = {
      MasalaDosa: "dosa",
      Idli_1: "idli",
      Idli_2: "idli",
      Idli_3: "idli",
      MeduVada: "vada",
      SambarBowl: "sambar",
      ChutneyBowl: "chutney",
      BrassTumbler: "coffee",
      BananaLeaf: "leaf",
      TerracottaPlate: "plate"
    };

    const LIFTABLE_KEYS = new Set(["dosa", "idli", "vada", "sambar", "chutney", "coffee"]);

    // State for interactive dishes, raycasting, steam particles & camera views
    const interactiveMeshes = [];
    const interactiveRoots = new Map(); // rootObject -> { key, basePos, baseScale, lift, bounceVel, meshes }
    const dishLocalCenters = {};
    const steamSystems = [];
    let spiceMotes = null;
    let activeView = "platter";
    let hoveredRoot = null;
    let selectedDishKey = null;
    let currentMenuId = null;

    function updateDishCard(dishKey) {
      if (!dishCard) return;
      const info = DISH_INFO[dishKey];
      if (!info) {
        dishCard.hidden = true;
        currentMenuId = null;
        return;
      }
      dishBadge.textContent = info.badge;
      dishTitle.textContent = info.title;
      dishDesc.textContent = info.desc;
      currentMenuId = info.menuId;
      if (dishAddBtn) {
        const catalogItem = info.menuId ? findCatalogItem(info.menuId) : null;
        if (catalogItem && catalogItem.available !== false) {
          dishAddBtn.textContent = `+ Add ₹${catalogItem.price}`;
          dishAddBtn.hidden = false;
        } else {
          dishAddBtn.hidden = true;
        }
      }
      dishCard.hidden = false;
    }

    if (dishAddBtn) {
      dishAddBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (currentMenuId) addToCart(currentMenuId);
      });
    }

    // Create soft radial smoke/steam sprite texture
    function createSmokeTexture() {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext("2d");
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0, "rgba(255, 252, 245, 0.72)");
      g.addColorStop(0.38, "rgba(255, 248, 236, 0.36)");
      g.addColorStop(0.72, "rgba(255, 245, 230, 0.10)");
      g.addColorStop(1, "rgba(255, 245, 230, 0.0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    }

    const smokeTex = createSmokeTexture();

    function createSteamPlume(originVec, count, spread, maxRise, baseSize, speed) {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const phases = [];
      for (let i = 0; i < count; i++) {
        phases.push({
          age: Math.random(),
          swayFreq: 1.4 + Math.random() * 1.4,
          swayAmp: spread * (0.6 + Math.random() * 0.9),
          offsetAngle: Math.random() * Math.PI * 2,
          rOffset: Math.random() * spread * 0.55
        });
        positions[i * 3] = originVec.x;
        positions[i * 3 + 1] = originVec.y;
        positions[i * 3 + 2] = originVec.z;
        colors[i * 3] = 1.0;
        colors[i * 3 + 1] = 0.98;
        colors[i * 3 + 2] = 0.94;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.PointsMaterial({
        size: baseSize,
        map: smokeTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        vertexColors: true,
        blending: THREE.NormalBlending
      });
      const points = new THREE.Points(geo, mat);
      points.renderOrder = 5;
      platterGroup.add(points);
      steamSystems.push({ points, geo, origin: originVec.clone(), phases, maxRise, speed, count });
    }

    function createSpiceMotes() {
      const count = 26;
      const positions = new Float32Array(count * 3);
      const motes = [];
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const rad = 1.9 + Math.random() * 0.9;
        const y = 0.35 + Math.random() * 1.1;
        motes.push({ angle, rad, y, speed: 0.18 + Math.random() * 0.22, bobOffset: Math.random() * Math.PI * 2 });
        positions[i * 3] = Math.cos(angle) * rad;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(angle) * rad;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.13,
        map: smokeTex,
        color: 0xffd27a,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      spiceMotes = { points: new THREE.Points(geo, mat), geo, motes, count };
      platterGroup.add(spiceMotes.points);
    }

    function findLogicalRoot(obj) {
      let cur = obj;
      while (cur && cur !== platterGroup) {
        if (ROOT_TO_DISH_KEY[cur.name]) return cur;
        cur = cur.parent;
      }
      return null;
    }

    // Responsive camera distance helper
    function getResponsiveDistScale() {
      const w = stage.clientWidth || 400;
      const h = stage.clientHeight || 360;
      const aspect = w / Math.max(1, h);
      if (w < 420) return 1.26;
      if (aspect < 1.05) return 1.20;
      if (aspect > 1.45) return 1.02;
      return 1.08;
    }

    const baseCameraViews = {
      platter: { offset: new THREE.Vector3(0.0, 5.05, 5.35), target: new THREE.Vector3(0.0, 0.22, -0.05) },
      dosa: { offset: new THREE.Vector3(0.55, 3.35, 3.75), target: new THREE.Vector3(0.65, 0.35, 0.12) },
      idli: { offset: new THREE.Vector3(-0.35, 3.25, 3.75), target: new THREE.Vector3(-0.32, 0.25, 0.25) },
      sambar: { offset: new THREE.Vector3(0.10, 3.35, 3.55), target: new THREE.Vector3(0.0, 0.30, -0.45) },
      coffee: { offset: new THREE.Vector3(-0.45, 3.15, 3.55), target: new THREE.Vector3(-0.65, 0.45, -1.05) }
    };

    let userZoom = 1.0;
    let targetCamPos = baseCameraViews.platter.offset.clone().multiplyScalar(getResponsiveDistScale());
    let targetLookAt = baseCameraViews.platter.target.clone();
    const currentLookAt = targetLookAt.clone();
    let targetRotY = 0.08;
    let currentRotY = 0.08;
    let targetTiltX = 0.0;
    let currentTiltX = 0.0;

    function focusView(viewName, dishKeyForCard) {
      activeView = viewName;
      document.querySelectorAll(".stage-chip").forEach((c) => {
        c.classList.toggle("active", c.dataset.view === viewName);
      });

      const dScale = getResponsiveDistScale() * userZoom;
      const preset = baseCameraViews[viewName] || baseCameraViews.platter;

      // Blend dish center slightly toward platter center so neighboring items stay easy to reach
      const platterCenter = new THREE.Vector3(0, 0.22, -0.05);
      let localTarget = preset.target.clone();
      if (viewName === "dosa" && dishLocalCenters.dosa) {
        localTarget = dishLocalCenters.dosa.clone().lerp(platterCenter, 0.38);
      } else if (viewName === "idli" && dishLocalCenters.idli && dishLocalCenters.vada) {
        localTarget = dishLocalCenters.idli.clone().lerp(dishLocalCenters.vada, 0.45).lerp(platterCenter, 0.35);
      } else if (viewName === "sambar" && dishLocalCenters.sambar && dishLocalCenters.chutney) {
        localTarget = dishLocalCenters.sambar.clone().lerp(dishLocalCenters.chutney, 0.35).lerp(platterCenter, 0.35);
      } else if (viewName === "coffee" && dishLocalCenters.coffee) {
        localTarget = dishLocalCenters.coffee.clone().lerp(platterCenter, 0.38);
      }

      const cosR = Math.cos(currentRotY);
      const sinR = Math.sin(currentRotY);
      const worldTarget = new THREE.Vector3(
        localTarget.x * cosR + localTarget.z * sinR,
        localTarget.y,
        -localTarget.x * sinR + localTarget.z * cosR
      );

      const viewDir = preset.offset.clone().sub(preset.target).multiplyScalar(dScale);
      targetLookAt = worldTarget;
      targetCamPos = worldTarget.clone().add(viewDir);

      if (dishKeyForCard) {
        selectedDishKey = dishKeyForCard;
        updateDishCard(dishKeyForCard);
      } else if (viewName === "platter") {
        selectedDishKey = null;
        if (dishCard) dishCard.hidden = true;
      }
    }

    // Load Blender-generated platter.glb (supports both HTTP/GitHub Pages and offline file://)
    const gltfLoader = new THREE.GLTFLoader();

    function showFallback() {
      if (loaderEl) loaderEl.classList.add("hidden");
      if (fallback) fallback.hidden = false;
    }

    function onGltfLoaded(gltf) {
        const model = gltf.scene;

        // Normalize scale & center onto stage (measure in clean unrotated platterGroup space)
        const savedRotY = platterGroup.rotation.y;
        const savedRotX = platterGroup.rotation.x;
        const savedPosY = platterGroup.position.y;
        platterGroup.rotation.set(0, 0, 0);
        platterGroup.position.set(0, 0, 0);
        platterGroup.updateMatrixWorld(true);

        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        const maxHoriz = Math.max(rawSize.x, rawSize.z) || 0.38;
        const normScale = 3.55 / maxHoriz;
        model.scale.setScalar(normScale);

        model.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(model);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);
        model.position.set(-center.x, -scaledBox.min.y, -center.z);
        platterGroup.add(model);
        model.updateMatrixWorld(true);

        // Register meshes, shadows, PBR settings, and logical dish roots
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.material) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              mats.forEach((m) => {
                if (m.metalness > 0.5) {
                  m.envMapIntensity = 1.35;
                } else {
                  m.envMapIntensity = 0.55;
                }
                m.needsUpdate = true;
              });
            }
            const root = findLogicalRoot(child);
            if (root) {
              child.userData.dishRoot = root;
              interactiveMeshes.push(child);
              if (!interactiveRoots.has(root)) {
                interactiveRoots.set(root, {
                  key: ROOT_TO_DISH_KEY[root.name],
                  basePos: root.position.clone(),
                  baseScale: root.scale.clone(),
                  bulge: 0,
                  bulgeVel: 0,
                  meshes: []
                });
              }
              interactiveRoots.get(root).meshes.push(child);
            }
          }
        });

        // Compute dynamic local centers for each dish (for camera focus & 3D steam plumes!)
        const accumByKey = {};
        interactiveRoots.forEach((meta, root) => {
          const box = new THREE.Box3().setFromObject(root);
          const c = new THREE.Vector3();
          box.getCenter(c);
          const top = new THREE.Vector3(c.x, box.max.y, c.z);
          if (!accumByKey[meta.key]) {
            accumByKey[meta.key] = { centerSum: c.clone(), topMax: top.clone(), count: 1 };
          } else {
            accumByKey[meta.key].centerSum.add(c);
            accumByKey[meta.key].topMax.y = Math.max(accumByKey[meta.key].topMax.y, top.y);
            accumByKey[meta.key].count += 1;
          }
        });

        Object.keys(accumByKey).forEach((k) => {
          const entry = accumByKey[k];
          dishLocalCenters[k] = entry.centerSum.divideScalar(entry.count);
        });

        // Spawn 3D rising steam/smoke plumes right above the hot dishes!
        if (!prefersReducedMotion) {
          if (accumByKey.coffee) {
            const p = dishLocalCenters.coffee.clone();
            p.y = accumByKey.coffee.topMax.y + 0.02;
            createSteamPlume(p, 26, 0.24, 1.45, 0.42, 0.36);
          }
          if (accumByKey.sambar) {
            const p = dishLocalCenters.sambar.clone();
            p.y = accumByKey.sambar.topMax.y + 0.02;
            createSteamPlume(p, 22, 0.26, 1.25, 0.40, 0.30);
          }
          if (accumByKey.idli) {
            const p = dishLocalCenters.idli.clone();
            p.y = accumByKey.idli.topMax.y + 0.02;
            createSteamPlume(p, 18, 0.38, 1.05, 0.44, 0.24);
          }
          if (accumByKey.dosa) {
            const p = dishLocalCenters.dosa.clone();
            p.y = accumByKey.dosa.topMax.y - 0.05;
            createSteamPlume(p, 16, 0.34, 0.95, 0.42, 0.22);
          }
          createSpiceMotes();
        }

        platterGroup.rotation.y = savedRotY;
        platterGroup.rotation.x = savedRotX;
        platterGroup.position.y = savedPosY;
        if (loaderEl) loaderEl.classList.add("hidden");
        focusView("platter", null);
    }

    function loadViaDataScript() {
      if (window.__PLATTER_GLB_B64__) {
        parseB64Glb(window.__PLATTER_GLB_B64__);
        return;
      }
      const s = document.createElement("script");
      s.src = "assets/platter.data.js";
      s.onload = () => {
        if (window.__PLATTER_GLB_B64__) {
          parseB64Glb(window.__PLATTER_GLB_B64__);
        } else {
          showFallback();
        }
      };
      s.onerror = showFallback;
      document.body.appendChild(s);
    }

    function parseB64Glb(b64) {
      try {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        gltfLoader.parse(bytes.buffer, "", onGltfLoaded, showFallback);
      } catch (_) {
        showFallback();
      }
    }

    if (window.location.protocol === "file:") {
      loadViaDataScript();
    } else {
      gltfLoader.load("assets/platter.glb", onGltfLoaded, undefined, loadViaDataScript);
    }

    // Interactive View Chips
    document.querySelectorAll(".stage-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const view = chip.dataset.view || "platter";
        const cardMap = {
          dosa: "dosa",
          idli: "idli",
          sambar: "sambar",
          coffee: "coffee",
          platter: null
        };
        focusView(view, cardMap[view]);
      });
    });

    // Raycasting for per-object hover & tap responsiveness
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    function hitTestDish(clientX, clientY) {
      if (!interactiveMeshes.length) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (!hits.length) return null;
      return hits[0].object.userData.dishRoot || null;
    }

    // Drag to rotate + vertical tilt + wheel zoom + click/tap to focus individual items
    let isDragging = false;
    let isPointerInStage = false;
    let lastInteractTime = 0;
    let dragDistance = 0;
    let prevX = 0;
    let prevY = 0;

    stage.addEventListener("pointerenter", () => {
      isPointerInStage = true;
    });
    stage.addEventListener("pointerleave", () => {
      isPointerInStage = false;
      hoveredRoot = null;
    });

    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      lastInteractTime = performance.now();
      userZoom = Math.max(0.72, Math.min(1.45, userZoom + e.deltaY * 0.0008));
      focusView(activeView, selectedDishKey);
    }, { passive: false });

    canvas.addEventListener("dblclick", () => {
      userZoom = 1.0;
      targetTiltX = 0.0;
      focusView("platter", null);
    });

    canvas.addEventListener("pointerdown", (e) => {
      isDragging = true;
      lastInteractTime = performance.now();
      dragDistance = 0;
      prevX = e.clientX;
      prevY = e.clientY;
    });

    window.addEventListener("pointerup", (e) => {
      if (!isDragging) return;
      isDragging = false;
      lastInteractTime = performance.now();
      if (dragDistance < 7) {
        const hitRoot = hitTestDish(e.clientX, e.clientY);
        if (hitRoot && interactiveRoots.has(hitRoot)) {
          const meta = interactiveRoots.get(hitRoot);
          if (LIFTABLE_KEYS.has(meta.key)) {
            meta.bulgeVel = 0.95;
          }
          const info = DISH_INFO[meta.key];
          if (info) {
            focusView(info.view, meta.key);
          }
        } else {
          // Clicking empty area resets cleanly to Full Platter view
          userZoom = 1.0;
          focusView("platter", null);
        }
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (isDragging) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        dragDistance += Math.hypot(dx, dy);
        prevX = e.clientX;
        prevY = e.clientY;
        targetRotY += dx * 0.0095;
        targetTiltX = Math.max(-0.22, Math.min(0.28, targetTiltX + dy * 0.0035));
        canvas.style.cursor = "grabbing";
        return;
      }

      if (e.pointerType === "mouse") {
        const hitRoot = hitTestDish(e.clientX, e.clientY);
        hoveredRoot = hitRoot;
        if (hitRoot && interactiveRoots.has(hitRoot)) {
          const meta = interactiveRoots.get(hitRoot);
          canvas.style.cursor = "pointer";
          updateDishCard(meta.key);
        } else {
          canvas.style.cursor = "grab";
          if (selectedDishKey) {
            updateDishCard(selectedDishKey);
          } else if (dishCard) {
            dishCard.hidden = true;
          }
        }
      }
    });

    canvas.addEventListener("pointerleave", () => {
      hoveredRoot = null;
      if (!isDragging) {
        canvas.style.cursor = "grab";
        if (selectedDishKey) {
          updateDishCard(selectedDishKey);
        } else if (dishCard) {
          dishCard.hidden = true;
        }
      }
    });

    // Resize Observer (recalculates aspect & responsive framing)
    const resizeObserver = new ResizeObserver(() => {
      if (!stage.clientWidth || !stage.clientHeight) return;
      camera.aspect = stage.clientWidth / stage.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(stage.clientWidth, stage.clientHeight, false);
      if (activeView === "platter") {
        focusView("platter", selectedDishKey);
      }
    });
    resizeObserver.observe(stage);

    // Pause animation loop when hero is scrolled out of view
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

      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      const idleSinceInteract = performance.now() - lastInteractTime > 1800;

      // Never spin away while the pointer is hovering inside the stage!
      if (!prefersReducedMotion && !isDragging && !isPointerInStage && !hoveredRoot && activeView === "platter" && idleSinceInteract) {
        targetRotY += 0.0020;
      }

      currentRotY += (targetRotY - currentRotY) * 0.10;
      currentTiltX += (targetTiltX - currentTiltX) * 0.10;
      platterGroup.rotation.y = currentRotY;
      platterGroup.rotation.x = currentTiltX;

      if (!prefersReducedMotion && !isPointerInStage) {
        platterGroup.position.y = Math.sin(t * 1.35) * 0.025;
      } else {
        platterGroup.position.y += (0 - platterGroup.position.y) * 0.12;
      }

      // Grounded appetizing bulge + warm subtle highlight (stays anchored on leaf under cursor)
      interactiveRoots.forEach((meta, root) => {
        const isHovered = root === hoveredRoot;
        const canBulge = LIFTABLE_KEYS.has(meta.key);
        const goalBulge = canBulge && isHovered ? 0.075 : 0.0;

        meta.bulgeVel += (goalBulge - meta.bulge) * 180 * dt;
        meta.bulgeVel *= Math.exp(-13 * dt);
        meta.bulge += meta.bulgeVel * dt;

        const b = Math.max(-0.02, meta.bulge);
        // Tiny grounded pop + noticeable plump bulge (1.0 -> 1.075x)
        root.position.y = meta.basePos.y + b * 0.25;
        const sx = 1.0 + b;
        const sy = 1.0 + b * 1.25;
        root.scale.set(meta.baseScale.x * sx, meta.baseScale.y * sy, meta.baseScale.z * sx);

        // Subtle warm highlight on hovered dish
        const emissiveVal = canBulge && isHovered ? 0x261400 : 0x000000;
        meta.meshes.forEach((m) => {
          if (m.material && m.material.emissive) {
            m.material.emissive.setHex(emissiveVal);
          }
        });
      });

      // Animate 3D rising steam/smoke plumes
      steamSystems.forEach((sys) => {
        const posArr = sys.geo.attributes.position.array;
        const colArr = sys.geo.attributes.color.array;
        for (let i = 0; i < sys.count; i++) {
          const ph = sys.phases[i];
          ph.age = (ph.age + dt * sys.speed) % 1.0;
          const a = ph.age;
          const fade = Math.sin(a * Math.PI); // 0 -> 1 -> 0 smooth lifecycle
          const spreadFactor = 1.0 + a * 1.6;
          const swirlAngle = ph.offsetAngle + t * ph.swayFreq + a * 2.4;

          posArr[i * 3] = sys.origin.x + Math.cos(swirlAngle) * ph.rOffset * spreadFactor + Math.sin(t * 1.2 + i) * ph.swayAmp * a;
          posArr[i * 3 + 1] = sys.origin.y + a * sys.maxRise;
          posArr[i * 3 + 2] = sys.origin.z + Math.sin(swirlAngle) * ph.rOffset * spreadFactor;

          const brightness = 0.65 + 0.35 * fade;
          colArr[i * 3] = brightness;
          colArr[i * 3 + 1] = brightness * 0.97;
          colArr[i * 3 + 2] = brightness * 0.92;
        }
        sys.geo.attributes.position.needsUpdate = true;
        sys.geo.attributes.color.needsUpdate = true;
      });

      // Animate warm floating spice/ghee motes
      if (spiceMotes) {
        const arr = spiceMotes.geo.attributes.position.array;
        for (let i = 0; i < spiceMotes.count; i++) {
          const m = spiceMotes.motes[i];
          const ang = m.angle + t * m.speed;
          arr[i * 3] = Math.cos(ang) * m.rad;
          arr[i * 3 + 1] = m.y + Math.sin(t * 1.8 + m.bobOffset) * 0.14;
          arr[i * 3 + 2] = Math.sin(ang) * m.rad;
        }
        spiceMotes.geo.attributes.position.needsUpdate = true;
      }

      camera.position.lerp(targetCamPos, 0.08);
      currentLookAt.lerp(targetLookAt, 0.08);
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
    initPortals();
    syncFromGoogleSheet(true);
    initHero3DScene();
    initScrollAndEffects();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
