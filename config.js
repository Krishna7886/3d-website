/**
 * ==========================================================================
 * RESTAURANT CONFIGURATION FILE (OWNER EDITABLE)
 * Update your restaurant details, WhatsApp number, delivery fees, menu items,
 * combos, gallery images, and verified customer reviews below.
 * ==========================================================================
 */

window.TIFFIN_CONFIG = {
  restaurant: {
    name: "Sri Dakshin Tiffins",
    tagline: "Authentic South Indian Tiffins",
    todaySpecial: "Today: Ghee Roast & Filter Kaapi",
    openingHours: "Daily: 6:30 AM – 10:30 PM",
    address: "42 Temple Road, Malleswaram, Bengaluru 560003",
    phoneDisplay: "+91 98765 43210",
    phoneTel: "+919876543210",
    // IMPORTANT: Enter Country Code + Phone Number with digits only (no +, spaces, or dashes)
    // Example for India (+91 9876543210): "919876543210"
    whatsappNumber: "919876543210",
    googleMapsUrl: "https://maps.google.com/?q=Malleswaram+Bengaluru",
    deliveryCharge: 20,
    freeDeliveryAbove: 0 // Set > 0 (e.g., 300) to offer free delivery above an order amount
  },

  googleSheets: {
    spreadsheetId: "1klyu-iix7I-0Q5KKAkAGe1zPD6aQ75YGk4FFIdGa8RE",
    spreadsheetUrl: "https://docs.google.com/spreadsheets/d/1klyu-iix7I-0Q5KKAkAGe1zPD6aQ75YGk4FFIdGa8RE/edit",
    // Optional: Paste your deployed Google Apps Script Web App URL (from google-apps-script/Code.gs) for live 2-way cloud sync
    webAppUrl: ""
  },

  categories: [
    "All",
    "Idli",
    "Dosa",
    "Vada",
    "Poori",
    "Upma",
    "Pongal",
    "South Indian Meals",
    "Beverages"
  ],

  menuItems: [
    {
      id: "plain-idli",
      name: "Plain Idli (2 Pcs)",
      category: "Idli",
      price: 30,
      veg: true,
      available: true,
      tag: "Morning Favorite",
      description: "Steamed fluffy rice-and-lentil cakes served with fresh coconut chutney & hot sambar.",
      image: "https://upload.wikimedia.org/wikipedia/commons/1/11/Idli_Sambar.JPG"
    },
    {
      id: "masala-dosa",
      name: "Masala Dosa",
      category: "Dosa",
      price: 60,
      veg: true,
      available: true,
      tag: "Bestseller",
      description: "Golden crispy crepe filled with spiced potato palya, paired with two chutneys & sambar.",
      image: "https://upload.wikimedia.org/wikipedia/commons/5/58/Masala_dosa.jpg"
    },
    {
      id: "ghee-dosa",
      name: "Ghee Roast Dosa",
      category: "Dosa",
      price: 70,
      veg: true,
      available: true,
      tag: "Pure Cow Ghee",
      description: "Paper-crisp dosa roasted in fragrant pure cow ghee for a rich, nutty crunch.",
      image: "https://upload.wikimedia.org/wikipedia/commons/a/a4/Dosai_Chutney_Hotel_Saravana_Bhavan.jpg"
    },
    {
      id: "onion-dosa",
      name: "Onion Dosa",
      category: "Dosa",
      price: 65,
      veg: true,
      available: true,
      tag: "Crispy & Savory",
      description: "Crisp tawa dosa topped with finely chopped onions, green chillies, and fresh coriander.",
      image: "https://upload.wikimedia.org/wikipedia/commons/b/b2/Masala_Dosa_and_vada.jpg"
    },
    {
      id: "medu-vada",
      name: "Medu Vada (2 Pcs)",
      category: "Vada",
      price: 35,
      veg: true,
      available: true,
      tag: "Crisp & Fluffy",
      description: "Golden urad dal savoury donuts seasoned with whole black pepper, ginger & curry leaves.",
      image: "https://upload.wikimedia.org/wikipedia/commons/1/1b/Medu_Vada.JPG"
    },
    {
      id: "poori-masala",
      name: "Poori Bhaji (3 Pcs)",
      category: "Poori",
      price: 50,
      veg: true,
      available: true,
      tag: "Hot & Puffy",
      description: "Three golden puffed whole-wheat pooris served with mild turmeric potato saagu.",
      image: "https://upload.wikimedia.org/wikipedia/commons/3/32/Poori_-_1.jpg"
    },
    {
      id: "khara-upma",
      name: "Khara Rava Upma",
      category: "Upma",
      price: 40,
      veg: true,
      available: true,
      tag: "Light & Wholesome",
      description: "Roasted semolina tempered with mustard seeds, cashews, curry leaves, and veggies.",
      image: "https://upload.wikimedia.org/wikipedia/commons/7/72/Idli_%26_Vada.jpg"
    },
    {
      id: "ven-pongal",
      name: "Ghee Ven Pongal",
      category: "Pongal",
      price: 50,
      veg: true,
      available: true,
      tag: "Comfort Classic",
      description: "Melt-in-mouth rice and moong dal simmered with ghee, crushed peppercorns & cashews.",
      image: "https://upload.wikimedia.org/wikipedia/commons/1/11/Idli_Sambar.JPG"
    },
    {
      id: "south-indian-meal",
      name: "South Indian Mini Meal",
      category: "South Indian Meals",
      price: 95,
      veg: true,
      available: true,
      tag: "Lunch Special",
      description: "Steamed rice, sambar, rasam, kootu, poriyal, curd, papad, pickle & sweet payasam.",
      image: "https://upload.wikimedia.org/wikipedia/commons/a/a4/Dosai_Chutney_Hotel_Saravana_Bhavan.jpg"
    },
    {
      id: "filter-coffee",
      name: "Madras Filter Coffee",
      category: "Beverages",
      price: 25,
      veg: true,
      available: true,
      tag: "Fresh Decoction",
      description: "Slow-brewed Chikmagalur roast decoction frothed with farm milk in brass davara.",
      image: "https://upload.wikimedia.org/wikipedia/commons/0/07/Filter_Coffee_-_CTR_Shri_Sagar%2C_Bangalore_-_Karnataka_-_PXL0254.jpg"
    }
  ],

  combos: [
    {
      id: "combo-breakfast",
      name: "Classic Breakfast Combo",
      itemsText: "2 Plain Idli + 1 Medu Vada + Filter Coffee",
      originalPrice: 90,
      offerPrice: 75,
      image: "https://upload.wikimedia.org/wikipedia/commons/7/72/Idli_%26_Vada.jpg",
      veg: true
    },
    {
      id: "combo-dosa",
      name: "Crispy Dosa Combo",
      itemsText: "1 Masala Dosa + 1 Medu Vada + Chutneys",
      originalPrice: 95,
      offerPrice: 80,
      image: "https://upload.wikimedia.org/wikipedia/commons/b/b2/Masala_Dosa_and_vada.jpg",
      veg: true
    },
    {
      id: "combo-family",
      name: "Family Breakfast Feast",
      itemsText: "2 Masala Dosa + 4 Idli + 2 Vada + 2 Coffee",
      originalPrice: 265,
      offerPrice: 225,
      image: "https://upload.wikimedia.org/wikipedia/commons/a/a4/Dosai_Chutney_Hotel_Saravana_Bhavan.jpg",
      veg: true
    },
    {
      id: "combo-student",
      name: "Student Special Combo",
      itemsText: "2 Plain Idli + 1 Ven Pongal + Sambar",
      originalPrice: 80,
      offerPrice: 65,
      image: "https://upload.wikimedia.org/wikipedia/commons/1/11/Idli_Sambar.JPG",
      veg: true
    }
  ],

  gallery: [
    {
      title: "Crispy Golden Masala Dosa",
      image: "https://upload.wikimedia.org/wikipedia/commons/5/58/Masala_dosa.jpg"
    },
    {
      title: "Steaming Soft Idli & Crispy Vada",
      image: "https://upload.wikimedia.org/wikipedia/commons/7/72/Idli_%26_Vada.jpg"
    },
    {
      title: "Dosa Platter with Fresh Chutneys & Sambar",
      image: "https://upload.wikimedia.org/wikipedia/commons/a/a4/Dosai_Chutney_Hotel_Saravana_Bhavan.jpg"
    },
    {
      title: "Golden Medu Vada",
      image: "https://upload.wikimedia.org/wikipedia/commons/1/1b/Medu_Vada.JPG"
    },
    {
      title: "Fluffy Poori Bhaji",
      image: "https://upload.wikimedia.org/wikipedia/commons/3/32/Poori_-_1.jpg"
    },
    {
      title: "Frothy South Indian Filter Coffee",
      image: "https://upload.wikimedia.org/wikipedia/commons/0/07/Filter_Coffee_-_CTR_Shri_Sagar%2C_Bangalore_-_Karnataka_-_PXL0254.jpg"
    }
  ],

  // Replace these clearly labeled sample testimonials with real guest reviews when ready
  reviewsAreSample: true,
  reviews: [
    {
      initials: "AR",
      name: "Sample Guest A. R.",
      label: "Sample Placeholder Review",
      rating: 5,
      text: "Sample placeholder: The masala dosa arrives crisp even for takeaway, and the coconut chutney tastes fresh every morning."
    },
    {
      initials: "PN",
      name: "Sample Guest P. N.",
      label: "Sample Placeholder Review",
      rating: 5,
      text: "Sample placeholder: Soft idlis, piping hot sambar, and ordering on WhatsApp takes less than a minute."
    },
    {
      initials: "SK",
      name: "Sample Guest S. K.",
      label: "Sample Placeholder Review",
      rating: 5,
      text: "Sample placeholder: Clean kitchen, honest prices, and the Breakfast Combo with filter coffee is our weekend ritual."
    }
  ]
};
