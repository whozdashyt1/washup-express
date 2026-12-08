// WashUp Express Configuration File
// Edit prices, point rules, bay count, staff PINs, and Micrologic settings here.

window.WASHUP_CONFIG = {
  business: {
    name: "WashUp Express Car Wash",
    address: "8405 N. Houston Rosslyn Rd., Houston, TX 77088",
    phone: "832-288-5014",
    website: "https://washuptx.com/carwash",
    portalUrl: "https://portalv3.wash.me/washup",
    // UPDATE THIS when you confirm exact number of vacuum stalls on lot
    vacuumBayCount: 16,
    kioskLanes: ["Lane 1 (Left Kiosk)", "Lane 2 (Right Kiosk)"]
  },

  // Existing Micrologic Kiosk / Portal Wash Tiers
  washPlans: [
    { id: "quick", name: "Quick Splash", singlePrice: 10, monthlyPrice: 19.99, promoPrice: 9.99 },
    { id: "shine", name: "Shine & Go", singlePrice: 15, monthlyPrice: 26.99, promoPrice: 13.99 },
    { id: "deluxe", name: "Deluxe Detail", singlePrice: 20, monthlyPrice: 31.99, promoPrice: 15.99 },
    { id: "ultimate", name: "Ultimate WashUp", singlePrice: 25, monthlyPrice: 39.99, promoPrice: 19.99 }
  ],

  // Budget-Friendly Market Pricing (Edit final prices here anytime)
  specialDetails: [
    {
      id: "hand_dry",
      name: "Associate Hand Dry",
      nameEs: "Secado a Mano por Asociado",
      price: 5.00,
      desc: "Microfiber towel hand dry at tunnel exit or vacuum bay",
      descEs: "Secado con toalla de microfibra al salir del túnel o en bahía"
    },
    {
      id: "mats_clean",
      name: "Floor Mats Cleaning",
      nameEs: "Limpieza de Tapetes",
      price: 6.00,
      desc: "Deep scrub & rinse for up to 4 rubber or carpet mats",
      descEs: "Lavado profundo de hasta 4 tapetes de hule o alfombra"
    },
    {
      id: "rims_clean",
      name: "Rims Deep Cleaning",
      nameEs: "Limpieza Profunda de Rines",
      price: 7.00,
      desc: "Brake-dust & wheel face degreaser + hand brush shine",
      descEs: "Desengrasante de rines y cepillado de caras"
    },
    {
      id: "carpet_clean",
      name: "Carpet Spot & Extract",
      nameEs: "Limpieza de Alfombra",
      price: 12.00,
      desc: "Targeted stain removal & interior carpet refresh",
      descEs: "Tratamiento de manchas y limpieza profunda de alfombra"
    },
    {
      id: "headlights",
      name: "Headlight Restoration",
      nameEs: "Restauración de Faros",
      price: 18.00,
      desc: "Oxidation polish + UV clear protectant for both headlights",
      descEs: "Pulido de opacidad y protector UV para ambos faros"
    }
  ],

  // On-Premise Bottle Supplies (Per bottle labels: Not for resale, on-premises use)
  supplies: [
    { id: "apc", name: "All Purpose Cleaner (32 oz)", nameEs: "Limpiador Multiusos (32 oz)", note: "Dash, doors, vinyl & mats" },
    { id: "window", name: "Window Cleaner (32 oz)", nameEs: "Limpiavidrios (32 oz)", note: "Streak-free interior glass" },
    { id: "fragrance", name: "Car Air Fragrance", nameEs: "Aromatizante para Auto", scents: ["Cherry Scent (24 oz)", "New Car Scent (32 oz)"] },
    { id: "tire_shine", name: "Tire Shine (32 oz)", nameEs: "Abrillantador de Llantas (32 oz)", note: "Sidewall gloss + applicator" }
  ],

  // Loyalty & Points Rules
  pointsRules: {
    signUpBonus: 5,
    nonMemberPerDollar: 1,         // 1x: 1 pt per $1 spent on washes/details
    memberVisitPoints: 2,          // Flat points per member visit (capped 1x/day)
    memberMonthlyBillingPoints: 25,// Awarded when Micrologic recurring payment clears
    memberDetailPerDollar: 2,      // 2x: 2 pts per $1 on special details/add-ons
    birthdayMonthMultiplier: 2,    // 2x points for ALL customers during birthday month
    memberBirthdayBonusPoints: 50, // Members receive birthday bonus pts
    nonMemberBirthdayGift: "Free Ultimate WashUp ($25) + 50% Off Any Added Service",
    popcornNonMemberCost: 5,       // Low points for non-members (5 pts/bag)
    popcornNonMemberMaxPerCar: 4,  // Max 4 bags per car
    referralHoldDays: 45,          // Referred friend must NOT cancel within 45 days
    referralPoints1x: 25,
    referralPoints2x: 50,
    referralEvery4DiscountPct: 50, // Every 4th verified referral = 50% off 1 month
    referral5thFreeMonth: true     // 5th verified referral = 1 month free
  },

  // Point-Based Sub-Tiers Inside Both Programs
  nonMemberLevels: [
    {
      level: 1,
      name: "Splash Starter",
      minPoints: 0,
      perks: ["Free Quick Splash welcome wash (new customer)", "1 pt per $1 spent", "Popcorn for 5 pts/bag (max 4/car)", "Birthday Free Ultimate Wash + 50% off add-on"]
    },
    {
      level: 2,
      name: "Shine Insider",
      minPoints: 40,
      washDiscountPct: 10,
      perks: ["10% OFF any single wash (kiosk voucher)", "All Starter perks + Birthday 2x points month"]
    },
    {
      level: 3,
      name: "Ultimate VIP",
      minPoints: 100,
      washDiscountPct: 15,
      detailDiscountPct: 10,
      perks: ["15% OFF any single wash", "10% OFF Special Details (Hand Dry, Mats, Rims, Headlights)"]
    }
  ],

  memberLevels: [
    {
      level: 1,
      name: "Express Member",
      minPoints: 0,
      detailDiscountPct: 0,
      perks: ["2x pts on details & add-ons", "+2 pts per visit (1x/day max)", "+25 pts on monthly billing", "FREE Weekend Popcorn (Sat–Sun)", "+50 Birthday pts + 2x Birthday Month"]
    },
    {
      level: 2,
      name: "Express Plus",
      minPoints: 75,
      detailDiscountPct: 15,
      perks: ["15% OFF Hand Dry, Rims, Mats & Headlight Restoration", "All Express Member perks"]
    },
    {
      level: 3,
      name: "Express Elite",
      minPoints: 175,
      detailDiscountPct: 25,
      perks: ["25% OFF Hand Dry, Rims, Mats & Headlight Restoration", "Priority bay dispatch + quarterly friend upgrade"]
    }
  ],

  // Rewards Catalog (ONLY items/discounts/upgrades WashUp already offers)
  rewardsCatalog: {
    nonMember: [
      { id: "nm_popcorn", title: "1 Bag Fresh Popcorn (Max 4/car)", cost: 5, kind: "popcorn", kioskVoucher: false },
      { id: "nm_upgrade", title: "Free Single Wash Tier Upgrade (+1 Level)", cost: 12, kind: "kiosk_voucher", voucherType: "UPGRADE_1" },
      { id: "nm_10off", title: "10% Off Any Single Wash", cost: 15, kind: "kiosk_voucher", voucherType: "WASH_10_OFF" },
      { id: "nm_detail50", title: "50% Off Any Special Detail (Dry/Rims/Mats/Carpet/Headlights)", cost: 25, kind: "detail_discount", discountPct: 50 },
      { id: "nm_free_qs", title: "Free Quick Splash Wash ($10 Value)", cost: 35, kind: "kiosk_voucher", voucherType: "FREE_QUICK_SPLASH" },
      { id: "nm_free_ult", title: "Free Ultimate WashUp ($25 Value)", cost: 75, kind: "kiosk_voucher", voucherType: "FREE_ULTIMATE" }
    ],
    member: [
      { id: "m_popcorn_wknd", title: "Weekend Member Popcorn (Sat–Sun)", cost: 0, weekendOnly: true, kind: "popcorn" },
      { id: "m_dry", title: "Free Associate Hand Dry ($5 Value)", cost: 15, kind: "service_credit" },
      { id: "m_mats", title: "Free Floor Mats Cleaning ($6 Value)", cost: 18, kind: "service_credit" },
      { id: "m_rims", title: "Free Rims Deep Cleaning ($7 Value)", cost: 22, kind: "service_credit" },
      { id: "m_detail50", title: "50% Off Carpet Clean or Headlight Restoration", cost: 30, kind: "detail_discount", discountPct: 50 },
      { id: "m_friend_ult", title: "Gift a Friend: Free Ultimate Wash ($25 Kiosk Voucher)", cost: 60, kind: "kiosk_voucher", voucherType: "FREE_ULTIMATE" }
    ]
  },

  // Staff Roster for Clock-In Gate (Demo PINs)
  staffRoster: [
    { id: "S1", name: "Carlos M.", role: "Site Lead / Booth", pin: "1111" },
    { id: "S2", name: "Elena R.", role: "Lot & Vacuum Attendant", pin: "2222" },
    { id: "S3", name: "Manager Demo", role: "Manager", pin: "0000" }
  ],

  // Save Offer Ladder (Starts at 15% and escalates up: 15% -> 30% -> 50%)
  saveLadderOrder: [15, 30, 50]
};
