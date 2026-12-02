import React, { useState, useEffect, useRef } from 'react';
import { 
  API_URL, 
  getNum, 
  getProp, 
  getSmartImage, 
  calculateSchemeProgress, 
  getProductSchemes,
  normalizeSchemes,
  compressImageFile,
  PHONEPE_QR_URL, 
  OFFICE_NUMBER,
  UPI_NUMBER,
  roundToNine,
  DEFAULT_DISCOUNTS
} from '../utils/helpers';
import { t, translateOfferText, translateReward, translateProductName } from '../utils/translations';

export function Cart(props) {
  // ==========================================
  // 1. PROPS & STATE INITIALIZATION
  // ==========================================
  var user = props.user || {};
  var cart = props.cart || {};
  var setCart = props.setCart;
  var setView = props.setView;
  var callAPI = props.callAPI;
  var globalProps = props.globalProps || {};
  var lang = props.lang || 'en';
  var targetStats = props.targetStats || (user && user.targetStats) || {};
  
  const [loading, setLoading] = useState(false);
  // 🟢 SYNCHRONOUS LOCK FOR DOUBLE CLICKS
  const submitLock = useRef(false);

  const [schemes, setSchemes] = useState([]); 
  const [paymentMode, setPaymentMode] = useState(() => {
    try {
      return localStorage.getItem("yashPaymentMode") || "";
    } catch (e) {
      return "";
    }
  });
  const [screenshotData, setScreenshotData] = useState(null);
  const [discounts, setDiscounts] = useState(DEFAULT_DISCOUNTS);
  const [orderRemarks, setOrderRemarks] = useState(() => {
    try {
      return localStorage.getItem("yashOrderRemarks") || "";
    } catch (e) {
      return "";
    }
  });

  const handleRemarksChange = (e) => {
    const val = e.target.value;
    setOrderRemarks(val);
    try {
      localStorage.setItem("yashOrderRemarks", val);
    } catch (err) {}
  };

  const handleSelectPaymentMode = (mode) => {
    setPaymentMode(mode);
    try {
      localStorage.setItem("yashPaymentMode", mode);
    } catch (err) {}
  };

  useEffect(() => {
    if (props.schemes && props.schemes.length > 0) {
      setSchemes(normalizeSchemes(props.schemes));
    }
  }, [props.schemes]);

  // ==========================================
  // 2. DATA FETCHING (API CALLS)
  // ==========================================
  useEffect(() => {
    fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({ action: "getDiscounts" }),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    })
    .then((r) => r.json())
    .then((res) => { 
      if (res && res.success && res.data.length > 0) {
        setDiscounts(res.data); 
      }
    })
    .catch(() => {
      console.log("Discount API Failed");
    });

    fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({ action: "getSchemes" }),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    })
    .then((r) => r.json())
    .then((res) => { 
      if (res && res.success) {
        setSchemes(normalizeSchemes(res.data)); 
      }
    })
    .catch(() => {
      console.log("Schemes API Failed");
    });
  }, []);

  // ==========================================
  // 3. CART CALCULATIONS & SCHEME SPLITTING
  // ==========================================
  const cartItems = cart && typeof cart === 'object' && !Array.isArray(cart) ? Object.values(cart) : [];

  // 📱 SMARTPHONE POLICY: COD/UPI Compulsory, 0% Extra Discounts, Excluded from Targets
  const isItemSmartphone = (item) => {
    if (!item) return false;
    const type = String(getProp(item, "Type") || getProp(item, "Category") || "").toLowerCase().trim();
    const brand = String(getProp(item, "Brand") || "").toLowerCase().trim();
    const name = String(getProp(item, "ProductName") || getProp(item, "Product Name") || "").toLowerCase().trim();

    if (type.includes('earphone') || type.includes('headphone') || type.includes('cable') || type.includes('charger')) {
      return false;
    }

    const isSmart = type.includes('smartphone') || type.includes('mobile') || type === 'motorola' || type.includes('poco');
    const isIPhone = type.includes('iphone') || type.includes('i phone') || brand.includes('apple') || brand === 'i phone' || name.includes('iphone') || name.includes('i phone');
    const isMoto = brand.includes('motorola') || name.includes('moto');
    const isPoco = brand.includes('poco') || name.includes('poco');

    return isSmart || isIPhone || isMoto || isPoco;
  };

  const hasSmartphone = cartItems.some(isItemSmartphone);

  // 📱 AUTO-ENFORCE COD/UPI WHEN CART CONTAINS SMARTPHONE
  useEffect(() => {
    if (hasSmartphone && paymentMode !== 'COD' && paymentMode !== 'UPI') {
      handleSelectPaymentMode('COD');
    }
  }, [hasSmartphone, paymentMode]);

  const isComboScheme = (s) => {
    if (!s) return false;
    return String(s.type || '').toUpperCase().includes('COMBO') || 
           String(s.message || '').toUpperCase().includes('COMBO') || 
           String(s.target || '').toUpperCase().includes('COMBO') ||
           String(s.reward || '').toUpperCase().includes('COMBO');
  };



  const safeSchemes = Array.isArray(schemes) ? schemes : [];
  const nonComboSchemes = safeSchemes.filter((s) => !isComboScheme(s));
  
  const lockedSchemes = nonComboSchemes.filter((s) => {
    const progress = calculateSchemeProgress(cartItems, s);
    return !progress.isUnlocked;
  });

  const unlockedSchemes = nonComboSchemes.filter((s) => {
    const progress = calculateSchemeProgress(cartItems, s);
    return progress.isUnlocked;
  });

  const activeLockedSchemes = lockedSchemes.filter((s) => {
    const progress = calculateSchemeProgress(cartItems, s);
    return progress.current > 0;
  });

  let comboDiscountAmount = 0;
  let combosApplied = 0;
  let singleComboEffectivePrice = 400; 
  
  const comboScheme = schemes.find((s) => isComboScheme(s));
  
  if (comboScheme && comboScheme.target) {
    let targets = comboScheme.target.split(",").map((t) => t.trim().toLowerCase());
    
    if (targets.length >= 2) {
      let broadTargets = targets.map((t) => t.split(" ").slice(0, 2).join(" "));
      let t1Qty = 0;
      let t2Qty = 0;
      let t1Price = 0;
      let t2Price = 0;
      
      cartItems.forEach((item) => {
        let n = String(getProp(item, "ProductName")).toLowerCase();
        let itemQty = getNum(item.qty); // Enforced Number typing
        if (n.includes(broadTargets[0])) { 
          t1Qty += itemQty; 
          t1Price = getNum(getProp(item, "DealerPrice")); 
        }
        else if (n.includes(broadTargets[1])) { 
          t2Qty += itemQty; 
          t2Price = getNum(getProp(item, "DealerPrice")); 
        }
      });
      
      combosApplied = Math.min(t1Qty, t2Qty);
      
      if (combosApplied > 0) {
        const match = String(comboScheme.message).match(/₹(\d+)/) || String(comboScheme.reward).match(/₹(\d+)/) || String(comboScheme.reward).match(/(\d+)/);
        singleComboEffectivePrice = match ? parseInt(match[1] || match[0]) : 400; 
        const originalComboPrice = t1Price + t2Price;
        if (originalComboPrice > singleComboEffectivePrice) {
          comboDiscountAmount = (originalComboPrice - singleComboEffectivePrice) * combosApplied;
        }
      }
    }
  }

  const smartphoneAmount = cartItems.reduce((acc, item) => {
    if (isItemSmartphone(item)) {
      const price = getNum(getProp(item, "DealerPrice") || item.DealerPrice || item.rate || item.price);
      return acc + (price * getNum(item.qty));
    }
    return acc;
  }, 0);

  const regularBaseAmount = cartItems.reduce((acc, item) => {
    if (!isItemSmartphone(item)) {
      const price = getNum(getProp(item, "DealerPrice") || item.DealerPrice || item.rate || item.price);
      return acc + (price * getNum(item.qty));
    }
    return acc;
  }, 0);

  const baseTotalAmount = smartphoneAmount + regularBaseAmount;
  const totalAmount = baseTotalAmount - comboDiscountAmount;
  
  const regularTotalAmount = Math.max(0, regularBaseAmount - comboDiscountAmount);
  const totalComboValue = combosApplied * singleComboEffectivePrice;
  const regularNonComboAmount = Math.max(0, regularTotalAmount - totalComboValue);
  const nonComboAmount = regularNonComboAmount;

  // 🎁 UNLOCKED SCHEME RULE: Extra discount exclusion applies ONLY when the dealer actually unlocks/takes the scheme offer!
  // Single piece or below-minimum purchases behave as normal products and keep full Cash/Bulk/Target discounts.
  const isItemInUnlockedScheme = (item) => {
    if (!item || unlockedSchemes.length === 0) return false;
    const name = String(getProp(item, "ProductName") || item.ProductName || "").toLowerCase();
    const brand = String(getProp(item, "Brand") || item.Brand || "").toLowerCase();
    const type = String(getProp(item, "Type") || getProp(item, "Category") || "").toLowerCase();

    return unlockedSchemes.some(sch => {
      const targetStr = String(sch.target || "").toLowerCase();
      if (!targetStr) return false;
      const targets = targetStr.split(",").map(t => t.trim()).filter(Boolean);
      return targets.some(t => {
        if (!t) return false;
        return name.includes(t) || brand.includes(t) || type.includes(t);
      });
    });
  };

  const offerItemsList = cartItems.filter(i => !isItemSmartphone(i) && isItemInUnlockedScheme(i));
  const offerItemsAmount = offerItemsList.reduce((acc, item) => {
    const price = getNum(getProp(item, "DealerPrice") || item.DealerPrice || item.rate || item.price);
    return acc + (price * getNum(item.qty));
  }, 0);
  const offerItemsQty = offerItemsList.reduce((a, c) => a + getNum(c.qty), 0);
  const offerItemNames = offerItemsList
    .map(i => `${String(getProp(i, "ProductName") || i.ProductName || "Item")} x${getNum(i.qty)}`)
    .join(", ");

  // 🚫 Zero extra discounts on unlocked Offer items & Combos; all other regular accessories keep normal discounts
  const discountableRegularAmount = Math.max(0, regularNonComboAmount - offerItemsAmount);

  const safeDiscounts = Array.isArray(discounts) ? discounts : [];
  var sortedDiscountsDesc = [...safeDiscounts].map((d) => {
    return { minAmount: getNum(d.minAmount), percent: getNum(d.percent) };
  })
  .filter((d) => !isNaN(d.minAmount) && !isNaN(d.percent))
  .sort((a, b) => b.minAmount - a.minAmount);
  
  let potentialBulkPercent = 0;
  for (var i = 0; i < sortedDiscountsDesc.length; i++) { 
    if (regularTotalAmount >= sortedDiscountsDesc[i].minAmount) { 
      potentialBulkPercent = sortedDiscountsDesc[i].percent; 
      break; 
    } 
  }
  
  // 🚫 Smartphone items, Combo items, and Offer items receive ZERO wholesale/cash/target discounts!
  // Slabs & cash discounts apply strictly to regular non-offer accessories!
  const potentialBulkDiscount = discountableRegularAmount > 0 ? Math.round(discountableRegularAmount * (potentialBulkPercent / 100)) : 0;
  const regularAfterPotentialBulk = Math.max(0, discountableRegularAmount - potentialBulkDiscount);
  const potentialCashDiscount = regularAfterPotentialBulk > 0 ? Math.round(regularAfterPotentialBulk * 0.02) : 0;

  const isNoDiscountMode = paymentMode === 'NO_DISCOUNT';
  const isEligibleForDiscount = !isNoDiscountMode && (paymentMode === 'COD' || paymentMode === 'UPI' || paymentMode === 'DAILY');
  const bulkDiscountAmount = isEligibleForDiscount ? potentialBulkDiscount : 0;
  const cashDiscountAmount = isEligibleForDiscount ? potentialCashDiscount : 0;
  const totalMissedSavings = potentialBulkDiscount + potentialCashDiscount;

  // 🟢 ₹1 PER FREEBIE ITEM CALCULATION FOR BACKEND & FINAL TOTAL
  let totalFreebieCost = 0;
  unlockedSchemes.forEach((sch) => {
    const rewardStr = String(sch.reward || "");
    const match = rewardStr.match(/^(\d+)/);
    const freeQty = match ? parseInt(match[1]) : 1;
    totalFreebieCost += (freeQty * 1); 
  });

  // 🎯 Target Achievement Bonus Calculation (+2% for Monthly, +2% for Quarterly, up to +4%)
  // 🚫 Target discount applies ONLY to regular non-offer accessories! Zero target discount on offer products & smartphones!
  const targetBonusPercent = Number(targetStats.targetDiscountPercent) || (
    ((targetStats.monthlyUnlocked || (targetStats.monthlyTarget > 0 && targetStats.monthlyAchieved >= targetStats.monthlyTarget)) ? 2 : 0) +
    ((targetStats.quarterlyUnlocked || (targetStats.quarterlyTarget > 0 && targetStats.quarterlyAchieved >= targetStats.quarterlyTarget)) ? 2 : 0)
  );

  const targetDiscountAmount = (targetBonusPercent > 0 && discountableRegularAmount > 0)
    ? Math.round(discountableRegularAmount * (targetBonusPercent / 100))
    : 0;

  const regularFinalAmount = Math.max(0, totalComboValue + offerItemsAmount + (discountableRegularAmount - bulkDiscountAmount - cashDiscountAmount - targetDiscountAmount) + totalFreebieCost);
  const finalAmount = regularFinalAmount + smartphoneAmount;

  // ==========================================
  // 4. EVENT HANDLERS
  // ==========================================
  const handleScreenshotUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.type.startsWith('image/')) {
      try {
        setLoading(true);
        // High fidelity compression: 1920px max dimension, 0.85 quality
        // Razor-sharp text, UTR/numbers & QR readable while reducing 10MB to ~400KB
        const compressed = await compressImageFile(file, { maxWidth: 1920, maxHeight: 1920, quality: 0.85 });
        setScreenshotData(compressed);
      } catch (err) {
        alert("Screenshot optimize karne me samasya aayi: " + (err.message || "Please try again."));
      } finally {
        setLoading(false);
      }
    } else {
      alert("Please upload a valid image file for the screenshot.");
    }
  };

  const updateQty = (product, change) => {
    const updated = Object.assign({}, cart);
    const itemCode = String(getProp(product, "ItemCode") || "");
    if (!itemCode) return;
    
    const isAlwaysLiveBrand = String(getProp(product, "Brand") || "").toUpperCase().includes("HIKVISION") || String(getProp(product, "Brand") || "").toUpperCase().includes("VELOCITY");
    const stockVal = getNum(getProp(product, "Stock"));
    const prodName = String(getProp(product, "ProductName") || "").toLowerCase();
    const prodType = String(getProp(product, "Type") || getProp(product, "Category") || "").toLowerCase();
    
    const isCable = prodName.includes("cable") || prodType.includes("cable");
    const actualChange = isCable ? (change > 0 ? 5 : -5) : change;
    
    const newQty = getNum(updated[itemCode] ? updated[itemCode].qty : 0) + actualChange;
    const maxLimit = isAlwaysLiveBrand ? 99999 : stockVal;
    
    if (newQty > maxLimit && maxLimit > 0 && !isAlwaysLiveBrand) {
      return alert("Maximum stock limit reached!");
    }
    
    const itemTitle = String(getProp(product, "ProductName") || getProp(product, "Product Name") || itemCode);
    const itemPrice = getNum(getProp(product, "DealerPrice") || product.DealerPrice || product.rate || product.price);

    if (newQty <= 0) {
      delete updated[itemCode];
      if (globalProps && typeof globalProps.logSpyData === "function") {
        globalProps.logSpyData("Removed from Cart", `${itemTitle} (${itemCode})`);
      }
    } else {
      updated[itemCode] = Object.assign({}, product, { qty: newQty });
      if (globalProps && typeof globalProps.logSpyData === "function") {
        globalProps.logSpyData(
          change > 0 ? "Cart Qty Increased" : "Cart Qty Decreased",
          `${itemTitle} | Qty: ${newQty} | Rate: ?${itemPrice}`
        );
      }
    }
    setCart(updated);
  };

  const handleCheckout = function() {
    // 🟢 LOCK SYSTEM FOR DOUBLE CLICK BUG
    if (submitLock.current === true) return;

    if (!paymentMode) {
      return alert(lang === "mr" ? "कृपया पेमेंट पद्धत निवडा!" : lang === "hi" ? "कृपया भुगतान का तरीका चुनें!" : "Please select Payment Mode!");
    }
    if (hasSmartphone && paymentMode !== 'COD' && paymentMode !== 'UPI') {
      return alert(lang === "mr" 
        ? "मोटोरोला आणि आयफोन ऑर्डर्ससाठी फक्त COD किंवा PhonePe UPI पेमेंट उपलब्ध आहे!" 
        : lang === "hi" 
        ? "मोटोरोला और आईफ़ोन ऑर्डर्स के लिए सिर्फ COD या PhonePe UPI पेमेंट ही मान्य है!" 
        : "For Smartphone orders, only COD or UPI payment is allowed!");
    }
    if (paymentMode === 'UPI' && !screenshotData) {
      return alert(lang === "mr" ? "कृपया प्रथम पेमेंट स्क्रीनशॉट अपलोड करा!" : lang === "hi" ? "कृपया पहले भुगतान का स्क्रीनशॉट अपलोड करें!" : "Upload Payment Screenshot first!");
    }
    
    submitLock.current = true;
    setLoading(true);
    
    var itemsList = cartItems.map(function(i) { 
      return String(getProp(i, "ProductName") || "Premium Item") + " x" + getNum(i.qty); 
    });
    
    unlockedSchemes.forEach((sch) => {
      const rewardStr = String(sch.reward || "");
      const match = rewardStr.match(/^(\d+)/);
      const freeQty = match ? parseInt(match[1]) : 1;
      itemsList.push(`🎁 FREE ITEM: ${rewardStr} (Qty: ${freeQty} @ ₹1 each) - Offer: ${translateOfferText(sch.message, lang)}`);
    });
    
    if (offerItemsAmount > 0) {
      itemsList.push(`🎁 SCHEME OFFER APPLIED (0% Extra Disc): ${offerItemNames} (₹${offerItemsAmount.toLocaleString('en-IN')})`);
    }
    if (combosApplied > 0) {
      itemsList.push(`🎁 APPLIED: Combo Offer (${combosApplied}x) - Saved ₹${comboDiscountAmount}`);
    }
    if (targetDiscountAmount > 0) {
      itemsList.push(`🎯 APPLIED: Target Achievement Bonus (${targetBonusPercent}%) - Saved ₹${targetDiscountAmount}`);
    }
    const cashDiscountLabel = paymentMode === 'DAILY'
      ? 'Daily Collection Discount (2%)'
      : paymentMode === 'COD'
      ? 'COD Cash Discount (2%)'
      : 'UPI Discount (2%)';

    // 🟢 Send Daily Collection / COD Cash Discount directly in itemsList with exact label so Telegram & Sheets never mislabel it as "UPI Discount"
    if (cashDiscountAmount > 0 && (paymentMode === 'DAILY' || paymentMode === 'COD')) {
      itemsList.push(`${cashDiscountLabel}: -₹${cashDiscountAmount}`);
    }
    if (paymentMode === "NO_DISCOUNT") {
      itemsList.push(`ℹ️ PAYMENT: No Discount (0% Applied)`);
    }

    var finalItemsStr = itemsList.join(" | ");
    
    callAPI({
      action: "placeOrder",
      order: { 
        phone: user.phone, 
        shopName: user.shopName, 
        items: finalItemsStr, 
        totalAmount: baseTotalAmount, 
        finalAmount: finalAmount, 
        paymentMode: paymentMode, 
        comboDiscount: comboDiscountAmount,
        bulkDiscount: bulkDiscountAmount, 
        bulkPercent: potentialBulkPercent, 
        upiDiscount: paymentMode === 'UPI' ? cashDiscountAmount : 0,
        cashDiscountLabel: cashDiscountLabel,
        targetDiscount: targetDiscountAmount,
        targetPercent: targetBonusPercent,
        rewards: unlockedSchemes.map(s => s.reward).join(", "), 
        remarks: orderRemarks,
        screenshot: screenshotData
      }
    }).then(function(res) {
      submitLock.current = false;
      setLoading(false);
      if (res && res.success) {
        const confirmMsg = lang === 'mr'
          ? "✅ ऑर्डर निश्चित झाली!\n\nप्रिय " + user.shopName + ",\nयश मार्केटिंग निवडल्याबद्दल धन्यवाद.\n\nअंतिम रक्कम: ₹" + finalAmount.toLocaleString('en-IN') + "\n\nआम्ही लवकरच माल पाठवू."
          : lang === 'hi'
          ? "✅ ऑर्डर कन्फ़र्म हो गया!\n\nप्रिय " + user.shopName + ",\nयश मार्केटिंग चुनने के लिए धन्यवाद।\n\nअंतिम राशि: ₹" + finalAmount.toLocaleString('en-IN') + "\n\nहम जल्द ही डिस्पैच करेंगे।"
          : "✅ ORDER CONFIRMED!\n\nDear " + user.shopName + ",\nThank you for choosing Yash Marketing.\n\nFinal Amount: ₹" + finalAmount.toLocaleString('en-IN') + "\n\nWe will dispatch it shortly.";
        alert(confirmMsg);
        const orderSummary = `Val: ?${finalAmount} | Mode: ${paymentMode} | Items: ${cartItems.length} (${cartItems.map(i => (getProp(i, "ProductName") || i.ProductName || "Item") + " x" + i.qty).join(", ")})`;
        globalProps.logSpyData("Order Placed", orderSummary);
        try {
          localStorage.removeItem("yashOrderRemarks");
          localStorage.removeItem("yashPaymentMode");
        } catch (e) {}
        setOrderRemarks("");
        setPaymentMode("");
        setScreenshotData(null);
        setCart({}); 
        setView("catalog");
      } else {
        alert("❌ Order was not saved. " + (res && res.message ? res.message : "Please try again."));
      }
    }).catch(function() {
      submitLock.current = false;
      setLoading(false);
      alert("Network Error: Could not place order. Please try again.");
    });
  };

  // ==========================================
  // 5. RENDER CART UI
  // ==========================================
  return (
    <div className="p-4 bg-gray-50 min-h-screen pb-[180px] font-sans relative">

      {activeLockedSchemes.length > 0 && (
        <div className="grid grid-cols-2 gap-3 mb-6">
          {activeLockedSchemes.map((scheme, idx) => {
            const progress = calculateSchemeProgress(cartItems, scheme);
            const pct = progress.required > 0 ? Math.min((progress.current / progress.required) * 100, 100) : 0;
            const remaining = Math.max(0, progress.required - progress.current);
            return (
              <div key={`locked-${idx}`} className="p-3 rounded-2xl border-2 bg-amber-50 border-amber-300 flex flex-col justify-between shadow-sm">
                <h4 className="font-black text-[10px] uppercase text-amber-900 leading-snug">
                  {translateOfferText(scheme.message, lang)}
                </h4>
                <div className="mt-2">
                  <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden border border-gray-300 shadow-inner">
                    <div 
                      className="bg-amber-500 h-full transition-all duration-500" 
                      style={{ width: `${pct}%` }}
                    ></div>
                  </div>
                  <p className="text-[9px] font-bold mt-1 text-gray-600 leading-snug">
                    {progress.current} / {progress.required} added. Add {remaining} more to unlock!
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border p-4 mb-6">
        {cartItems.length === 0 ? (
          <div className="text-center py-12">
            <span className="text-4xl">🛒</span>
            <p className="font-black text-gray-400 mt-2 text-sm uppercase">{t('cart_empty', lang)}</p>
            <button 
              onClick={() => setView("catalog")} 
              className="mt-4 bg-blue-900 text-white text-xs font-bold px-6 py-2 rounded-xl shadow-sm"
            >
              {t('go_to_catalog', lang)}
            </button>
          </div>
        ) : (
          <React.Fragment>
            <div className="grid grid-cols-2 gap-3 mb-6">
              {cartItems.map((item) => {
                var smartImg = getSmartImage(item);
                var itemName = String(getProp(item, "ProductName") || "Premium Item");
                var dealerPrice = getNum(getProp(item, "DealerPrice"));
                var itemCode = String(getProp(item, "ItemCode") || "");
                var brandStr = String(getProp(item, "Brand") || "").toUpperCase();
                var showOnOrder = (brandStr.includes("HIKVISION") || brandStr.includes("VELOCITY")) && getNum(getProp(item, "Stock")) <= 0;
                var currentQty = getNum(item.qty);

                return (
                  <div key={itemCode} className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 flex flex-col items-center text-center relative overflow-hidden">
                    {showOnOrder && (
                      <span className="absolute top-2 left-2 bg-orange-600 text-white text-[7px] font-black px-1.5 py-0.5 rounded-md shadow-md uppercase tracking-wider z-10 animate-pulse border border-orange-400">
                        ⏳ ON ORDER
                      </span>
                    )}
                    {smartImg ? (
                      <img src={smartImg} className="w-16 h-16 object-contain mb-2 p-1" alt={itemName} />
                    ) : (
                      <div className="w-16 h-16 bg-gray-50 rounded-xl flex items-center justify-center text-gray-300 text-[10px] mb-2">
                        No Img
                      </div>
                    )}
                    <h4 className="text-xs font-black leading-tight line-clamp-2 h-8 text-gray-800 w-full px-1">
                      {translateProductName(itemName, lang)}
                    </h4>
                    <div className="font-black text-blue-900 text-sm mt-1 mb-2">
                      ₹{(dealerPrice * currentQty).toLocaleString('en-IN')}
                    </div>
                    <div className="flex items-center justify-between w-full bg-gray-100 rounded-xl p-1 border border-gray-200 mt-auto">
                      <button 
                        onClick={() => updateQty(item, -1)} 
                        className="bg-white text-gray-800 font-black w-8 h-8 rounded-lg shadow-sm flex items-center justify-center"
                      >
                        -
                      </button>
                      <span className="font-black text-blue-900 text-sm w-full text-center">
                        {currentQty}
                      </span>
                      <button 
                        onClick={() => updateQty(item, 1)} 
                        className="bg-blue-900 text-white font-black w-8 h-8 rounded-lg shadow-sm flex items-center justify-center"
                      >
                        +
                      </button>
                    </div>

                    {/* ðŸŽ LIVE ITEM SCHEME STATUS & REMAINING STOCK NEEDED */}
                    {(() => {
                      const itemSchemes = getProductSchemes(item, schemes);
                      if (!itemSchemes || itemSchemes.length === 0) return null;
                      return (
                        <div className="w-full mt-2">
                          {itemSchemes.map((sch, sIdx) => {
                            const progress = calculateSchemeProgress(cartItems, sch);
                            const remainingNeeded = Math.max(0, progress.required - progress.current);
                            return (
                              <div key={sIdx} className="w-full mt-1">
                                {progress.isUnlocked ? (
                                  <div className="w-full py-1 px-1.5 bg-green-50 border border-green-300 text-green-800 rounded-lg text-[8px] font-black flex items-center justify-center gap-1 shadow-xs">
                                    <span>ðŸŽ‰</span>
                                    <span className="truncate">{t('offer_unlocked', lang)}: {translateReward(sch.reward, lang)}</span>
                                  </div>
                                ) : (
                                  <div className="w-full py-1.5 px-2 bg-amber-50 border border-amber-300 text-amber-900 rounded-lg text-[8px] font-bold flex flex-col items-center justify-center gap-1 shadow-xs">
                                    <div className="flex items-center justify-between w-full text-[8px]">
                                      <span>⚡ {t('need_more_for_reward', lang, { count: remainingNeeded, reward: translateReward(sch.reward, lang) })}</span>
                                    </div>
                                    <div className="w-full bg-amber-200 h-1.5 rounded-full overflow-hidden">
                                      <div 
                                        className="bg-amber-600 h-full transition-all duration-300" 
                                        style={{ width: Math.min((progress.current / progress.required) * 100, 100) + '%' }}
                                      ></div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                );
              })}

              {unlockedSchemes.map((sch, idx) => {
                const rewardStr = String((sch && sch.reward) || "");
                const match = rewardStr.match(/^(\d+)/);
                const freeQty = match ? parseInt(match[1]) : 1;
                const cost = freeQty * 1; 

                return (
                  <div key={`freebie-${idx}`} className="bg-green-50 rounded-2xl p-3 shadow-sm border border-green-200 flex flex-col items-center text-center relative overflow-hidden">
                    <div className="absolute top-0 right-0 bg-green-600 text-white text-[7px] font-black px-2 py-1 rounded-bl-xl uppercase tracking-widest shadow-md z-20">
                      {t('one_rupee_pc', lang)}
                    </div>
                    <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center text-2xl shadow-inner mb-2 border border-green-100">
                      🎁
                    </div>
                    <h4 className="text-[10px] font-black text-green-900 leading-tight line-clamp-2 h-8 w-full">
                      {translateReward(rewardStr, lang)}
                    </h4>
                    <div className="font-black text-green-700 text-sm mt-auto pt-2">
                      ₹{cost}
                    </div>
                    <div className="text-[9px] font-black text-green-800 bg-green-200 px-2 py-0.5 rounded mt-1 flex flex-col items-center justify-center">
                      <span>Qty: {freeQty}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between items-center mt-3 pt-3 border-t-2 border-dashed border-gray-200">
              <span className="font-bold text-gray-500 uppercase text-[10px]">{t("net_value", lang)}</span>
              <span className="font-black text-lg text-gray-900">
                ₹{baseTotalAmount.toLocaleString('en-IN')}
              </span>
            </div>

            {totalFreebieCost > 0 && (
              <div className="flex justify-between items-center mt-3 text-gray-700 bg-gray-50 p-2.5 rounded-xl border border-gray-200 shadow-sm">
                <span className="font-black uppercase text-[10px] flex items-center gap-1">
                  🎁 Freebies Billing (₹1/pc)
                </span>
                <span className="font-black text-sm">
                  +₹{totalFreebieCost.toLocaleString('en-IN')}
                </span>
              </div>
            )}
            
            {smartphoneAmount > 0 && (
              <div className="flex justify-between items-center mt-3 p-2.5 bg-amber-50/90 rounded-xl border border-amber-200 shadow-2xs">
                <span className="font-black uppercase text-[10px] text-amber-900 flex items-center gap-1.5">
                  <span>📱</span> Smartphones & iPhone ({cartItems.filter(isItemSmartphone).reduce((a,c) => a + getNum(c.qty), 0)} Pcs)
                </span>
                <span className="font-black text-xs text-amber-950">
                  ₹{smartphoneAmount.toLocaleString('en-IN')} <span className="text-[9px] font-bold text-amber-700">(Net • 0% Extra Disc)</span>
                </span>
              </div>
            )}
            
            {offerItemsAmount > 0 && (
              <div className="flex flex-col mt-3 p-2.5 bg-indigo-50/90 rounded-xl border border-indigo-200 shadow-2xs gap-0.5">
                <div className="flex justify-between items-center">
                  <span className="font-black uppercase text-[10px] text-indigo-950 flex items-center gap-1.5">
                    <span>🎁</span> Scheme Offer Applied ({offerItemsQty} Pcs)
                  </span>
                  <span className="font-black text-xs text-indigo-950">
                    ₹{offerItemsAmount.toLocaleString('en-IN')} <span className="text-[9px] font-bold text-indigo-700">(0% Extra Disc)</span>
                  </span>
                </div>
                {offerItemNames && (
                  <div className="text-[9px] font-bold text-indigo-700 leading-snug">
                    Scheme active — Only offer applies on: {offerItemNames}
                  </div>
                )}
              </div>
            )}
            {combosApplied > 0 && comboDiscountAmount > 0 && (
              <div className="flex justify-between items-center mt-3 text-pink-700 bg-pink-50 p-2.5 rounded-xl border border-pink-200 shadow-sm">
                <span className="font-black uppercase text-[10px] flex items-center gap-1">
                  🔥 Combo Offer Applied ({combosApplied}x)
                </span>
                <span className="font-black text-sm">
                  -₹{comboDiscountAmount.toLocaleString('en-IN')}
                </span>
              </div>
            )}
            
            {bulkDiscountAmount > 0 && (
              <div className="flex justify-between items-center mt-2 text-green-700">
                <span className="font-black uppercase text-[10px]">
                  Bulk Discount ({potentialBulkPercent}%)
                </span>
                <span className="font-black text-sm">
                  -₹{bulkDiscountAmount.toLocaleString('en-IN')}
                </span>
              </div>
            )}
            
            {cashDiscountAmount > 0 && (
              <div className="flex justify-between items-center mt-2 text-green-700">
                <span className="font-black uppercase text-[10px]">
                  {paymentMode === 'DAILY'
                    ? 'Daily Collection Discount (2%)'
                    : paymentMode === 'COD'
                    ? 'COD Cash Discount (2%)'
                    : 'UPI Discount (2%)'}
                </span>
                <span className="font-black text-sm">
                  -₹{cashDiscountAmount.toLocaleString('en-IN')}
                </span>
              </div>
            )}
            {targetDiscountAmount > 0 && (
              <div className="flex justify-between items-center mt-2 text-emerald-700 bg-emerald-50 p-2 rounded-xl border border-emerald-200">
                <span className="font-black uppercase text-[10px] flex items-center gap-1">
                  <span>🎯</span> {t('target_discount_label', lang)} ({targetBonusPercent}%)
                </span>
                <span className="font-black text-sm">
                  -₹{targetDiscountAmount.toLocaleString('en-IN')}
                </span>
              </div>
            )}

          </React.Fragment>
        )}
      </div>

      {cartItems.length > 0 && (
        <React.Fragment>
          {(!isEligibleForDiscount) && totalMissedSavings > 0 && (
            <div className="mb-6 p-4 rounded-2xl bg-red-50 border-2 border-red-500 shadow-md animate-pulse">
              <h4 className="font-black text-red-900 text-sm flex items-center gap-2">
                ⚠️ {t('missed_savings_title', lang, { amount: totalMissedSavings.toLocaleString('en-IN') })}
              </h4>
              <p className="text-[10px] font-bold text-red-700 mt-1.5 leading-snug">
                {t('missed_savings_hint', lang, { amount: totalMissedSavings.toLocaleString('en-IN') })}
              </p>
            </div>
          )}

          <h2 className="font-black text-gray-800 text-xl mb-4">{t('payment_mode_title', lang)}</h2>
          
          <div className="space-y-3 mb-8">
            <div 
              onClick={() => handleSelectPaymentMode('COD')} 
              className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${paymentMode === 'COD' ? 'border-blue-600 bg-blue-50 shadow-md' : 'border-gray-200 bg-white'}`}
            >
              <div className="flex justify-between items-center">
                <div className="font-black text-blue-900 flex items-center gap-1.5 tracking-tight text-sm">
                  {t('payment_cod', lang)}
                  <span className="text-[9px] font-bold text-gray-500">(2% CASH DISCOUNT)</span>
                </div>
                <div className="bg-red-500 text-white text-[8px] px-2 py-0.5 rounded font-black">
                  EXTRA SAVINGS
                </div>
              </div>
            </div>

            <div 
              onClick={() => handleSelectPaymentMode('UPI')} 
              className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${paymentMode === 'UPI' ? 'border-purple-600 bg-purple-50 shadow-md' : 'border-gray-200 bg-white'}`}
            >
              <div className="flex justify-between items-center">
                <div className="font-black text-purple-900 flex items-center gap-1.5 tracking-tight text-sm">
                  <span className="bg-purple-600 text-white text-[10px] px-1.5 py-0.5 rounded font-bold">
                    PhonePe
                  </span> 
                  UPI <span className="text-[9px] font-bold text-gray-500">(2% CASH DISCOUNT)</span>
                </div>
                <div className="bg-red-500 text-white text-[8px] px-2 py-0.5 rounded font-black">
                  EXTRA SAVINGS
                </div>
              </div>
              
              {paymentMode === 'UPI' && (
                <div 
                  className="mt-4 bg-white p-4 rounded-xl border border-purple-200 text-center animate-fade-in" 
                  onClick={(e) => e.stopPropagation()}
                >
                  <p className="text-xs font-bold mb-3">
                    Scan & Pay Exactly: <span className="text-purple-700 text-xl font-black">₹{finalAmount.toLocaleString('en-IN')}</span>
                  </p>
                  <div className="relative inline-block border-4 border-purple-700 p-2 rounded-2xl bg-white shadow-md mb-2">
                    <img 
                      src={PHONEPE_QR_URL} 
                      className="w-48 h-48 object-contain mx-auto" 
                      alt="PhonePe UPI Barcode" 
                    />
                    <div className="absolute -bottom-2.5 left-1/2 transform -translate-x-1/2 bg-purple-700 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                      PhonePe QR
                    </div>
                  </div>
                  <div className="text-center font-black text-purple-900 mt-3 mb-3 bg-purple-100 py-2 rounded-xl border border-purple-200 select-all">
                    UPI NO: {UPI_NUMBER}
                  </div>
                  <p className="text-[10px] font-bold mb-3 text-gray-400">
                    {screenshotData ? "✅ Screenshot Uploaded & Sharp Ready" : "Upload Screenshot after payment to confirm order"}
                  </p>
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleScreenshotUpload} 
                    className="text-[10px] block mx-auto text-purple-900 font-black" 
                  />
                </div>
              )}
            </div>
            
            {/* 📱 SMARTPHONE POLICY CALLOUT BANNER */}
            {hasSmartphone && (
              <div className="mb-4 p-3 bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-400 rounded-2xl shadow-2xs">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-base">📱</span>
                  <span className="text-xs font-black uppercase text-amber-950 tracking-wider">
                    Motorola, iPhone & Poco Policy
                  </span>
                </div>
                <p className="text-[11px] font-bold text-amber-900 leading-snug">
                  {lang === 'mr'
                    ? "मोटोरोला आणि आयफोनसाठी फक्त COD किंवा PhonePe UPI पेमेंट बंधनकारक आहे. यावर कोणतीही अतिरिक्त सूट किंवा टार्गेट काउंट लागू नाही."
                    : lang === 'hi'
                    ? "मोटोरोला और आईफ़ोन के लिए सिर्फ COD या PhonePe UPI पेमेंट अनिवार्य है। इस पर कोई अतिरिक्त छूट या टारगेट काउंट लागू नहीं होगा।"
                    : "For Motorola, iPhone & Poco, COD or UPI payment is mandatory. No additional cash/bulk discounts or target credit apply."}
                </p>
              </div>
            )}
            <div 
              onClick={() => {
                if (hasSmartphone) {
                  alert(lang === "mr" 
                    ? "मोटोरोला आणि आयफोन ऑर्डर्ससाठी फक्त COD किंवा PhonePe UPI पेमेंट उपलब्ध आहे!" 
                    : lang === "hi" 
                    ? "मोटोरोला और आईफ़ोन ऑर्डर्स के लिए सिर्फ COD या PhonePe UPI पेमेंट ही मान्य है!" 
                    : "For Smartphone orders, only COD or UPI payment is allowed!");
                  return;
                }
                handleSelectPaymentMode('DAILY');
              }} 
              className={`p-4 rounded-2xl border-2 transition-all ${
                hasSmartphone 
                  ? 'opacity-40 cursor-not-allowed bg-gray-100 border-gray-200' 
                  : paymentMode === 'DAILY' ? 'border-emerald-600 bg-emerald-50 shadow-md cursor-pointer' : 'border-gray-200 bg-white cursor-pointer'
              }`}
            >
              <div className="flex justify-between items-center">
                <div className="font-black text-emerald-950 flex items-center gap-1.5 tracking-tight text-sm">
                  <span>🤝</span> {t('payment_daily', lang)}
                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300">(2% DISCOUNT)</span>
                </div>
                <div className="bg-red-500 text-white text-[8px] px-2 py-0.5 rounded font-black">
                  EXTRA SAVINGS
                </div>
              </div>
              
              {!hasSmartphone && paymentMode === 'DAILY' && (
                <div className="mt-4 rounded-xl overflow-hidden shadow-inner border border-gray-300">
                  <iframe 
                    title="Daily Collection Guide"
                    width="100%" 
                    height="180" 
                    src="https://www.youtube.com/embed/tgbNymZ7vqY" 
                    frameBorder="0" 
                    allowFullScreen
                  ></iframe>
                </div>
              )}
            </div>
            {/* 🚫 NO DISCOUNT OPTION */}
            <div 
              onClick={() => {
                if (hasSmartphone) {
                  alert(lang === "mr" 
                    ? "मोटोरोला आणि आयफोन ऑर्डर्ससाठी फक्त COD किंवा PhonePe UPI पेमेंट उपलब्ध आहे!" 
                    : lang === "hi" 
                    ? "मोटोरोला और आईफ़ोन ऑर्डर्स के लिए सिर्फ COD या PhonePe UPI पेमेंट ही मान्य है!" 
                    : "For Smartphone orders, only COD or UPI payment is allowed!");
                  return;
                }
                handleSelectPaymentMode('NO_DISCOUNT');
              }} 
              className={`p-4 rounded-2xl border-2 transition-all ${
                hasSmartphone 
                  ? 'opacity-40 cursor-not-allowed bg-gray-100 border-gray-200' 
                  : paymentMode === 'NO_DISCOUNT' ? 'border-amber-600 bg-amber-50 shadow-md cursor-pointer' : 'border-gray-200 bg-white cursor-pointer'
              }`}
            >
              <div className="flex justify-between items-center">
                <div className="font-black text-gray-800 flex items-center gap-1.5 tracking-tight text-sm">
                  <span>🚫</span> {t('payment_no_discount', lang)}
                </div>
                <div className="bg-gray-200 text-gray-600 border border-gray-300 text-[8px] px-2 py-0.5 rounded font-black uppercase">
                  {t('zero_percent_discount', lang) || "0% Discount"}
                </div>
              </div>
              <p className="text-[10px] text-gray-500 font-bold mt-1">
                {t('payment_no_discount_desc', lang)}
              </p>
            </div>
          </div>
          
          <div className="mt-4 mb-8">
            <h3 className="font-black text-gray-800 text-sm mb-2 uppercase">💬 {t('order_remarks', lang)}</h3>
            <textarea
              value={orderRemarks}
              onChange={handleRemarksChange}
              placeholder={t('order_remarks_placeholder', lang)}
              className="w-full bg-white p-4 rounded-2xl border-2 border-gray-200 focus:border-blue-600 outline-none font-bold text-xs text-gray-700 shadow-sm transition-all"
              rows="2"
            ></textarea>
          </div>
          
          <div className="fixed bottom-[55px] left-0 right-0 max-w-md mx-auto bg-white border-t border-gray-200 p-4 rounded-t-3xl shadow-[0_-10px_25px_rgba(0,0,0,0.1)] z-40">
            <div className="flex justify-between items-center mb-1 text-[10px] font-bold text-gray-400 uppercase">
              <span>{t('subtotal', lang)}</span>
              <span className="line-through font-mono">
                ₹{baseTotalAmount.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between items-center mb-3">
              <span className="font-black text-gray-800 text-lg">{t('final_amount', lang)}</span>
              <span className="text-blue-900 text-2xl font-black">
                ₹{finalAmount.toLocaleString('en-IN')}
              </span>
            </div>
            <button 
              onClick={handleCheckout} 
              disabled={loading || submitLock.current} 
              className={`w-full text-white font-black text-base py-3.5 rounded-2xl shadow-lg active:scale-95 flex justify-center items-center ${(!paymentMode || submitLock.current) ? 'bg-gray-300' : 'bg-blue-900'}`}
            >
              {loading ? (
                <div className="border-4 border-white border-t-transparent w-6 h-6 rounded-full spinner"></div>
              ) : (
                t('confirm_order', lang)
              )}
            </button>
          </div>
        </React.Fragment>
      )}
    </div>
  );
}




