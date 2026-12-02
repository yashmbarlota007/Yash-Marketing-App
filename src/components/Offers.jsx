import React, { useState, useEffect } from 'react';
import { t, translateOfferText, translateReward, translateProductName } from '../utils/translations';
import { API_URL, getNum, getProp, getSmartImage, groupProductsByVariant, calculateSchemeProgress, DEFAULT_DISCOUNTS, getProductNetRate, normalizeSchemes } from '../utils/helpers';


// 🎯 VERIFIED HIGH-RESOLUTION HERO PRODUCT IMAGES FOR SCHEME CAMPAIGNS
export const CAMPAIGN_HERO_IMAGES = {
  'boat_a325': 'https://www.boat-lifestyle.com/cdn/shop/products/Untitled-10_600x.png?v=1618990378',
  'boat_65w': 'https://www.boat-lifestyle.com/cdn/shop/files/Artboard_2_copy_2_4198d185-e790-4939-811a-1d35c6f431ac_900x.jpg?v=1765188185',
  'boat_astra': 'https://www.boat-lifestyle.com/cdn/shop/files/Frame206_900x.png?v=1780054589',
  'boat_rockerz': 'https://www.boat-lifestyle.com/cdn/shop/files/Mainimage_46d66019-a3af-4a92-86be-a585c5148652_1500x.png?v=1769674253',
  'combo_velocity': 'https://m.media-amazon.com/images/I/51CudQHnqtL._SY550_.jpg',
  'velocity_wave': 'https://m.media-amazon.com/images/I/719lp39lKKL._SY741_.jpg',
  'velocity_airpods': 'https://m.media-amazon.com/images/I/51CudQHnqtL._SY550_.jpg',
  'hikvision': 'https://m.media-amazon.com/images/I/711vYqr0R8L._SX679_.jpg'
};

export const DEFAULT_CAMPAIGN_DPS = {
  'boat_a325': 199,
  'boat_65w': 299,
  'boat_astra': 1249,
  'boat_rockerz': 699,
  'combo_velocity': 649,
  'velocity_wave': 200,
  'velocity_airpods': 299,
  'hikvision': 8999
};

export default function OffersView(props) {
  // ==========================================
  // 1. PROPS & STATE INITIALIZATION
  // ==========================================
  var products = props.products || [];
  var cart = props.cart;
  var setCart = props.setCart;
  var setView = props.setView;
  var lang = props.lang || 'en';
  var globalProps = props.globalProps || {};
  var setProducts = props.setProducts;

  const [schemes, setSchemes] = useState([]);
  const [discounts, setDiscounts] = useState(DEFAULT_DISCOUNTS);
  const [showProductsModal, setShowProductsModal] = useState(false);
  const [activeSchemeProducts, setActiveSchemeProducts] = useState([]);
  const [activeSchemeTitle, setActiveSchemeTitle] = useState("");
  const [activeVariants, setActiveVariants] = useState({});
  const [isComboModal, setIsComboModal] = useState(false);

  // If products are not yet in state, fetch immediately so modals and cards have all live variant data
  useEffect(() => {
    if (!products || products.length === 0) {
      fetch(API_URL + (API_URL.includes('?') ? '&' : '?') + 't=' + Date.now(), {
        method: 'POST',
        body: JSON.stringify({ action: "getProducts" }),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
      })
      .then((r) => r.json())
      .then((res) => {
        if (res && res.success && Array.isArray(res.data)) {
          const live = res.data.map(p => {
            const copy = Object.assign({}, p);
            const rawPrice = getProp(copy, "DealerPrice") || copy.DealerPrice || copy.rate || copy.price;
            copy.DealerPrice = getNum(rawPrice);
            return copy;
          });
          if (typeof setProducts === 'function') {
            setProducts(live);
          }
        }
      })
      .catch(() => {});
    }
  }, [products, setProducts]);

  const [activeComboPrice, setActiveComboPrice] = useState(400);
  const [selectedBrand, setSelectedBrand] = useState('ALL');

  // ==========================================
  // 2. DATA FETCHING (API CALLS)
  // ==========================================
  useEffect(() => {
    fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({ action: "getSchemes" }),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    })
    .then((r) => r.json())
    .then((res) => { if (res && res.success) setSchemes(normalizeSchemes(res.data)); })
    .catch(() => {});

    fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({ action: "getDiscounts" }),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    })
    .then((r) => r.json())
    .then((res) => { if (res && res.success && Array.isArray(res.data) && res.data.length > 0) setDiscounts(res.data); })
    .catch(() => {});
  }, []);

  const cartItems = Object.values(cart);

  // ==========================================
  // 3. CART UPDATE LOGIC
  // ==========================================
  const updateQty = (product, change) => {
    const updated = Object.assign({}, cart);
    const itemCode = String(getProp(product, "ItemCode") || "");
    if (!itemCode) return;
    
    const stockVal = getNum(getProp(product, "Stock"));
    const brandStr = String(getProp(product, "Brand") || "").toUpperCase();
    const nameStr = String(getProp(product, "ProductName") || "").toUpperCase();
    const isAlwaysLiveBrand = brandStr.includes("HIKVISION") || brandStr.includes("VELOCITY") || nameStr.includes("HIKVISION") || nameStr.includes("VELOCITY");
    
    const prodName = String(getProp(product, "ProductName") || "").toLowerCase();
    const prodType = String(getProp(product, "Type") || getProp(product, "Category") || "").toLowerCase();
    const isCable = prodName.includes("cable") || prodType.includes("cable");
    const actualChange = isCable ? (change > 0 ? 5 : -5) : change;
    
    const newQty = getNum(updated[itemCode] ? updated[itemCode].qty : 0) + actualChange;
    const maxLimit = isAlwaysLiveBrand ? 99999 : stockVal;
    
    if (newQty > maxLimit && maxLimit > 0 && !isAlwaysLiveBrand) {
      return alert("Maximum stock limit reached!");
    }
    
    if (newQty <= 0) {
      delete updated[itemCode]; 
    } else {
      updated[itemCode] = Object.assign({}, product, { qty: newQty });
    }
    setCart(updated);
  };

  // ==========================================
  // 4. SCHEME & COMBO DETECTION
  // ==========================================
  const isComboScheme = (s) => {
    return String(s.type).toUpperCase().includes('COMBO') || 
           String(s.message).toUpperCase().includes('COMBO') || 
           String(s.target).toUpperCase().includes('COMBO') ||
           String(s.reward).toUpperCase().includes('COMBO');
  };

  const handleViewItems = (scheme) => {
    if (globalProps && typeof globalProps.logSpyData === "function") {
      globalProps.logSpyData("Offer Scheme Clicked", `Scheme: ${scheme.message || scheme.target || "Special Scheme"}`);
    }
    const targetStr = String(scheme.target || "").toLowerCase();
    const targets = targetStr.split(",").map((t) => t.trim()).filter(Boolean);
    const isCombo = isComboScheme(scheme);
    setIsComboModal(isCombo);

    if (isCombo) {
      const msgStr = String(scheme.message || "");
      const rwdStr = String(scheme.reward || "");
      const match = msgStr.match(/₹(\d+)/) || rwdStr.match(/₹(\d+)/) || rwdStr.match(/(\d+)/);
      setActiveComboPrice(match ? parseInt(match[1] || match[0]) : 400);
    }

    let eligibleProducts = products.filter((p) => {
      const brand = String(getProp(p, "Brand") || "").toLowerCase();
      const name = String(getProp(p, "ProductName") || "").toLowerCase();
      const type = String(getProp(p, "Type") || getProp(p, "Category") || "").toLowerCase();
      
      if (isCombo) {
        let broadTargets = targets.map((t) => t.split(" ").slice(0, 2).join(" "));
        return broadTargets.some((t) => name.includes(t) || brand.includes(t));
      }
      return targets.some((t) => brand === t || name.includes(t) || type === t);
    });

    eligibleProducts = eligibleProducts.filter((p) => {
      const stockVal = getNum(getProp(p, "Stock"));
      const brandStr = String(getProp(p, "Brand") || "").toUpperCase();
      const nameStr = String(getProp(p, "ProductName") || "").toUpperCase();
      const isAlwaysLive = brandStr.includes("HIKVISION") || brandStr.includes("VELOCITY") || nameStr.includes("HIKVISION") || nameStr.includes("VELOCITY");
      return stockVal > 0 || isAlwaysLive;
    });

    if (eligibleProducts.length === 0) {
      alert("Is scheme ke eligible products abhi stock mein nahi hain.");
      return;
    }

    setActiveSchemeProducts(eligibleProducts);
    let modalTitle = String(scheme.message || "").trim();
    if (!isCombo && modalTitle.includes(",")) {
      const buyGetMatch = modalTitle.match(/(buy\s*\d+\s*get\s*\d+\s*free)/i);
      if (buyGetMatch) {
        modalTitle = buyGetMatch[1].replace(/\s+/g, " ").replace(/(\d+)\s*free/i, "$1 Free").trim();
      }
    }
    setActiveSchemeTitle(modalTitle);
    setShowProductsModal(true);
  };

  const handleAddModalCombo = () => {
    if (globalProps && typeof globalProps.logSpyData === "function") {
      globalProps.logSpyData("Combo Added from Offers", `Combo: ${activeSchemeTitle || "Special Combo"}`);
    }
    let updated = Object.assign({}, cart);
    groupedModalProducts.forEach((p) => {
      var activeItemCode = activeVariants[String(getProp(p, "ItemCode") || "")] || 
        (p.variants && p.variants[0] ? String(getProp(p.variants[0], "ItemCode") || "") : String(getProp(p, "ItemCode") || ""));
      var activeVariant = p.variants ? p.variants.find((v) => String(getProp(v, "ItemCode") || "") === activeItemCode) || p : p;
      const itemCode = String(getProp(activeVariant, "ItemCode"));
      
      updated[itemCode] = Object.assign({}, activeVariant, { qty: getNum(updated[itemCode]?.qty || 0) + 10 });
    });
    setCart(updated);
    
    if (globalProps && typeof globalProps.triggerCelebrationModal === 'function') {
      globalProps.triggerCelebrationModal({
        title: "Velocity Boss + Airpods Gifting Combo",
        reward: "10 Pairs Combo @ ₹400/pair (You Save ₹" + modalSavings + "!)",
        img: CAMPAIGN_HERO_IMAGES['combo_velocity'],
        netRateText: "Combo Rate: ₹400/pair"
      });
    } else if (window.confetti) {
      window.confetti({ particleCount: 200, spread: 90, origin: { y: 0.5 } });
    }
    setShowProductsModal(false);
  };

  const groupedModalProducts = groupProductsByVariant(activeSchemeProducts);
  const orig10PairPrice = groupedModalProducts.reduce((sum, p) => sum + (getNum(getProp(p, "DealerPrice")) * 10), 0);
  const combo10PairPrice = activeComboPrice * 10;
  const modalSavings = orig10PairPrice > combo10PairPrice ? orig10PairPrice - combo10PairPrice : 0;

  // ==========================================
  // 5. PHOTOGENIC OFFER CARDS BUILDER
  // ==========================================
  const offerCards = React.useMemo(() => {
    if (!schemes || !Array.isArray(schemes) || schemes.length === 0) return [];

    const cards = [];

    schemes.forEach((sch) => {
      const isCombo = isComboScheme(sch);
      const targetStr = String(sch.target || '').toLowerCase().trim();

      let groupKey = targetStr;
      if (isCombo) groupKey = 'combo_velocity';
      else if (targetStr.includes('velocity neckband wave')) groupKey = 'velocity_wave';
      else if (targetStr.includes('velocity airpods tws pods')) groupKey = 'velocity_airpods';
      else if (targetStr.includes('a325')) groupKey = 'boat_a325';
      else if (targetStr.includes('65w') || targetStr.includes('c to c')) groupKey = 'boat_65w';
      else if (targetStr.includes('astra')) groupKey = 'boat_astra';
      else if (targetStr.includes('rockerz') || targetStr.includes('summit')) groupKey = 'boat_rockerz';
      else if (targetStr.includes('hikvision')) groupKey = 'hikvision';

      let existingCard = cards.find(c => c.key === groupKey);
      if (!existingCard) {
        const targets = targetStr.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
        let matchedProds = (products || []).filter(p => {
          const name = String(getProp(p, 'ProductName')).toLowerCase();
          const brand = String(getProp(p, 'Brand')).toLowerCase();
          const type = String(getProp(p, 'Type') || getProp(p, 'Category')).toLowerCase();
          if (isCombo) {
            return name.includes('boss') || name.includes('velocity airpods');
          }
          return targets.some(t => name.includes(t) || brand.includes(t) || type.includes(t));
        });

        // Filter in-stock or always-live
        const liveMatched = matchedProds.filter(p => {
          const stockVal = getNum(getProp(p, "Stock"));
          const brandStr = String(getProp(p, "Brand") || "").toUpperCase();
          const nameStr = String(getProp(p, "ProductName") || "").toUpperCase();
          const isAlwaysLive = brandStr.includes("HIKVISION") || brandStr.includes("VELOCITY") || nameStr.includes("HIKVISION") || nameStr.includes("VELOCITY");
          return stockVal > 0 || isAlwaysLive;
        });

        const effectiveProds = liveMatched.length > 0 ? liveMatched : matchedProds;
        const heroProd = effectiveProds.find(p => getSmartImage(p)) || effectiveProds[0];
        const heroImg = (heroProd ? getSmartImage(heroProd) : null) || CAMPAIGN_HERO_IMAGES[groupKey] || 'https://www.boat-lifestyle.com/cdn/shop/products/Untitled-10_600x.png?v=1618990378';
        const dp = (heroProd ? getNum(getProp(heroProd, 'DealerPrice') || getProp(heroProd, 'Price') || heroProd.rate || heroProd.price) : 0) || DEFAULT_CAMPAIGN_DPS[groupKey] || 0;
        const brand = heroProd ? String(getProp(heroProd, 'Brand') || 'OFFER').toUpperCase() : (targetStr.includes('boat') ? 'BOAT' : targetStr.includes('velocity') ? 'VELOCITY' : 'EXCLUSIVE');

        let title = sch.message;
        let subtitle = "";
        let badge = "🎁 SPECIAL OFFER";
        let badgeGradient = "from-emerald-600 via-teal-600 to-emerald-700";

        if (isCombo) {
          title = "Velocity Boss Neckband + Airpods Gifting Combo";
          subtitle = "Special Combo Package: 1 Neckband + 1 Airpods Pair @ ₹400/- only";
          badge = "🔥 COMBO @ ₹400";
          badgeGradient = "from-amber-500 via-orange-600 to-amber-600";
        } else if (groupKey === 'boat_a325') {
          title = "boAt Type-C A325 Braided Fast Cable";
          subtitle = "Buy 20 Get 20 Free • Buy 50 Get 75 Free";
          badge = "🔥 BUY 20 GET 20 FREE";
          badgeGradient = "from-amber-500 via-orange-600 to-red-600";
        } else if (groupKey === 'boat_rockerz') {
          title = "boAt Rockerz Bluetooth Neckbands";
          subtitle = "Summit, 261 Pro, Bold & Strive (Buy any 10 pcs, get 1 Free)";
          badge = "🎁 BUY 10 GET 1 FREE";
          badgeGradient = "from-blue-600 via-indigo-600 to-blue-800";
        } else if (groupKey === 'boat_astra') {
          title = "boAt & GoBoult Smartwatches";
          subtitle = "Buy any 10 pcs, get 1 Free";
          badge = "⌚ BUY 10 GET 1 FREE";
          badgeGradient = "from-purple-600 via-indigo-600 to-purple-800";
        } else if (groupKey === 'boat_65w') {
          title = "boAt 65W Fast Charging Type C to C Cable";
          subtitle = "Buy 20 get 30 Free boAt A325 Cables (or Buy 50 get 100 Free)";
          badge = "⚡ BUY 20 GET 30 FREE";
          badgeGradient = "from-teal-600 via-emerald-600 to-teal-800";
        } else if (groupKey === 'velocity_wave') {
          title = "Velocity Neckband Wave";
          subtitle = "Volume Slabs: Buy 10+1, 15+2, 20+3, 25+5 Free";
          badge = "🔥 BUY 10+1 TO 25+5 FREE";
          badgeGradient = "from-rose-600 via-red-600 to-rose-700";
        } else if (groupKey === 'velocity_airpods') {
          title = "Velocity Airpods TWS Pods";
          subtitle = "Velo Pods, Z55, ShinePods & More (Buy 10+1 to 25+5 Free)";
          badge = "🎧 BUY 10+1 TO 25+5 FREE";
          badgeGradient = "from-cyan-600 via-blue-600 to-indigo-700";
        } else if (groupKey === 'hikvision') {
          title = "Hikvision Pen Drives & Memory Cards";
          subtitle = "Buy 25 Pcs get 1 Free Raincoat • Buy 60 Pcs get 1 Free VIP Trolley Bag (₹9999/-)";
          badge = "🎁 1 FREE VIP BAG / RAINCOAT";
          badgeGradient = "from-slate-800 via-gray-900 to-black";
        }

        existingCard = {
          key: groupKey,
          isCombo,
          brand,
          title,
          subtitle,
          badge,
          badgeGradient,
          heroProd,
          heroImg,
          dp,
          matchedProds: effectiveProds,
          slabs: []
        };
        cards.push(existingCard);
      }

      const minQty = getNum(sch.minQty);
      let freeQty = 0;
      const pcsMatch = String(sch.reward || '').match(/(\d+)\s*(?:pcs|pc)/i);
      if (pcsMatch) freeQty = parseInt(pcsMatch[1], 10);
      else if (/^\d+$/.test(String(sch.reward || '').trim())) freeQty = parseInt(sch.reward, 10);
      if (!freeQty) {
        const msgMatch = String(sch.message || '').match(/buy\s*(\d+)\s*(?:pcs)?\s*get\s*([a-z0-9\s]*?)(\d+)\s*(?:pcs)?\s*free/i);
        if (msgMatch) freeQty = parseInt(msgMatch[3], 10);
      }

      let netPrice = existingCard.dp > 0 && freeQty > 0 ? Math.round((existingCard.dp * minQty) / (minQty + freeQty)) : null;

      // Clean reward name and format gift text
      const rawReward = String(sch.reward || '').trim();
      let giftText = "🎁 1 Free Gift";
      if (freeQty > 0) {
        giftText = `🎁 ${freeQty} Free Pcs`;
      } else if (rawReward) {
        let clean = rawReward.replace(/^(1\s*|free\s*)+/i, '').trim();
        if (clean.toLowerCase().includes('vip trolley')) {
          clean = 'VIP Trolley Bag';
        }
        giftText = `🎁 1 Free ${clean}`;
      }

      const slabLabel = freeQty > 0 
        ? `Buy ${minQty} Get ${freeQty} Free` 
        : `Buy ${minQty} Pcs`;

      existingCard.slabs.push({
        scheme: sch,
        minQty,
        reward: sch.reward,
        message: sch.message,
        freeQty,
        netPrice,
        label: slabLabel,
        giftText: giftText
      });
    });

    cards.forEach(card => {
      card.slabs.sort((a, b) => a.minQty - b.minQty);
      const primarySlab = card.slabs[0];
      const bestSlab = card.slabs.reduce((best, cur) => (cur.netPrice && cur.netPrice < (best.netPrice || 99999)) ? cur : best, card.slabs[0]);

      card.primarySlab = primarySlab;
      card.bestSlab = bestSlab;
      card.primaryNetPrice = primarySlab ? primarySlab.netPrice : null;
      card.bestNetPrice = bestSlab ? bestSlab.netPrice : null;

      if (card.isCombo) {
        card.progress = { isUnlocked: false, current: 0, required: 10 };
      } else {
        card.progress = calculateSchemeProgress(cartItems, primarySlab ? primarySlab.scheme : card.slabs[0]?.scheme);
      }
    });

    return cards;
  }, [schemes, products, cartItems]);

  // Filtered Cards
  const filteredCards = React.useMemo(() => {
    if (selectedBrand === 'ALL') return offerCards;
    return offerCards.filter(c => c.brand.toUpperCase().includes(selectedBrand.toUpperCase()));
  }, [offerCards, selectedBrand]);

  // ==========================================
  // 6. RENDER UI
  // ==========================================
  return (
    <div className="p-3 sm:p-4 bg-gray-50 min-h-screen pb-[200px] font-sans animate-fade-in relative">
      
      {/* 🔝 HEADER BANNER */}
      <div className="mb-4 bg-gradient-to-r from-blue-950 via-indigo-900 to-blue-900 text-white p-4 rounded-3xl shadow-lg border border-blue-800 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-black uppercase text-amber-300 tracking-wider">
            <span>🔥</span> LIVE DEALER OFFERS & SCHEMES
          </div>
          <h2 className="font-black text-white text-lg tracking-tight mt-0.5">
            {t("exclusive_deals_title", lang)}
          </h2>
          <p className="text-[11px] text-blue-200 font-medium mt-0.5">
            Har offer par DP aur Net Rate check karein aur seedha order karein!
          </p>
        </div>
        <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-2xl shadow-inner border border-white/20 shrink-0">
          🎁
        </div>
      </div>

      {/* 🏷️ BRAND FILTER PILLS */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4 scrollbar-none text-[11px] font-black">
        {['ALL', 'BOAT', 'VELOCITY', 'HIKVISION'].map(b => (
          <button
            key={b}
            onClick={() => setSelectedBrand(b)}
            className={`px-3 py-1.5 rounded-xl border transition-all whitespace-nowrap ${selectedBrand === b ? 'bg-blue-900 text-white border-blue-900 shadow-sm' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'}`}
          >
            {b === 'ALL' ? `All Offers (${offerCards.length})` : b}
          </button>
        ))}
      </div>

      {/* 📸 PHOTOGENIC INTERACTIVE OFFER CARDS LIST */}
      <div className="flex flex-col gap-3.5 mb-6">
        {filteredCards.map((card) => {
          const isUnlocked = card.progress?.isUnlocked;
          const currentQty = card.progress?.current || 0;
          const requiredQty = card.progress?.required || card.primarySlab?.minQty || 10;
          const remainingNeeded = Math.max(0, requiredQty - currentQty);

          return (
            <div 
              key={card.key}
              className={`bg-white rounded-3xl p-4 shadow-sm hover:shadow-md transition-all border flex flex-col gap-3 relative overflow-hidden ${isUnlocked ? 'border-emerald-400 bg-emerald-50/20' : 'border-gray-200'}`}
            >
              {/* Top Hero Row: Image + Main Offer Details */}
              <div className="flex gap-3 items-start">
                
                {/* 🖼️ PHOTOGENIC PRODUCT HERO IMAGE */}
                <div className="w-24 h-24 sm:w-28 sm:h-28 bg-gradient-to-tr from-gray-50 via-white to-slate-50 rounded-2xl p-2 shrink-0 border border-gray-200 flex items-center justify-center relative shadow-inner">
                  <img 
                    src={card.heroImg || CAMPAIGN_HERO_IMAGES[card.key] || 'https://www.boat-lifestyle.com/cdn/shop/products/Untitled-10_600x.png?v=1618990378'} 
                    alt={card.title}
                    className="w-full h-full object-contain drop-shadow-sm transition-transform duration-300 hover:scale-105"
                    loading="eager"
                    onError={(e) => {
                      const fb = CAMPAIGN_HERO_IMAGES[card.key];
                      if (fb && e.target.src !== fb) {
                        e.target.src = fb;
                      }
                    }}
                  />

                  {/* Floating Badge on Image */}
                  <span className={`absolute -top-1.5 -left-1.5 bg-gradient-to-r ${card.badgeGradient} text-white text-[8px] font-black px-2 py-0.5 rounded-full shadow-md uppercase tracking-wider border border-white/60`}>
                    {card.badge.split(' ')[0]} {card.badge.split(' ').slice(1, 3).join(' ')}
                  </span>
                </div>

                {/* 📝 OFFER TEXT & SIDE-BY-SIDE DP / NET RATE */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[9px] font-black uppercase text-blue-900 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                      {card.brand}
                    </span>
                    {card.slabs.length > 1 && (
                      <span className="text-[9px] font-extrabold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        {card.slabs.length} Slabs
                      </span>
                    )}
                  </div>

                  <h3 className="font-black text-gray-900 text-sm leading-snug line-clamp-2">
                    {card.title}
                  </h3>

                  <p className="text-[10px] text-gray-500 font-bold mt-0.5 line-clamp-1">
                    {card.subtitle}
                  </p>

                  {/* 💰 SIDE-BY-SIDE HIGHLIGHTED DP & NET RATE */}
                  {!globalProps.customerMode && card.dp > 0 && (
                    <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 mt-1.5">
                      <div className="flex items-baseline gap-1">
                        <span className="text-[9px] font-black text-blue-900/70 uppercase">DP:</span>
                        <span className="font-black text-base text-blue-950">₹{card.dp}</span>
                      </div>

                      {card.primaryNetPrice && (
                        <div className="flex items-baseline gap-1 bg-emerald-50 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-lg shadow-xs">
                          <span className="text-[8px] font-black uppercase text-emerald-700 tracking-wider">NET RATE</span>
                          <span className="font-black text-base text-emerald-700">₹{card.primaryNetPrice}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {card.isCombo && (
                    <div className="mt-1.5 inline-block bg-amber-100 border border-amber-300 text-amber-900 font-black text-[10px] px-2 py-0.5 rounded-lg">
                      💥 Special Combo: ₹400 for 1 Pair
                    </div>
                  )}
                </div>
              </div>

              {/* 📊 AVAILABLE SLABS PILLS (IF MULTI-TIER) */}
              {card.slabs.length > 1 && (
                <div className="bg-slate-50/90 p-2.5 rounded-2xl border border-slate-200/80 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[9px] font-black uppercase text-gray-600 tracking-wider">
                    <span>📊 Scheme Slabs & Rates:</span>
                    {card.bestNetPrice && card.bestNetPrice < card.primaryNetPrice && (
                      <span className="text-emerald-700 font-black">Net as low as ₹{card.bestNetPrice}!</span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {card.slabs.map((slab, sIdx) => (
                      <div key={sIdx} className="bg-white p-2 rounded-xl border border-gray-200/90 shadow-xs flex flex-col justify-between">
                        <span className="font-extrabold text-[10px] text-gray-800 leading-tight">📦 {slab.label}</span>
                        {slab.netPrice ? (
                          <span className="font-black text-[11px] text-emerald-700 mt-0.5">Net: ₹{slab.netPrice}/pc</span>
                        ) : (
                          <span className="font-extrabold text-[10px] text-indigo-700 mt-0.5">{slab.giftText || '🎁 1 Free Gift'}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 📈 LIVE CART PROGRESS BAR */}
              {!card.isCombo && (
                <div className="bg-white p-2.5 rounded-2xl border border-gray-100 flex flex-col gap-1 shadow-xs">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="text-gray-500 font-bold">Cart Progress:</span>
                    {isUnlocked ? (
                      <span className="font-black text-emerald-700 flex items-center gap-1">
                        <span>🎉</span> UNLOCKED! ({card.primarySlab?.freeQty > 0 ? `+${card.primarySlab.freeQty} Free Pcs` : `1 Free ${card.primarySlab?.reward || 'Gift'}`})
                      </span>
                    ) : (
                      <span className="font-black text-blue-900">
                        {currentQty} / {requiredQty} pcs
                      </span>
                    )}
                  </div>
                  <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 ${isUnlocked ? 'bg-emerald-500' : 'bg-gradient-to-r from-blue-600 to-indigo-600'}`}
                      style={{ width: Math.min((currentQty / requiredQty) * 100, 100) + '%' }}
                    ></div>
                  </div>
                  {!isUnlocked && remainingNeeded > 0 && (
                    <span className="text-[9px] font-extrabold text-amber-800">
                      ⚡ Add {remainingNeeded} more pcs to unlock free reward!
                    </span>
                  )}
                </div>
              )}

              {/* 🛒 INTERACTIVE ACTION BUTTON */}
              <button 
                onClick={() => handleViewItems(card.primarySlab?.scheme || card.slabs[0]?.scheme)}
                className={`w-full font-black text-xs py-3 rounded-2xl shadow-md active:scale-98 transition-all flex items-center justify-center gap-1.5 ${
                  isUnlocked 
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20' 
                    : card.isCombo 
                    ? 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white shadow-amber-500/20' 
                    : 'bg-gradient-to-r from-blue-900 via-indigo-900 to-blue-950 hover:from-blue-950 hover:to-indigo-950 text-white shadow-blue-900/20'
                }`}
              >
                <span>🛒</span>
                <span>{card.isCombo ? 'VIEW COMBO & 1-TAP ADD ›' : 'VIEW ITEMS & ORDER NOW ›'}</span>
              </button>

            </div>
          );
        })}
      </div>

      {/* 📊 VOLUME DISCOUNT SLABS */}
      {discounts && discounts.length > 0 && (
        <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-200">
          <h3 className="font-black text-gray-900 text-sm mb-1 uppercase tracking-wider flex items-center gap-1.5">
            <span>📊</span> {lang === "mr" ? "मोठ्या खरेदीवर विशेष सूट" : lang === "hi" ? "बड़ी खरीदारी पर विशेष छूट" : "Volume Discount Slabs"}
          </h3>
          <p className="text-[10px] text-gray-500 font-bold mb-3">
            Pure bill amount par seedha extra discount payein!
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {discounts.map((d, i) => (
              <div key={i} className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/90 text-center">
                <div className="text-[9px] text-gray-500 font-black uppercase">
                  {lang === "mr" ? "किमान ऑर्डर रक्कम" : lang === "hi" ? "न्यूनतम ऑर्डर राशि" : "Min Order Value"}
                </div>
                <div className="font-black text-blue-950 text-base mt-0.5">
                  ₹{Number(d.minAmount).toLocaleString('en-IN')}
                </div>
                <div className="mt-1.5 bg-emerald-100 text-emerald-800 text-[10px] font-black py-0.5 px-2 rounded-lg border border-emerald-300 inline-block">
                  🎉 {d.percent}% EXTRA OFF
                </div>
              </div>
            ))}
          </div>
        </div>
      )}


      {showProductsModal && (
        <div className="fixed inset-0 bg-black bg-opacity-70 z-50 flex flex-col justify-end animate-fade-in">
          <div className="absolute inset-0" onClick={() => setShowProductsModal(false)}></div>
          <div className="bg-gray-50 w-full max-w-md rounded-t-3xl h-[85vh] flex flex-col relative z-10 animate-slide-up shadow-2xl overflow-hidden">
            <div className="p-4 border-b flex justify-between items-center bg-blue-900 text-white shadow-md z-20 shrink-0">
              <div>
                <h3 className="font-black text-sm uppercase leading-tight pr-4">{activeSchemeTitle}</h3>
                <p className="text-[10px] font-bold text-blue-200 mt-1 uppercase tracking-wider">
                  {isComboModal ? "Combo Package Items" : "Eligible Scheme Items"}
                </p>
              </div>
              <button 
                onClick={() => setShowProductsModal(false)} 
                className="w-8 h-8 bg-blue-800 rounded-full font-black text-lg flex items-center justify-center shrink-0 border border-blue-700"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 pb-48">
              <div className="grid grid-cols-2 gap-4 pb-16">
                {groupedModalProducts.map((p, idx) => {
                  var name = String(getProp(p, "ProductName") || "Premium Item");
                  var activeItemCode = activeVariants[String(getProp(p, "ItemCode") || "")] || 
                    (p.variants && p.variants[0] ? String(getProp(p.variants[0], "ItemCode") || "") : String(getProp(p, "ItemCode") || ""));
                  var activeVariant = p.variants ? p.variants.find((v) => String(getProp(v, "ItemCode") || "") === activeItemCode) || p : p;
                  
                  const currentQty = cart[String(getProp(activeVariant, "ItemCode") || "")] ? cart[String(getProp(activeVariant, "ItemCode") || "")].qty : 0;
                  const smartImg = getSmartImage(activeVariant);
                  const dealerVal = getNum(getProp(activeVariant, "DealerPrice"));
                  const stockVal = getNum(getProp(activeVariant, "Stock"));
                  const brandStr = String(getProp(activeVariant, "Brand") || "").toUpperCase();
                  const nameStr = String(getProp(activeVariant, "ProductName") || "").toUpperCase();
                  const isAlwaysLiveBrand = brandStr.includes("HIKVISION") || brandStr.includes("VELOCITY") || nameStr.includes("HIKVISION") || nameStr.includes("VELOCITY");
                  const showOnOrder = isAlwaysLiveBrand && stockVal <= 0;

                  return (
                    <div key={`${activeItemCode}-${idx}`} className="bg-white rounded-2xl p-3 shadow-sm flex flex-col justify-between border border-gray-100 relative overflow-hidden">
                      {showOnOrder && (
                        <span className="absolute top-2 left-2 bg-orange-600 text-white text-[7px] font-black px-1.5 py-0.5 rounded-md shadow-md uppercase tracking-wider z-10 animate-pulse border border-orange-400">
                          ⏳ ON ORDER
                        </span>
                      )}
                      <div className="mt-1">
                        {smartImg ? (
                          <img 
                            src={smartImg} 
                            className="h-28 w-full object-contain mb-2 p-1" 
                            onError={(e) => { 
                              e.target.onerror = null; 
                              e.target.src = 'https://ui-avatars.com/api/?name=No+Image&background=f3f4f6&color=9ca3af'; 
                            }} 
                          /> 
                        ) : (
                          <div className="h-28 bg-gray-50 rounded flex items-center justify-center text-gray-300 text-xs mb-2">No Image</div>
                        )}
                        <h3 className="font-bold text-xs leading-snug line-clamp-2 h-8 text-gray-800">{translateProductName(name, lang)}</h3>
                      </div>
                      
                      {p.isGrouped && (
                        <div className="flex flex-wrap gap-1 mt-1 mb-2 relative z-20">
                          {p.variants.map((v, vIdx) => (
                            <button 
                              key={String(getProp(v, "ItemCode")) || vIdx} 
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                setActiveVariants((prev) => ({ ...prev, [String(getProp(p, "ItemCode"))]: String(getProp(v, "ItemCode")) })); 
                              }} 
                              className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${String(getProp(v, "ItemCode")) === activeItemCode ? 'bg-blue-900 text-white border-blue-900' : 'bg-gray-50 text-gray-500 border-gray-100'}`}
                            >
                              {v.capacity}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="mt-1 relative z-20">
                        {(() => {
                          const netRateInfo = !globalProps.customerMode ? getProductNetRate(activeVariant || p, schemes) : null;
                          if (netRateInfo) {
                            return (
                              <div className="mb-2 flex items-center flex-wrap gap-x-2 gap-y-1">
                                <div className="flex items-baseline gap-1">
                                  <span className="text-[10px] font-black text-blue-900/70 uppercase">DP</span>
                                  <span className="font-black text-lg text-blue-950">₹{dealerVal}</span>
                                </div>
                                <div className="flex items-baseline gap-1 bg-emerald-50 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-lg shadow-xs">
                                  <span className="text-[9px] font-black uppercase text-emerald-700 tracking-wider">NET RATE</span>
                                  <span className="font-black text-lg text-emerald-700">₹{netRateInfo.netPrice}</span>
                                </div>
                              </div>
                            );
                          }
                          return <div className="font-black text-lg mb-2 tracking-tight text-blue-950">₹{dealerVal}</div>;
                        })()}
                        {!isComboModal && (
                          currentQty > 0 ? (
                            <div className="flex justify-between items-center bg-blue-50 rounded-xl p-1 border border-blue-100">
                              <button onClick={() => updateQty(activeVariant, -1)} className="bg-white text-blue-900 font-black w-8 h-8 rounded-lg shadow-sm">-</button>
                              <span className="font-black text-blue-900">{currentQty}</span>
                              <button onClick={() => updateQty(activeVariant, 1)} className="bg-blue-900 text-white font-black w-8 h-8 rounded-lg shadow-sm">+</button>
                            </div>
                          ) : (
                            <button onClick={() => updateQty(activeVariant, 1)} className="w-full bg-gray-950 text-white text-[11px] font-bold py-3 rounded-xl shadow-sm">
                              {showOnOrder ? "+ ADD (Next Day)" : "+ ADD"}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 bg-white border-t border-gray-200 shadow-[0_-10px_20px_rgba(0,0,0,0.05)] shrink-0 z-20">
              {isComboModal ? (
                <div>
                  <div className="flex justify-between items-center mb-2 px-1">
                    <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wide">
                      Original: <span className="line-through">₹{orig10PairPrice}</span>
                    </div>
                    <div className="text-[11px] text-green-700 font-black uppercase bg-green-100 px-2 py-0.5 rounded">
                      You Save ₹{modalSavings}!
                    </div>
                  </div>
                  <button 
                    onClick={handleAddModalCombo} 
                    className="w-full bg-gradient-to-r from-green-500 to-green-600 text-white font-black text-sm py-4 rounded-xl shadow-[0_5px_15px_rgba(34,197,94,0.4)] active:scale-95 flex flex-col items-center justify-center border border-green-400"
                  >
                    <span>🛒 ADD 10 PAIRS COMBO</span>
                    <span className="text-[8px] opacity-90 font-bold uppercase tracking-widest mt-0.5">Pay only ₹{combo10PairPrice}</span>
                  </button>
                </div>
              ) : (
                <button 
                  onClick={() => { setShowProductsModal(false); setView('cart'); }} 
                  className="w-full bg-blue-900 text-white font-black text-sm py-4 rounded-xl shadow-lg active:scale-95 flex justify-center items-center gap-2"
                >
                  🛒 PROCEED TO CART
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
