export const cacheBypass = "?v=" + new Date().getTime();

export const API_URL = "https://script.google.com/macros/s/AKfycbw_HtJl9dqW4J4OnjMZkDTM98nKmuvcwfnh7vnoBKWJGdlB2afWqKRi2nn19AgVkm1t8A/exec";

export const PROMOTER_API_URL = "https://script.google.com/macros/s/AKfycbxEqsfxcoZR0lp6X4TFfmZNgTwV1NL1bU7T5nUzL6CeraBSWgtbdBAMXBtigRSDy4nj/exec";

export const LOGO_URL = "https://drive.google.com/thumbnail?id=1paGW1Y6o4k9MH-z_VUpH4G6yRPwhc03t&sz=w500";

export const PHONEPE_QR_URL = "https://drive.google.com/thumbnail?id=1LIuWXaMd_oNT-zT_ESFtYv5uQ37zUxsi&sz=w1000";

export const OFFICE_NUMBER = "918378811922";
export const UPI_NUMBER = "9422928031";

// 🎯 BULK DISCOUNT SLABS (DEFAULT WHOLESALE TIERS)
export const DEFAULT_DISCOUNTS = []; 

/**
 * Returns true if the logged-in user session belongs to a Sales Promoter.
 */
export function isPromoterUser(user) {
  if (!user || typeof user !== "object") return false;
  if (user.isPromoter === true) return true;
  const r = String(user.role || user.staffRole || "").toLowerCase();
  return r.includes("promot");
}

/**
 * Returns Selling Price (MOP) for Promoters and DealerPrice for Dealers.
 */
export function getDisplayPrice(product, isPromoter = false) {
  if (!product) return 0;
  if (isPromoter) {
    return getNum(getProp(product, "MOP") || product.MOP || product.mop);
  }
  return getNum(getProp(product, "DealerPrice") || product.DealerPrice || product.rate || product.price);
}

export const getNum = (val) => {
  if (val === undefined || val === null || val === "") return 0;
  const clean = String(val).replace(/,/g, '').replace(/[^\d.-]/g, '');
  return Number(clean) || 0;
};

/**
 * Returns true if the product or brand supports "On Order" / always-live ordering
 * even when warehouse stock is 0 (Hikvision, Velocity, Stuffcool).
 */
const ALWAYS_LIVE_BRANDS = ['HIKVISION', 'VELOCITY', 'STUFFCOOL'];

export function isAlwaysLiveBrandProduct(productOrBrand) {
  if (!productOrBrand) return false;
  if (typeof productOrBrand === 'string') {
    const b = productOrBrand.toUpperCase();
    return ALWAYS_LIVE_BRANDS.some((kw) => b.includes(kw));
  }
  const brandStr = String(getProp(productOrBrand, 'Brand') || '').trim().toUpperCase();
  if (brandStr) {
    return ALWAYS_LIVE_BRANDS.some((kw) => brandStr.includes(kw));
  }
  const catStr = String(getProp(productOrBrand, 'Category') || '').trim().toUpperCase();
  if (catStr && ALWAYS_LIVE_BRANDS.some((kw) => catStr.includes(kw))) {
    return true;
  }
  const nameStr = String(getProp(productOrBrand, 'ProductName') || '').trim().toUpperCase();
  return /^(HIKVISION|VELOCITY|STUFFCOOL)\b/.test(nameStr);
}


// 🎯 9 / 49 / 99 Wholesale Pricing Round Figure Formatter
// ?? Respect exact baseline sheet price without forced 9/49/99 rounding
export function roundToNine(price) {
  var num = getNum(price);
  if (!num || isNaN(num) || num <= 0) return 0;
  return Math.round(num);
}

export function getProp(obj, propName) {
  if (!obj) return "";
  if (obj[propName] !== undefined) return obj[propName];
  var cleanTarget = propName.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (var key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      var cleanKey = key.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (cleanKey === cleanTarget) {
        return obj[key];
      }
    }
  }
  // Fallback when Google Sheet Column A header ('ItemCode') is missing or overwritten
  if (cleanTarget === "itemcode") {
    var altKeys = ["item_code", "productcode", "sku", "code"];
    for (var a = 0; a < altKeys.length; a++) {
      for (var ak in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, ak) && ak.toLowerCase().replace(/[^a-z0-9]/g, "") === altKeys[a]) {
          if (obj[ak]) return obj[ak];
        }
      }
    }
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
      var val = obj[keys[i]];
      if (typeof val === "string" && /^YMd+/i.test(val.trim())) {
        return val.trim();
      }
    }
    if (keys.length > 0 && keys[0].length > 30 && obj[keys[0]] !== undefined && obj[keys[0]] !== "") {
      return String(obj[keys[0]]).trim();
    }
  }
  return "";
}

export function getSmartImage(product) {
  if (!product) return null;
  var imageUrl = getProp(product, "ImageURL");
  if (imageUrl && String(imageUrl).trim() !== "") {
    let url = String(imageUrl).trim();
    if (url.indexOf("//") === 0) {
      url = "https:" + url;
    }
    if (url.includes("drive.google.com")) {
      let fileId = "";
      const dMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (dMatch) fileId = dMatch[1];
      else if (idMatch) fileId = idMatch[1];
      if (fileId) {
        return "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w1000";
      }
    }
    return url;
  }

  var brand = String(getProp(product, "Brand") || "").toUpperCase();
  if (brand.indexOf("BOAT") > -1) return "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/Boat_Logo.webp/512px-Boat_Logo.webp.png";
  if (brand.indexOf("PORTRONICS") > -1) return "https://portronics.com/cdn/shop/files/Portronics_Logo_01_1.png";
  if (brand.indexOf("JBL") > -1) return "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/JBL_logo.svg/512px-JBL_logo.svg.png";
  if (brand.indexOf("HIKVISION") > -1) return "https://upload.wikimedia.org/wikipedia/commons/thumb/8/82/Hikvision_logo.svg/512px-Hikvision_logo.svg.png";
  if (brand.indexOf("VELOCITY") > -1) return "https://via.placeholder.com/512x512.png?text=Velocity"; 
  if (brand.indexOf("KNOPPIE") > -1) return "https://via.placeholder.com/512x512.png?text=Knoppie";

  return null;
}

export function groupProductsByVariant(flatList) {
  var grouped = {};
  var ramRomRegex = /\b(\d+\s*[/xX]\s*\d+)\s*(?:gb)?\b/i;
  var capacityRegex = /\b(\d+\s*?GB|\d+\s*?TB|\d+\s*?W|\d+\s*?MAH)\b/i;
  var colorList = ['black', 'white', 'blue', 'green', 'gold', 'silver', 'red', 'purple', 'grey', 'gray', 'pink', 'yellow', 'capri', 'cilantro', 'bautical blue', 'nautical blue', 'impenetrable black', 'impenetrable'];

  flatList.forEach(function(p) {
    var rawName = String(getProp(p, "ProductName") || getProp(p, "Product Name") || "");
    var brand = String(getProp(p, "Brand") || "");
    var type = String(getProp(p, "Type") || getProp(p, "Category") || "");
    var itemCode = String(getProp(p, "ItemCode") || "");
    var colorCol = String(getProp(p, "Colour Name") || getProp(p, "Colour") || getProp(p, "Color") || "").trim();

    if (!rawName) {
      rawName = "Product " + (itemCode || Math.random().toString(36).substr(2, 5));
    }

    var name = rawName.trim();
    var variantLabel = "";
    var baseName = name;
    var groupKey = "";

    // 1. Phone Model + RAM/ROM pattern (e.g. "Moto G67 Power 12/256 Blue")
    var ramMatch = name.match(ramRomRegex);
    if (ramMatch) {
      var spec = ramMatch[1].replace(/\s/g, '');
      var matchIdx = name.indexOf(ramMatch[0]);
      var modelPrefix = name.substring(0, matchIdx).trim();
      var suffix = name.substring(matchIdx + ramMatch[0].length).trim();
      
      var detectedColor = colorCol || suffix.replace(/^[-/\s]+|[-/\s]+$/g, '').trim();
      detectedColor = detectedColor.replace(/[()]/g, '').trim();

      baseName = modelPrefix + " " + spec;
      variantLabel = detectedColor || spec;
      groupKey = "phone_" + brand.toLowerCase() + "_" + baseName.toLowerCase();
    } 
    // 2. Phone / Accessory with Storage & Color (e.g. "I Phone 15 Black 128gb")
    else if (brand.toLowerCase().includes('phone') || brand.toLowerCase().includes('apple') || brand.toLowerCase().includes('poco') || type.toLowerCase().includes('phone') || type.toLowerCase().includes('motorola') || type.toLowerCase().includes('poco')) {
      var capMatchPhone = name.match(capacityRegex);
      if (capMatchPhone) {
        var capStr = capMatchPhone[1].toUpperCase().replace(/\s/g, "");
        var withoutCap = name.replace(capMatchPhone[0], "").trim();
        var foundColor = colorCol || "";
        
        if (!foundColor) {
          for (var ci = 0; ci < colorList.length; ci++) {
            var cRegex = new RegExp("\\b" + colorList[ci] + "\\b", "i");
            if (cRegex.test(withoutCap)) {
              foundColor = colorList[ci].charAt(0).toUpperCase() + colorList[ci].slice(1);
              withoutCap = withoutCap.replace(cRegex, "").trim().replace(/\s+/g, " ");
              break;
            }
          }
        }
        withoutCap = withoutCap.replace(/^[-/\s]+|[-/\s]+$/g, "").trim();

        if (foundColor) {
          baseName = withoutCap + " " + capStr;
          variantLabel = foundColor;
          groupKey = "phone_" + brand.toLowerCase() + "_" + baseName.toLowerCase();
        } else {
          baseName = withoutCap;
          variantLabel = capStr;
          groupKey = brand.toLowerCase() + "_" + type.toLowerCase() + "_" + baseName.toLowerCase();
        }
      } else {
        variantLabel = colorCol || "Standard";
        baseName = name;
        groupKey = brand.toLowerCase() + "_" + type.toLowerCase() + "_" + name.toLowerCase() + "_" + itemCode;
      }
    }
    // 3. Standard storage accessories (e.g. Pen drives, SD cards: "HV USB 3.0 32GB")
    else {
      var capMatch = name.match(capacityRegex);
      if (capMatch) {
        var capacity = capMatch[1].toUpperCase().replace(/\s/g, "");
        baseName = name.replace(capMatch[0], "").replace(/\s+/g, " ").trim();
        baseName = baseName.replace(/^[-/\s]+|[-/\s]+$/g, "").replace(/\s+/g, " ").trim();

        variantLabel = capacity;
        groupKey = brand.toLowerCase() + "_" + type.toLowerCase() + "_" + baseName.toLowerCase();
      } else {
        variantLabel = "Standard";
        baseName = name;
        groupKey = brand.toLowerCase() + "_" + type.toLowerCase() + "_" + name.toLowerCase() + "_" + itemCode;
      }
    }

    if (!grouped[groupKey]) {
      grouped[groupKey] = {
        key: groupKey,
        baseName: baseName,
        Brand: brand,
        Type: type,
        Features: String(getProp(p, "Features") || ""),
        ImageURL: getProp(p, "ImageURL"),
        MoreImages: getProp(p, "MoreImages"),
        variants: []
      };
    }

    grouped[groupKey].variants.push(
      Object.assign({}, p, {
        ProductName: name,
        capacity: variantLabel || "Standard"
      })
    );
  });

  return Object.keys(grouped).map(function(k) {
    var group = grouped[k];
    group.variants.sort(function(a, b) {
      var numA = parseInt(a.capacity) || 0;
      var numB = parseInt(b.capacity) || 0;
      return numA - numB;
    });

    var primary = group.variants[0];
    return Object.assign({}, primary, {
      ProductName: group.variants.length > 1 ? group.baseName : (getProp(primary, "ProductName") || getProp(primary, "Product Name")),
      isGrouped: group.variants.length > 1,
      variants: group.variants
    });
  });
}

// 🧹 NORMALIZE SCHEMES (Standardizes Watch Buy 10 Get 1 Free offer & concise labels)
export function normalizeSchemeEntry(scheme) {
  if (!scheme || typeof scheme !== 'object') return scheme;
  const targetLower = String(scheme.target || "").toLowerCase();
  if (
    targetLower.includes("astra neo") &&
    (targetLower.includes("dire") || targetLower.includes("lunar discovery"))
  ) {
    return Object.assign({}, scheme, {
      minQty: 10,
      reward: "1 Pcs",
      message: "Buy 10 Get 1 Free"
    });
  }
  return scheme;
}

export function normalizeSchemes(schemes) {
  if (!Array.isArray(schemes)) return [];
  return schemes.map(normalizeSchemeEntry);
}

// 🟢 SMART SCHEME CALCULATOR (Handles comma separated models and strict name matching)
export function calculateSchemeProgress(cartItems, rawScheme) {
  const scheme = normalizeSchemeEntry(rawScheme);
  if (!scheme) return { current: 0, required: 0, isUnlocked: false };
  let currentQty = 0;
  const targetStr = String(scheme.target || "").toLowerCase();
  // Split targets by comma so multiple models work automatically
  const targets = targetStr.split(",").map(t => t.trim()).filter(Boolean);

  cartItems.forEach(item => {
    const itemName = String(getProp(item, "ProductName") || "").toLowerCase();
    const brand = String(getProp(item, "Brand") || "").toLowerCase();
    const type = String(getProp(item, "Type") || getProp(item, "Category") || "").toLowerCase();

    // Check if the item matches ANY of the target models/brands
    const isMatch = targets.some(t => {
      if (!t) return false;
      return itemName.includes(t) || brand.includes(t) || type.includes(t);
    });

    if (isMatch) {
      currentQty += getNum(item.qty);
    }
  });

  return {
    current: currentQty,
    required: getNum(scheme.minQty),
    isUnlocked: currentQty >= getNum(scheme.minQty)
  };
}

// 🎁 SMART SCHEME MATCHER (Finds matching active schemes for a product or variant)
export function getProductSchemes(product, rawSchemes) {
  const schemes = normalizeSchemes(rawSchemes);
  if (!product || !schemes || schemes.length === 0) return [];
  
  const name = String(getProp(product, "ProductName") || "").toLowerCase().trim();
  const brand = String(getProp(product, "Brand") || "").toLowerCase().trim();
  const type = String(getProp(product, "Type") || getProp(product, "Category") || "").toLowerCase().trim();
  const category = String(getProp(product, "Category") || "").toLowerCase().trim();

  // 1. Hikvision products have no offer
  if (brand.includes("hikvision") || name.startsWith("hv ") || name.includes("hikvision")) {
    return [];
  }

  // 2. Boat Zen ANC has no offer
  if (name.includes("zen anc") || name.includes("zen")) {
    return [];
  }

  const allNames = [name];
  if (product.variants && Array.isArray(product.variants)) {
    product.variants.forEach(v => {
      const vName = String(getProp(v, "ProductName") || "").toLowerCase().trim();
      if (vName && !allNames.includes(vName)) allNames.push(vName);
    });
  }

  function norm(str) {
    return String(str || "").toLowerCase().replace(/[^a-z0-9]/g, " ").replace(/\s+/g, " ").trim();
  }

  return schemes.filter(scheme => {
    const targetStr = String(scheme.target || "").trim();
    if (!targetStr || targetStr.toLowerCase().includes("hikvision")) return false;

    const targets = targetStr.split(",").map(t => norm(t)).filter(Boolean);

    return targets.some(target => {
      // Target brand detection
      let targetBrand = "";
      if (target.includes("boat")) targetBrand = "boat";
      else if (target.includes("velocity")) targetBrand = "velocity";
      else if (target.includes("sandisk")) targetBrand = "sandisk";

      if (targetBrand && brand && !brand.includes(targetBrand) && !name.includes(targetBrand)) {
        return false;
      }

      // Target category/line detection
      if (target.includes("cable") && !type.includes("cable") && !category.includes("cable") && !name.includes("cable")) {
        return false;
      }
      if (target.includes("rockerz") && !name.includes("rockerz")) {
        return false;
      }
      if (target.includes("neckband") && !type.includes("neckband") && !category.includes("neckband") && !name.includes("neckband")) {
        return false;
      }
      if (target.includes("watch") && !type.includes("watch") && !category.includes("watch") && !name.includes("watch")) {
        return false;
      }

      return allNames.some(rawPName => {
        const pName = norm(rawPName);

        if (pName === target) return true;

        // Rockerz specific models: Summit, 261 Pro, Strive, Bold
        if (target.includes("rockerz")) {
          if (target.includes("summit")) return pName.includes("summit") && pName.includes("rockerz");
          if (target.includes("261")) return pName.includes("261") && pName.includes("rockerz");
          if (target.includes("strive")) return pName.includes("strive") && pName.includes("rockerz");
          if (target.includes("bold")) return pName.includes("rockerz bold") && !pName.includes("421") && !pName.includes("trendz");
          return false;
        }

        // Astra models: Astra 3, Astra 4, Astra Neo
        if (target.includes("astra")) {
          if (target.includes("astra 3")) return pName.includes("astra 3") || (pName.includes("astra") && pName.includes("3"));
          if (target.includes("astra 4")) return pName.includes("astra 4") || (pName.includes("astra") && pName.includes("4"));
          if (target.includes("astra neo")) return pName.includes("astra neo") || (pName.includes("astra") && pName.includes("neo"));
          return false;
        }

        // Boat cables: A325, Type C to C 65W
        if (target.includes("a325")) return pName.includes("a325") && pName.includes("cable");
        if (target.includes("65w") || target.includes("c to c")) {
          return (pName.includes("65w") || pName.includes("c to c")) && pName.includes("cable");
        }

        // Velocity products
        if (target.includes("velocity")) {
          if (!brand.includes("velocity") && !name.includes("velocity")) return false;
          if (target.includes("neckband wave")) return pName.includes("neckband") && pName.includes("wave");
          if (target.includes("neckband boss")) return pName.includes("neckband") && pName.includes("boss");
          if (target.includes("airpods") || target.includes("pods")) return pName.includes("velocity") && (pName.includes("tws") || pName.includes("pods"));
        }

        return false;
      });
    });
  });
}

// ⚡ SMART NET RATE CALCULATOR (Calculates effective per-unit net cost for products with active offers)
export function getProductNetRate(product, schemes) {
  if (!product || !schemes || !Array.isArray(schemes) || schemes.length === 0) return null;

  const dp = getNum(getProp(product, "DealerPrice") || getProp(product, "Price") || product.rate || product.price);
  if (!dp || dp <= 0) return null;

  const matchingSchemes = getProductSchemes(product, schemes);
  if (!matchingSchemes || matchingSchemes.length === 0) return null;

  const slabs = [];

  matchingSchemes.forEach(scheme => {
    const minQty = getNum(scheme.minQty);
    if (minQty <= 0) return;

    const rewardStr = String(scheme.reward || '').toLowerCase().trim();
    const msgStr = String(scheme.message || '').toLowerCase().trim();

    // Skip combo schemes from standalone per-unit rate
    if (msgStr.includes('combo')) return;

    let freeQty = 0;
    const pcsMatch = rewardStr.match(/(\d+)\s*(?:pcs|pc|peice|piece)/);
    if (pcsMatch) {
      freeQty = parseInt(pcsMatch[1], 10);
    } else if (/^\d+$/.test(rewardStr)) {
      freeQty = parseInt(rewardStr, 10);
    }

    if (!freeQty) {
      const msgMatch = msgStr.match(/buy\s*(\d+)\s*(?:pcs)?\s*get\s*([a-z0-9\s]*?)(\d+)\s*(?:pcs)?\s*free/i);
      if (msgMatch) {
        freeQty = parseInt(msgMatch[3], 10);
      }
    }

    if (freeQty > 0) {
      const totalQty = minQty + freeQty;
      const netPrice = Math.round((dp * minQty) / totalQty);
      const savingsPerUnit = dp - netPrice;
      const savingsPercent = Math.round((savingsPerUnit / dp) * 100);

      slabs.push({
        type: 'buy_x_get_y',
        minQty,
        freeQty,
        totalQty,
        netPrice,
        savingsPerUnit,
        savingsPercent,
        label: "Buy " + minQty + " Get " + freeQty + " Free",
        scheme
      });
    } else {
      const discountMatch = rewardStr.match(/(\d+)\s*(?:rs|inr|₹)?\s*discount/i) || msgStr.match(/(\d+)\s*(?:rs|inr|₹)?\s*discount/i);
      if (discountMatch) {
        const discAmount = parseInt(discountMatch[1], 10);
        const netPrice = Math.max(0, Math.round(dp - (discAmount / minQty)));
        const savingsPerUnit = dp - netPrice;
        const savingsPercent = Math.round((savingsPerUnit / dp) * 100);

        slabs.push({
          type: 'discount',
          minQty,
          discountAmount: discAmount,
          netPrice,
          savingsPerUnit,
          savingsPercent,
          label: "Flat ₹" + discAmount + " Off",
          scheme
        });
      }
    }
  });

  if (slabs.length === 0) return null;

  slabs.sort((a, b) => a.minQty - b.minQty);

  const primarySlab = slabs[0];
  const bestSlab = slabs.reduce((best, cur) => cur.netPrice < best.netPrice ? cur : best, slabs[0]);

  return {
    dealerPrice: dp,
    primaryNetPrice: primarySlab.netPrice,
    bestNetPrice: bestSlab.netPrice,
    netPrice: primarySlab.netPrice,
    savingsPercent: primarySlab.savingsPercent,
    primarySlab,
    bestSlab,
    hasMultipleSlabs: slabs.length > 1,
    slabs,
    matchingSchemes
  };
}


export function compressImageFile(file, options = {}) {
  const maxWidth = options.maxWidth || 1920;
  const maxHeight = options.maxHeight || 1920;
  const quality = options.quality !== undefined ? options.quality : 0.85;

  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error("Please select a valid image file."));
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Image reading failed."));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => {
        try {
          const rawBase64 = String(e.target.result).split(',')[1];
          resolve({
            base64: rawBase64,
            mimeType: file.type || 'image/jpeg',
            filename: file.name
          });
        } catch (err) {
          reject(err);
        }
      };

      img.onload = () => {
        try {
          let { width, height } = img;

          if (width > maxWidth || height > maxHeight) {
            if (width > height) {
              if (width > maxWidth) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
              }
            } else {
              if (height > maxHeight) {
                width = Math.round((width * maxHeight) / height);
                height = maxHeight;
              }
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            const rawBase64 = String(e.target.result).split(',')[1];
            return resolve({
              base64: rawBase64,
              mimeType: file.type || 'image/jpeg',
              filename: file.name
            });
          }

          // Use high quality image smoothing so text, barcodes & numbers don't blur
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          // White background fallback for transparent PNGs
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          const base64 = dataUrl.split(',')[1];
          const cleanName = (file.name || 'photo').replace(/\.[^/.]+$/, "") + ".jpg";

          resolve({
            base64: base64,
            mimeType: 'image/jpeg',
            filename: cleanName
          });
        } catch (canvasErr) {
          const rawBase64 = String(e.target.result).split(',')[1];
          resolve({
            base64: rawBase64,
            mimeType: file.type || 'image/jpeg',
            filename: file.name
          });
        }
      };

      img.src = e.target.result;
    };

    reader.readAsDataURL(file);
  });
}

// 🎉 SMART OFFER UNLOCK CELEBRATION ANIMATION (Confetti + Haptic Vibration)
export function triggerCelebration(rewardTitle = "") {
  try {
    if (typeof window !== 'undefined' && window.confetti) {
      // 1. Primary center explosion with rich celebratory palette
      window.confetti({
        particleCount: 110,
        spread: 90,
        origin: { y: 0.5 },
        colors: ['#FFD700', '#10B981', '#3B82F6', '#F59E0B', '#EC4899', '#8B5CF6']
      });

      // 2. Dual cannon side bursts with 180ms delay
      setTimeout(() => {
        if (window.confetti) {
          window.confetti({
            particleCount: 65,
            angle: 60,
            spread: 65,
            origin: { x: 0, y: 0.65 },
            colors: ['#FFD700', '#10B981', '#3B82F6', '#F59E0B']
          });
          window.confetti({
            particleCount: 65,
            angle: 120,
            spread: 65,
            origin: { x: 1, y: 0.65 },
            colors: ['#FFD700', '#10B981', '#3B82F6', '#F59E0B']
          });
        }
      }, 180);

      // 3. Golden star shower with 380ms delay
      setTimeout(() => {
        if (window.confetti) {
          window.confetti({
            particleCount: 45,
            spread: 120,
            origin: { y: 0.35 },
            shapes: ['star'],
            colors: ['#FFE600', '#FFAA00', '#FF5500']
          });
        }
      }, 380);
    }

    // Haptic vibration feedback for mobile devices
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([150, 75, 150, 75, 250]);
    }
  } catch (e) {
    console.warn("Celebration trigger error:", e);
  }
}

// 🛡️ CENTRAL AUTOMATED ERROR TELEMETRY & CRASH LOGGING
export function logAppError(error, context = "App") {
  try {
    const errorObj = {
      message: error?.message || String(error),
      stack: error?.stack || "",
      context: context,
      time: new Date().toISOString(),
      url: typeof window !== 'undefined' ? window.location.href : '',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : ''
    };

    console.error(`🚨 [YASH-APP-TELEMETRY][${context}]:`, errorObj);

    // Save to localStorage (keep last 20 errors for instant retrieval)
    if (typeof localStorage !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem("yashAppErrorLogs") || "[]");
        stored.unshift(errorObj);
        localStorage.setItem("yashAppErrorLogs", JSON.stringify(stored.slice(0, 20)));
      } catch (e) {}
    }

    // Send silently to Google Apps Script backend
    if (typeof fetch !== 'undefined') {
      fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: "logSpy",
          note: `ERROR in ${context}: ${errorObj.message}`,
          payload: errorObj
        })
      }).catch(() => {});
    }
  } catch (loggingErr) {
    console.warn("Telemetry reporting error:", loggingErr);
  }
}

// Expose global inspector in browser console: window.__YASH_ERROR_LOGS__()
if (typeof window !== 'undefined') {
  window.__YASH_ERROR_LOGS__ = () => {
    try {
      return JSON.parse(localStorage.getItem("yashAppErrorLogs") || "[]");
    } catch (e) {
      return [];
    }
  };
}

function parseFlexibleDate(raw) {
  if (!raw) return null;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw;
  var datePart = String(raw).trim().split(/\s+/)[0].replace(/\//g, '-');
  if (!datePart) return null;
  var sp = datePart.split('-');
  if (sp.length === 3) {
    if (sp[0].length === 4) {
      var dIso = new Date(sp[0] + '-' + sp[1] + '-' + sp[2]);
      return isNaN(dIso.getTime()) ? null : dIso;
    }
    var yr = sp[2].length === 2 ? ('20' + sp[2]) : sp[2];
    if (/^\d{1,2}$/.test(sp[0]) && /^\d{1,2}$/.test(sp[1]) && /^\d{4}$/.test(yr)) {
      var dmy = new Date(Number(yr), Number(sp[1]) - 1, Number(sp[0]));
      return isNaN(dmy.getTime()) ? null : dmy;
    }
    var dGen = new Date(datePart);
    return isNaN(dGen.getTime()) ? null : dGen;
  }
  var fallback = new Date(raw);
  return isNaN(fallback.getTime()) ? null : fallback;
}

// 🎯 STRICT GENUINE SALES CALCULATION (FILTER OUT CHEQUE BOUNCES & BANK CHARGES)
export function calculateGenuineSales(ledgerData, appOrders = []) {
  var now = new Date();
  var curYear = now.getFullYear();
  var curMonth = now.getMonth(); // 0-11
  var startOfMonth = new Date(curYear, curMonth, 1, 0, 0, 0);

  // Financial Year Quarter (Q1=Apr-Jun, Q2=Jul-Sep, Q3=Oct-Dec, Q4=Jan-Mar)
  var qStartMonth;
  if (curMonth >= 3 && curMonth <= 5) qStartMonth = 3;
  else if (curMonth >= 6 && curMonth <= 8) qStartMonth = 6;
  else if (curMonth >= 9 && curMonth <= 11) qStartMonth = 9;
  else qStartMonth = 0;

  var startOfQuarter = new Date(curYear, qStartMonth, 1, 0, 0, 0);

  var monthNamesEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var monthNamesHi = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
  var monthNamesMr = ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'];

  var quarterMonths = [0, 1, 2].map(function(i) {
    var mIdx = qStartMonth + i;
    return {
      monthIndex: mIdx,
      nameEn: monthNamesEn[mIdx],
      nameHi: monthNamesHi[mIdx],
      nameMr: monthNamesMr[mIdx],
      total: 0,
      bills: [],
      isCurrent: curMonth === mIdx
    };
  });

  var monthSales = 0;
  var quarterSales = 0;
  var monthlyBills = [];
  var quarterlyBills = [];

  if (Array.isArray(ledgerData)) {
    ledgerData.forEach(function(e) {
      var txDate = parseFlexibleDate(e.date);

      if (!txDate || isNaN(txDate.getTime())) return;

      var particulars = (e.particulars || '').toString().toLowerCase();
      var vchType = (e.vchType || '').toString().toLowerCase();
      var debit = parseFloat(String(e.debit || 0).replace(/,/g, '')) || 0;
      var credit = parseFloat(String(e.credit || 0).replace(/,/g, '')) || 0;

      // 🔍 STRICT GENUINE SALES FILTER:
      // Genuine sales have voucher types or particulars like *Sale*, *Corporate*, *Velocity Corporate*
      // Exclude: Payments (Cheque Bounces), Bank entries, Bouncing Charges, Penalties, Journals
      var isSale = vchType.includes('sale') || vchType.includes('corp') || particulars.includes('sale');
      var isNonSaleDebit = particulars.includes('bounc') || particulars.includes('bank') || particulars.includes('penalty') ||
                           particulars.includes('charge') || vchType === 'payment' || vchType === 'receipt' || vchType === 'journal';

      // 🚫 Exclude smartphones from dealer sales target achievement calculation!
      var isSmartphone = particulars.includes('smartphone') || particulars.includes('moto ') || particulars.includes('motorola') || particulars.includes('poco') || particulars.includes('iphone');
      if (isSmartphone) return;

      if (debit > 0 && isSale && !isNonSaleDebit) {
        var billEntry = {
          date: e.date,
          vchNo: e.vchNo || 'N/A',
          particulars: e.particulars || 'Sale',
          vchType: e.vchType || 'Sale',
          amount: Math.round(debit),
          isReturn: false,
          timestamp: txDate.getTime()
        };
        if (txDate >= startOfMonth) {
          monthSales += debit;
          monthlyBills.push(billEntry);
        }
        if (txDate >= startOfQuarter) {
          quarterSales += debit;
          quarterlyBills.push(billEntry);

          var mOffset = txDate.getMonth() - qStartMonth;
          if (mOffset >= 0 && mOffset < 3) {
            quarterMonths[mOffset].total += debit;
            quarterMonths[mOffset].bills.push(billEntry);
          }
        }
      }

      // Deduct Sales Returns (Credit Notes) if any
      if (credit > 0 && (vchType.includes('credit note') || particulars.includes('return'))) {
        var returnEntry = {
          date: e.date,
          vchNo: e.vchNo || 'CN',
          particulars: e.particulars || 'Return',
          vchType: e.vchType || 'Credit Note',
          amount: -Math.round(credit),
          isReturn: true,
          timestamp: txDate.getTime()
        };
        if (txDate >= startOfMonth) {
          monthSales = Math.max(0, monthSales - credit);
          monthlyBills.push(returnEntry);
        }
        if (txDate >= startOfQuarter) {
          quarterSales = Math.max(0, quarterSales - credit);
          quarterlyBills.push(returnEntry);

          var mOffsetCN = txDate.getMonth() - qStartMonth;
          if (mOffsetCN >= 0 && mOffsetCN < 3) {
            quarterMonths[mOffsetCN].total = Math.max(0, quarterMonths[mOffsetCN].total - credit);
            quarterMonths[mOffsetCN].bills.push(returnEntry);
          }
        }
      }
    });
  }

  // Also include recent app orders if not yet reflected in physical ledger
  if (Array.isArray(appOrders)) {
    var appMonth = 0;
    var appQuarter = 0;
    var appMonthBills = [];
    var appQuarterBills = [];
    appOrders.forEach(function(o) {
      var st = (o.status || '').toLowerCase();
      if (st === 'cancelled' || st === 'rejected') return;
      // 🚫 Exclude smartphone orders from target calculation
      var itemsStr = JSON.stringify(o.items || '').toLowerCase();
      var isSmartphoneOrder = o.hasSmartphone || itemsStr.includes('smartphone') || itemsStr.includes('motorola') || itemsStr.includes('moto ') || itemsStr.includes('poco') || itemsStr.includes('iphone');
      if (isSmartphoneOrder) return;
      var oAmt = parseFloat(String(o.totalValue || o.finalAmount || o.amount || 0).replace(/,/g, '')) || 0;
      if (oAmt <= 0) return;

      var ordDate = parseFlexibleDate(o.date);
      if (ordDate && !isNaN(ordDate.getTime())) {
        var appOrderEntry = {
          date: typeof o.date === 'string' ? o.date : ordDate.toLocaleDateString('en-GB'),
          vchNo: o.orderId || o.id || 'APP-ORD',
          particulars: 'App Order',
          vchType: 'App Order',
          amount: Math.round(oAmt),
          isReturn: false,
          timestamp: ordDate.getTime()
        };
        if (ordDate >= startOfMonth) {
          appMonth += oAmt;
          appMonthBills.push(appOrderEntry);
        }
        if (ordDate >= startOfQuarter) {
          appQuarter += oAmt;
          appQuarterBills.push(appOrderEntry);

          var appOffset = ordDate.getMonth() - qStartMonth;
          if (appOffset >= 0 && appOffset < 3) {
            quarterMonths[appOffset].total += oAmt;
            quarterMonths[appOffset].bills.push(appOrderEntry);
          }
        }
      }
    });
    if (appMonth > monthSales) {
      monthSales = appMonth;
      monthlyBills = appMonthBills;
    }
    if (appQuarter > quarterSales) {
      quarterSales = appQuarter;
      quarterlyBills = appQuarterBills;
    }
  }

  monthlyBills.sort(function(a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });
  quarterlyBills.sort(function(a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });

  var finalQuarterMonths = quarterMonths.map(function(qm) {
    return {
      monthIndex: qm.monthIndex,
      nameEn: qm.nameEn,
      nameHi: qm.nameHi,
      nameMr: qm.nameMr,
      total: Math.round(qm.total),
      billCount: qm.bills.length,
      bills: qm.bills.sort(function(a, b) { return (b.timestamp || 0) - (a.timestamp || 0); }),
      isCurrent: qm.isCurrent
    };
  });

  return {
    monthlyAchieved: Math.round(monthSales),
    quarterlyAchieved: Math.round(quarterSales),
    monthlyBills: monthlyBills,
    quarterlyBills: quarterlyBills,
    quarterMonths: finalQuarterMonths
  };
}
