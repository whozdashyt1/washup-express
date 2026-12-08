// WashUp Express Shared Core Engine (Loyalty, Vouchers, 3-Step Save, Staff Alerts, Micrologic Sync)
(function () {
  const STORAGE_KEY = "washup_express_app_state_v1";
  const CHANNEL_NAME = "washup_express_sync_v1";
  const cfg = window.WASHUP_CONFIG;

  function todayStr() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function makeSeedPool() {
    const types = [
      ["FREE_QUICK_SPLASH", "Free Quick Splash ($10)", "WUP-QS-"],
      ["FREE_QUICK_SPLASH", "Free Quick Splash ($10)", "WUP-QS-"],
      ["FREE_QUICK_SPLASH", "Free Quick Splash ($10)", "WUP-QS-"],
      ["FREE_ULTIMATE", "Free Ultimate WashUp ($25)", "WUP-ULT-"],
      ["FREE_ULTIMATE", "Free Ultimate WashUp ($25)", "WUP-ULT-"],
      ["UPGRADE_1", "Free +1 Tier Wash Upgrade", "WUP-UPG-"],
      ["UPGRADE_1", "Free +1 Tier Wash Upgrade", "WUP-UPG-"],
      ["WASH_10_OFF", "10% Off Any Single Wash", "WUP-10P-"],
      ["WASH_10_OFF", "10% Off Any Single Wash", "WUP-10P-"]
    ];
    return types.map((t, i) => ({
      code: t[2] + (410280 + i * 713),
      voucherType: t[0],
      label: t[1],
      status: "AVAILABLE",
      issuedTo: null,
      issuedAt: null,
      redeemedAt: null
    }));
  }

  function defaultState() {
    return {
      lang: "en",
      persona: "express", // 'new' | 'rewards' | 'express'
      enrolled: true,
      customerName: "Sarah M.",
      phone: "832-555-0148",
      plate: "TX-WUP8405",
      planId: "ultimate",
      monthsWithUs: 5,
      washesLast30Days: 4,
      points: 92,
      dailyMemberVisitDate: null,
      popcornClaimedTodayBags: 0,
      popcornClaimedDate: todayStr(),
      freeWashClaimed: false,
      birthdayMonthActive: false,
      birthdayGiftClaimed: false,
      forceWeekend: true, // Demo default true so weekend free member popcorn can be shown any day
      isParked: true,
      selectedBay: 7,
      carMake: "Toyota Camry",
      carColor: "White",
      fragranceScent: "Cherry Scent (24 oz)",
      membershipStatus: "Active", // 'Active' | 'Paused (2 mo)' | 'Cancelled'
      usedAnnualOffers: {
        "15": null,
        "30": null,
        "50": null
      },
      referrals: [
        { id: "R1", name: "Marco R.", daysActive: 68, status: "verified", cancelledBefore45: false },
        { id: "R2", name: "Diana G.", daysActive: 54, status: "verified", cancelledBefore45: false },
        { id: "R3", name: "Luis T.", daysActive: 49, status: "verified", cancelledBefore45: false },
        { id: "R4", name: "Kevin P.", daysActive: 39, status: "pending", cancelledBefore45: false }
      ],
      referralMilestonesUnlocked: [],
      vouchers: [],
      voucherPool: makeSeedPool(),
      ledger: [
        { label: "Monthly Billing Renewal (Express 2x)", pts: "+25", time: "3 days ago" },
        { label: "Rims Cleaning ($7 x 2x)", pts: "+14", time: "6 days ago" },
        { label: "Daily Member Visit (1x/day)", pts: "+2", time: "6 days ago" },
        { label: "Referral Verified (45+ days): Luis T.", pts: "+50", time: "2 weeks ago" }
      ],
      tickets: [
        {
          id: "T-104",
          priority: "paid",
          title: "Rims Deep Cleaning",
          price: "$7.00",
          paid: true,
          location: "Bay #4",
          customer: "Sarah M. (Express Plus)",
          status: "On My Way",
          assignee: "Carlos M.",
          time: "2m ago",
          createdTs: Date.now() - 120000
        }
      ],
      staffClockedIn: null, // { id, name, role, clockedInAt }
      micrologicLogs: [
        {
          dir: "INFO",
          endpoint: "WashAssist Bridge Ready",
          summary: "Connected to portalv3.wash.me/washup • Ready for API/Webhook mapping",
          payload: { site: "WashUp Express Houston", portal: cfg.business.portalUrl, mode: "Demo + Single-Use Voucher Pool" },
          ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        }
      ]
    };
  }

  let channel = null;
  try {
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
    }
  } catch (_) {}

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed);
    } catch (_) {
      return defaultState();
    }
  }

  function saveState(st, notify) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
      if (notify !== false && channel) {
        channel.postMessage({ type: "STATE_UPDATED", ts: Date.now() });
      }
    } catch (_) {}
  }

  function isWeekendNow(st) {
    if (st.forceWeekend) return true;
    const day = new Date().getDay();
    return day === 0 || day === 6;
  }

  function getPlan(planId) {
    return cfg.washPlans.find((p) => p.id === planId) || cfg.washPlans[3];
  }

  function getLevelInfo(st) {
    const levels = st.persona === "express" ? cfg.memberLevels : cfg.nonMemberLevels;
    let current = levels[0];
    let next = null;
    for (let i = 0; i < levels.length; i++) {
      if (st.points >= levels[i].minPoints) {
        current = levels[i];
        next = levels[i + 1] || null;
      }
    }
    const pct = next
      ? Math.min(100, Math.max(4, Math.round(((st.points - current.minPoints) / (next.minPoints - current.minPoints)) * 100)))
      : 100;
    return { current, next, pct, levels };
  }

  function getDetailPriceForUser(st, detail) {
    const lvl = getLevelInfo(st).current;
    const discPct = lvl.detailDiscountPct || 0;
    const finalPrice = Number((detail.price * (1 - discPct / 100)).toFixed(2));
    return { base: detail.price, discPct, finalPrice };
  }

  function isOfferAvailableThisYear(st, pctStr) {
    const usedAt = st.usedAnnualOffers && st.usedAnnualOffers[pctStr];
    if (!usedAt) return true;
    const diffDays = (Date.now() - usedAt) / (1000 * 60 * 60 * 24);
    return diffDays >= 365;
  }

  function issueKioskVoucher(st, voucherType, title, sourceNote) {
    const idx = st.voucherPool.findIndex((v) => v.voucherType === voucherType && v.status === "AVAILABLE");
    let code;
    if (idx >= 0) {
      st.voucherPool[idx].status = "ISSUED";
      st.voucherPool[idx].issuedTo = st.plate + " (" + st.phone + ")";
      st.voucherPool[idx].issuedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      code = st.voucherPool[idx].code;
    } else {
      const prefixMap = {
        FREE_QUICK_SPLASH: "WUP-QS-",
        FREE_ULTIMATE: "WUP-ULT-",
        UPGRADE_1: "WUP-UPG-",
        WASH_10_OFF: "WUP-10P-"
      };
      code = (prefixMap[voucherType] || "WUP-VCH-") + Math.floor(100000 + Math.random() * 899999);
      st.voucherPool.unshift({
        code,
        voucherType,
        label: title,
        status: "ISSUED",
        issuedTo: st.plate + " (" + st.phone + ")",
        issuedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        redeemedAt: null
      });
    }

    st.vouchers.unshift({
      id: "V-" + Date.now(),
      code,
      voucherType,
      title,
      sourceNote: sourceNote || "Single-Use Kiosk Barcode",
      status: "ISSUED"
    });

    st.micrologicLogs.unshift({
      dir: "OUTBOUND",
      endpoint: "POST /washassist/vouchers/issue",
      summary: "Issued single-use code " + code + " (" + title + ") to " + st.plate,
      payload: { code, voucherType, plate: st.plate, phone: st.phone, singleUse: true },
      ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    });
    if (st.micrologicLogs.length > 20) st.micrologicLogs.pop();
    return code;
  }

  function redeemKioskVoucherCode(st, codeInput) {
    const clean = String(codeInput || "").trim().toUpperCase();
    const poolItem = st.voucherPool.find((v) => v.code.toUpperCase() === clean);
    if (!poolItem) {
      return { ok: false, error: "Code not found in WashUp / Micrologic voucher pool." };
    }
    if (poolItem.status === "REDEEMED") {
      st.micrologicLogs.unshift({
        dir: "REJECTED",
        endpoint: "POST /washassist/vouchers/validate",
        summary: "BLOCKED duplicate kiosk scan for " + poolItem.code + " (already redeemed at " + poolItem.redeemedAt + ")",
        payload: { code: poolItem.code, valid: false, reason: "ALREADY_REDEEMED" },
        ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      });
      return { ok: false, error: "ALREADY REDEEMED at " + poolItem.redeemedAt + " — single-use lock blocked reuse!" };
    }
    poolItem.status = "REDEEMED";
    poolItem.redeemedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const uv = st.vouchers.find((v) => v.code.toUpperCase() === clean);
    if (uv) uv.status = "REDEEMED";

    st.micrologicLogs.unshift({
      dir: "INBOUND",
      endpoint: "POST /washassist/vouchers/redeem",
      summary: "Kiosk validated & burned single-use code " + poolItem.code + " (" + poolItem.label + ")",
      payload: { code: poolItem.code, valid: true, burned: true, lane: "Kiosk Lane 1", plate: st.plate },
      ts: poolItem.redeemedAt
    });
    return { ok: true, voucher: poolItem };
  }

  function buildSmartSaveLadder(st, reason) {
    const plan = getPlan(st.planId);
    const months = Math.max(1, Number(st.monthsWithUs) || 1);
    const washes = Math.max(0, Number(st.washesLast30Days) || 0);
    const valueDelivered = washes * plan.singlePrice;
    const netSavings = valueDelivered - plan.monthlyPrice;

    let insightTitle = "";
    let insightBody = "";
    if (washes === 0) {
      insightTitle = "0 washes in the last 30 days ($" + plan.monthlyPrice.toFixed(2) + " paid)";
      insightBody = "You didn't get to visit this month. Rather than losing your membership rate, we suggest pausing for $0/mo or taking a light save discount.";
    } else if (netSavings < 0) {
      insightTitle = washes + " wash this month ($" + valueDelivered + " value vs $" + plan.monthlyPrice.toFixed(2) + ")";
      insightBody = "With " + months + " mo as a member, a lower tier or temporary pause fits your routine better than paying full price.";
    } else {
      insightTitle = washes + " washes this month = $" + valueDelivered + " of washes for $" + plan.monthlyPrice.toFixed(2) + "!";
      insightBody = "You saved $" + netSavings.toFixed(2) + " this month (" + months + " mo with WashUp) plus Express Loyalty 2x perks.";
    }

    const offers = [];

    // Reason + usage-aware opener suggestion
    if (reason === "unused" || reason === "moving" || washes <= 1) {
      offers.push({
        id: "pause_smart",
        badge: washes <= 1 ? "Smart Fit (Low Usage)" : "Reason Fit",
        title: "Pause Membership 1–3 Months ($0/mo)",
        desc: "Freeze billing with $0 charge. Keep your WashUp points, level, and membership price until you're ready.",
        actionLabel: "Pause for 2 Months ($0)",
        costNote: "Retains member & rate at $0 immediate discount"
      });
    } else if (reason === "vehicle") {
      offers.push({
        id: "plate_transfer",
        badge: "Instant Plate Update",
        title: "Transfer Membership to New Vehicle ($0 Fee)",
        desc: "Keep your tenure (" + months + " mo) and Express Loyalty level — just swap your license plate.",
        actionLabel: "Keep & Swap Plate",
        costNote: "$0 retention cost"
      });
    } else if (reason === "quality") {
      offers.push({
        id: "quality_rewash",
        badge: "Site Lead Guarantee",
        title: "Free Ultimate Re-Wash + Free Hand Dry ($5 Value)",
        desc: "We'll alert our Site Lead immediately and add a free Associate Hand Dry on your next visit.",
        actionLabel: "Claim Re-Wash + Hand Dry & Stay",
        costNote: "Saves relationship; alerts booth immediately"
      });
    }

    // Escalating 15% -> 30% -> 50% ladder (1x/365d guard each)
    const ladderSpecs = [
      {
        pct: 15,
        monthsDur: months >= 6 ? 2 : 1,
        altTitle: "Downgrade to Quick Splash ($19.99/mo)",
        altDesc: "15% off already used in the last 365 days — drop to Quick Splash unlimited and save $" + (plan.monthlyPrice - 19.99).toFixed(2) + "/mo."
      },
      {
        pct: 30,
        monthsDur: 1,
        altTitle: "Free Mats + Rims Cleaning Credit ($13 Value)",
        altDesc: "30% off already used in the last 365 days — stay active and receive free Floor Mats + Rims Cleaning on your next bay visit."
      },
      {
        pct: 50,
        monthsDur: 1,
        altTitle: "1-Month Free Pause + Free Hand Dry ($5 Value)",
        altDesc: "50% off already used in the last 365 days — pause billing for 1 month at $0 and get a free Associate Hand Dry when you return."
      }
    ];

    ladderSpecs.forEach((spec) => {
      const key = String(spec.pct);
      const eligible = isOfferAvailableThisYear(st, key);
      if (eligible) {
        const discounted = (plan.monthlyPrice * (1 - spec.pct / 100)).toFixed(2);
        const durLabel = spec.monthsDur > 1 ? ("for " + spec.monthsDur + " Months") : "Next Month";
        offers.push({
          id: "pct_" + key,
          tierKey: key,
          badge: "Save Ladder • " + spec.pct + "% Off (1x/Year)",
          title: spec.pct + "% Off " + durLabel + " ($" + discounted + "/mo)",
          desc: (months >= 6 ? "Thank you for " + months + " months with WashUp! " : "") +
            "Keep Express Loyalty 2x points & weekend popcorn at $" + discounted + "/mo (1x per 365 days limit).",
          actionLabel: "Claim " + spec.pct + "% Off & Stay",
          costNote: "1x/year " + key + "% tier"
        });
      } else {
        offers.push({
          id: "alt_" + key,
          badge: key + "% Off Already Used This Year",
          title: spec.altTitle,
          desc: spec.altDesc,
          actionLabel: "Accept Alternative & Stay",
          costNote: "Non-discount save"
        });
      }
    });

    return {
      insightTitle,
      insightBody,
      plan,
      offers: offers.slice(0, Math.max(3, offers.length))
    };
  }

  function addTicket(st, ticketInput) {
    const id = "T-" + Math.floor(105 + Math.random() * 890);
    const lvl = getLevelInfo(st).current;
    const ticket = {
      id,
      priority: ticketInput.priority || "supply", // 'urgent' | 'paid' | 'supply' | 'save'
      title: ticketInput.title,
      detail: ticketInput.detail || "",
      price: ticketInput.price || "$0.00",
      paid: !!ticketInput.paid,
      location: ticketInput.location || (st.isParked ? "Bay #" + st.selectedBay : "In Tunnel: " + st.carColor + " " + st.carMake),
      customer: (st.customerName || "Guest") + " (" + lvl.name + " • " + st.plate + ")",
      status: "New",
      assignee: null,
      time: "Just now",
      createdTs: Date.now()
    };
    st.tickets.unshift(ticket);
    if (st.tickets.length > 30) st.tickets.pop();
    return ticket;
  }

  function subscribe(callback) {
    if (channel) {
      channel.onmessage = () => callback(loadState());
    }
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) callback(loadState());
    });
  }

  window.WASHUP_CORE = {
    todayStr,
    defaultState,
    loadState,
    saveState,
    subscribe,
    isWeekendNow,
    getPlan,
    getLevelInfo,
    getDetailPriceForUser,
    isOfferAvailableThisYear,
    issueKioskVoucher,
    redeemKioskVoucherCode,
    buildSmartSaveLadder,
    addTicket
  };
})();
