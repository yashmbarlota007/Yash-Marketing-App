import { getNum, getProp, getSmartImage, getProductSchemes, getProductNetRate, getDisplayPrice, isAlwaysLiveBrandProduct } from './helpers';

const APP_ORIGIN = 'https://yash-marketing-app.vercel.app';
const JSPDF_CDNS = [
  'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];

// Sanitize text for standard jsPDF Helvetica (ASCII-safe so no garbled emoji/rupee glyphs)
function pdfSafeText(str) {
  return String(str || '')
    .replace(/₹/g, 'Rs. ')
    .replace(/•/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getAppBaseUrl() {
  if (typeof window !== 'undefined' && window.location && /^https?:\/\//i.test(window.location.origin)) {
    if (!window.location.origin.includes('localhost') && !window.location.origin.includes('127.0.0.1')) {
      return window.location.origin;
    }
  }
  return APP_ORIGIN;
}

export function buildAppDeepLink({ category, itemCode, productName } = {}) {
  const base = getAppBaseUrl();
  const cleanCode = String(itemCode || '').trim();
  if (cleanCode) {
    return `${base}/?product=${encodeURIComponent(cleanCode)}`;
  }
  const params = new URLSearchParams();
  params.set('view', 'catalog');
  if (category) params.set('category', String(category).trim());
  if (productName) params.set('name', String(productName).trim().slice(0, 80));
  return `${base}/?${params.toString()}`;
}

export async function copyToClipboard(text) {
  const str = String(text || '');
  if (!str) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(str);
      return true;
    }
  } catch (_) {}
  try {
    const el = document.createElement('textarea');
    el.value = str;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.left = '-9999px';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return Boolean(ok);
  } catch (_) {
    return false;
  }
}

export function buildProductSharePayload({
  product,
  activeVariant,
  customerMode = false,
  isPromoter = false,
  schemes = []
} = {}) {
  const target = activeVariant || product || {};
  const prodName = String(getProp(product || target, 'ProductName') || getProp(target, 'ProductName') || 'Product').trim();
  const itemCode = String(getProp(target, 'ItemCode') || '').trim();
  const itemCat = String(getProp(target, 'Type') || getProp(target, 'Category') || '').trim();
  const dp = isPromoter ? 0 : getNum(getProp(target, 'DealerPrice') || target.DealerPrice || target.rate || target.price);
  const mop = getDisplayPrice(target, true);
  const mrp = getNum(getProp(target, 'MRP') || target.MRP);
  const netRateInfo = (!customerMode && !isPromoter) ? getProductNetRate(target, schemes) : null;
  const appUrl = buildAppDeepLink({ category: itemCat, itemCode, productName: prodName });

  const lines = [`🔥 *${prodName}*`];
  if (isPromoter) {
    if (mop > 0) lines.push(`🏷️ Selling Price (MOP): ₹${mop.toLocaleString('en-IN')}`);
  } else if (!customerMode && dp > 0) {
    let priceLine = `💰 Dealer Price: ₹${dp.toLocaleString('en-IN')}`;
    if (netRateInfo && netRateInfo.netPrice && netRateInfo.netPrice < dp) {
      priceLine += ` (Net: ₹${netRateInfo.netPrice.toLocaleString('en-IN')})`;
    }
    lines.push(priceLine);
  } else if (mrp > 0) {
    lines.push(`🏷️ Price: ₹${mrp.toLocaleString('en-IN')}`);
  }
  lines.push(`📲 App me dekhne ke liye link open karein:\n${appUrl}`);

  return {
    prodName,
    itemCode,
    itemCat,
    dp,
    mrp,
    appUrl,
    shareText: lines.join('\n')
  };
}

export async function ensureJsPdf() {
  if (typeof window !== 'undefined' && window.jspdf && window.jspdf.jsPDF) {
    return window.jspdf.jsPDF;
  }

  for (const src of JSPDF_CDNS) {
    try {
      await new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[src="${src}"]`);
        if (existing) {
          if (window.jspdf && window.jspdf.jsPDF) return resolve();
          existing.addEventListener('load', () => resolve(), { once: true });
          existing.addEventListener('error', () => reject(new Error('Script load error')), { once: true });
          setTimeout(() => (window.jspdf && window.jspdf.jsPDF ? resolve() : reject(new Error('Timeout'))), 5000);
          return;
        }
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load jsPDF'));
        document.head.appendChild(script);
      });
      if (window.jspdf && window.jspdf.jsPDF) {
        return window.jspdf.jsPDF;
      }
    } catch (_) {}
  }
  throw new Error('Could not load PDF engine. Please check internet connection.');
}

function toCorsImageUrl(url) {
  if (!url) return null;
  let u = String(url).trim();
  if (u.startsWith('//')) u = 'https:' + u;
  // Bypass Drive 302 redirect so Chrome CORS check hits lh3.googleusercontent.com directly
  if (u.includes('drive.google.com')) {
    const dMatch = u.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    const idMatch = u.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    const fileId = dMatch ? dMatch[1] : idMatch ? idMatch[1] : '';
    if (fileId) {
      return `https://lh3.googleusercontent.com/d/${fileId}=w400`;
    }
  }
  return u;
}

function loadImageDataUrl(url, maxDim = 180, timeoutMs = 1600) {
  return new Promise((resolve) => {
    const corsUrl = toCorsImageUrl(url);
    if (!corsUrl) return resolve(null);

    let settled = false;
    const done = (val) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    const timer = setTimeout(() => done(null), timeoutMs);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      clearTimeout(timer);
      try {
        const w = img.naturalWidth || maxDim;
        const h = img.naturalHeight || maxDim;
        const scale = Math.min(maxDim / w, maxDim / h, 1);
        const cw = Math.max(1, Math.round(w * scale));
        const ch = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        done({ dataUrl, width: cw, height: ch });
      } catch (_) {
        done(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    img.src = corsUrl;
  });
}

function formatSchemeTag(item, schemes) {
  if (!schemes || schemes.length === 0) return '';
  const matched = getProductSchemes(item, schemes);
  if (!matched || matched.length === 0) return '';
  const sch = matched[0];
  const msg = String(sch.message || '').trim();
  const buyMatch = msg.match(/buy\s*(\d+)\s*(?:pcs)?\s*get\s*([a-zA-Z0-9\s]*?)(\d+)\s*(?:pcs)?\s*free/i);
  if (buyMatch) return `OFFER: BUY ${buyMatch[1]} GET ${buyMatch[3]} FREE`;
  if (sch.minQty && sch.reward) return pdfSafeText(`OFFER: BUY ${sch.minQty} - ${sch.reward}`);
  return 'SPECIAL OFFER';
}

export async function generateCatalogPdfBlob({
  title,
  productsList = [],
  user = null,
  customerMode = false,
  isPromoter = false,
  categoryName = '',
  schemes = [],
  activeVariants = {}
}) {
  const jsPDF = await ensureJsPdf();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });

  const pageW = 210;
  const pageH = 297;
  const margin = 10;
  const contentW = pageW - margin * 2;
  const itemsToRender = productsList.slice(0, 60);
  const categoryDeepLink = buildAppDeepLink({ category: categoryName });

  // Prefetch logo + up to top 24 product images in parallel with hard 2.5s budget so share gesture stays fast
  const imgCache = new Map();
  const logoPromise = loadImageDataUrl('/icon-192.png', 120, 1000);
  const imageTargets = itemsToRender.slice(0, 24).map((p) => {
    const baseCode = String(getProp(p, 'ItemCode') || '');
    const activeCode = activeVariants[baseCode] ||
      (p.variants && p.variants[0] ? String(getProp(p.variants[0], 'ItemCode') || '') : baseCode);
    const v = p.variants
      ? p.variants.find((x) => String(getProp(x, 'ItemCode') || '') === activeCode) || p
      : p;
    return { key: activeCode || baseCode, url: getSmartImage(v) };
  });

  const prefetchAll = Promise.all([
    logoPromise,
    ...imageTargets.map(async (t) => {
      if (!t.url || imgCache.has(t.url)) return;
      const res = await loadImageDataUrl(t.url, 160, 1600);
      if (res) imgCache.set(t.url, res);
    })
  ]);

  const [logoImg] = await Promise.race([
    prefetchAll,
    new Promise((resolve) => setTimeout(() => resolve([null]), 2500))
  ]).catch(() => [null]);

  const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const headerSubtitle = isPromoter ? 'Selling Price (MOP) Catalog' : customerMode ? 'Product Showcase Catalog' : 'Authorized Wholesale Dealer Catalog';
  const shopInfo = user && user.shopName ? pdfSafeText(`${user.shopName}${user.phone ? ' | ' + user.phone : ''}`) : 'Yash Marketing B2B Portal';

  const drawPageHeader = () => {
    // Deep Navy Header Band
    doc.setFillColor(30, 58, 138);
    doc.rect(0, 0, pageW, 28, 'F');

    // Gold Accent Strip
    doc.setFillColor(245, 158, 11);
    doc.rect(0, 28, pageW, 1.5, 'F');

    if (logoImg && logoImg.dataUrl) {
      try {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(margin, 4.5, 18, 18, 3, 3, 'F');
        doc.addImage(logoImg.dataUrl, 'JPEG', margin + 1, 5.5, 16, 16);
      } catch (_) {}
    }

    const textStartX = logoImg && logoImg.dataUrl ? margin + 22 : margin;
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('YASH MARKETING', textStartX, 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(191, 219, 254);
    doc.text(pdfSafeText(`${title || categoryName || 'Product Catalog'} | ${headerSubtitle}`), textStartX, 17);
    doc.text(pdfSafeText(`${shopInfo} | Date: ${dateStr}`), textStartX, 22.5);

    // Clickable "OPEN IN APP >" CTA Pill on top right of header
    const ctaW = 44;
    const ctaH = 10;
    const ctaX = pageW - margin - ctaW;
    const ctaY = 9;
    doc.setFillColor(22, 163, 74);
    doc.roundedRect(ctaX, ctaY, ctaW, ctaH, 2.5, 2.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('OPEN APP CATALOG >', ctaX + ctaW / 2, ctaY + 6.3, { align: 'center' });
    doc.link(ctaX, ctaY, ctaW, ctaH, { url: categoryDeepLink });
  };

  drawPageHeader();

  // Instruction banner under header
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(margin, 32, contentW, 8, 2, 2, 'FD');
  doc.setTextColor(30, 64, 175);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('TAP ANY PRODUCT CARD BELOW TO OPEN IT DIRECTLY IN THE YASH MARKETING APP', pageW / 2, 37.2, { align: 'center' });

  let y = 43;
  const cardH = 36;
  const cardGap = 4;

  itemsToRender.forEach((p, idx) => {
    if (y + cardH > pageH - 16) {
      doc.addPage();
      drawPageHeader();
      y = 34;
    }

    const baseCode = String(getProp(p, 'ItemCode') || '');
    const activeCode = activeVariants[baseCode] ||
      (p.variants && p.variants[0] ? String(getProp(p.variants[0], 'ItemCode') || '') : baseCode);
    const v = p.variants
      ? p.variants.find((x) => String(getProp(x, 'ItemCode') || '') === activeCode) || p
      : p;

    const prodName = pdfSafeText(getProp(p, 'ProductName') || getProp(v, 'ProductName') || 'Product');
    const brand = pdfSafeText(getProp(v, 'Brand') || 'Yash Marketing').toUpperCase();
    const itemType = String(getProp(v, 'Type') || getProp(v, 'Category') || categoryName || '').trim();
    const itemCode = String(getProp(v, 'ItemCode') || baseCode || '').trim();
    const mrpVal = getNum(getProp(v, 'MRP'));
    const dealerVal = isPromoter ? 0 : getNum(getProp(v, 'DealerPrice'));
    const mopVal = getDisplayPrice(v, true);
    const stockVal = getNum(getProp(v, 'Stock'));
    const isAlwaysLive = isAlwaysLiveBrandProduct(v);
    const stockText = stockVal > 0 ? `In Stock (${stockVal})` : isAlwaysLive ? 'Available On Order' : 'Out of Stock';
    const schemeTag = formatSchemeTag(v, schemes);

    const variantSummary = p.variants && p.variants.length > 1
      ? pdfSafeText(`Options: ${p.variants.slice(0, 4).map(vr => vr.capacity || getProp(vr, 'ItemCode')).filter(Boolean).join(', ')}`)
      : (v.capacity ? pdfSafeText(`Spec: ${v.capacity}`) : '');

    const imgUrl = getSmartImage(v);
    const cachedImg = imgUrl ? imgCache.get(imgUrl) : null;
    const productLink = buildAppDeepLink({
      category: itemType || categoryName,
      itemCode,
      productName: getProp(p, 'ProductName') || getProp(v, 'ProductName')
    });

    // Card container
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, y, contentW, cardH, 3, 3, 'FD');

    // Left thumbnail box
    const thumbX = margin + 3;
    const thumbY = y + 3;
    const thumbS = cardH - 6;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(241, 245, 249);
    doc.roundedRect(thumbX, thumbY, thumbS, thumbS, 2, 2, 'FD');

    if (cachedImg && cachedImg.dataUrl) {
      try {
        const ratio = Math.min((thumbS - 2) / cachedImg.width, (thumbS - 2) / cachedImg.height);
        const dw = cachedImg.width * ratio;
        const dh = cachedImg.height * ratio;
        doc.addImage(
          cachedImg.dataUrl,
          'JPEG',
          thumbX + (thumbS - dw) / 2,
          thumbY + (thumbS - dh) / 2,
          dw,
          dh
        );
      } catch (_) {
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text(brand.slice(0, 8), thumbX + thumbS / 2, thumbY + thumbS / 2 + 1.5, { align: 'center' });
      }
    } else {
      doc.setFillColor(239, 246, 255);
      doc.roundedRect(thumbX + 1, thumbY + 1, thumbS - 2, thumbS - 2, 2, 2, 'F');
      doc.setTextColor(30, 58, 138);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(brand.slice(0, 10), thumbX + thumbS / 2, thumbY + thumbS / 2 + 1.5, { align: 'center' });
    }

    // Middle product details
    const infoX = thumbX + thumbS + 4;
    const infoW = contentW - thumbS - 54;

    // Brand + ItemCode pill line
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 64, 175);
    doc.text(pdfSafeText(`${idx + 1}. ${brand}${itemCode ? ' | CODE: ' + itemCode : ''}`), infoX, y + 6.8);

    // Product title (wrapped up to 2 lines)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    const titleLines = doc.splitTextToSize(prodName, infoW).slice(0, 2);
    doc.text(titleLines, infoX, y + 12.2);

    // Variant / stock / scheme line
    const metaY = titleLines.length > 1 ? y + 22.5 : y + 18.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(71, 85, 105);
    if (variantSummary) {
      doc.text(doc.splitTextToSize(variantSummary, infoW)[0], infoX, metaY);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(stockVal > 0 ? 21 : 180, stockVal > 0 ? 128 : 83, stockVal > 0 ? 61 : 9);
    doc.text(stockText, infoX, metaY + 4.8);

    if (schemeTag) {
      doc.setTextColor(180, 83, 9);
      doc.setFontSize(7.5);
      doc.text(doc.splitTextToSize(schemeTag, infoW)[0], infoX, y + 32.5);
    }

    // Right column: Pricing & "VIEW IN APP" button
    const rightColX = pageW - margin - 45;
    if (isPromoter) {
      if (mopVal > 0) {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(21, 128, 61);
        doc.text('SELLING PRICE (MOP)', rightColX + 42, y + 7, { align: 'right' });
        doc.setFontSize(12); doc.setTextColor(15, 23, 42);
        doc.text(`Rs. ${mopVal.toLocaleString('en-IN')}`, rightColX + 42, y + 12.5, { align: 'right' });
      }
      if (mrpVal > 0) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); doc.setTextColor(100, 116, 139);
        doc.text(`MRP: Rs. ${mrpVal.toLocaleString('en-IN')}`, rightColX + 42, y + 17.5, { align: 'right' });
      }
    } else if (!customerMode) {
      if (dealerVal > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text('DEALER PRICE', rightColX + 42, y + 7, { align: 'right' });

        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text(`Rs. ${dealerVal.toLocaleString('en-IN')}`, rightColX + 42, y + 12.5, { align: 'right' });
      }
      if (mrpVal > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(100, 116, 139);
        doc.text(`MRP: Rs. ${mrpVal.toLocaleString('en-IN')}`, rightColX + 42, y + 17.5, { align: 'right' });
      }
    } else if (mrpVal > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(21, 128, 61);
      doc.text('OFFER PRICE', rightColX + 42, y + 7, { align: 'right' });

      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text(`Rs. ${mrpVal.toLocaleString('en-IN')}`, rightColX + 42, y + 12.5, { align: 'right' });
    }

    // Prominent Clickable Button inside card
    const btnX = rightColX + 2;
    const btnY = y + 22;
    const btnW = 40;
    const btnH = 9.5;
    doc.setFillColor(29, 78, 216);
    doc.roundedRect(btnX, btnY, btnW, btnH, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('OPEN IN APP >', btnX + btnW / 2, btnY + 6.1, { align: 'center' });

    // Make the entire product card clickable to jump directly to this product in the Yash Marketing app
    doc.link(margin, y, contentW, cardH, { url: productLink });

    y += cardH + cardGap;
  });

  // Page footers with page numbers & direct app link
  const totalPages = doc.getNumberOfPages();
  for (let pNum = 1; pNum <= totalPages; pNum++) {
    doc.setPage(pNum);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${pNum} of ${totalPages} | Yash Marketing Official App`, margin, pageH - 7);
    doc.setTextColor(29, 78, 216);
    doc.setFont('helvetica', 'bold');
    doc.textWithLink('Open Yash Marketing App', pageW - margin - 38, pageH - 7, { url: categoryDeepLink });
  }

  return doc.output('blob');
}

export async function generateSingleProductPdfBlob({
  product,
  activeVariant,
  user = null,
  customerMode = false,
  isPromoter = false,
  schemes = []
}) {
  const target = activeVariant || product;
  const itemType = String(getProp(target, 'Type') || getProp(target, 'Category') || '').trim();
  const prodName = String(getProp(product, 'ProductName') || getProp(target, 'ProductName') || 'Product');

  return generateCatalogPdfBlob({
    title: prodName,
    productsList: [product],
    user,
    customerMode,
    isPromoter,
    categoryName: itemType,
    schemes,
    activeVariants: {
      [String(getProp(product, 'ItemCode') || '')]: String(getProp(target, 'ItemCode') || '')
    }
  });
}

export function triggerPdfDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function sharePdfFile({ blob, fileName, title, text, appUrl }) {
  const safeFileName = (fileName || 'Yash_Marketing_Catalog.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const pdfFile = new File([blob], safeFileName, { type: 'application/pdf' });

  const canNativeShareFile =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [pdfFile] });

  if (canNativeShareFile) {
    try {
      await navigator.share({
        files: [pdfFile],
        title: title || 'Yash Marketing Catalog',
        text: text || `📄 ${title}\nTap any product inside the PDF to open it directly in the Yash Marketing App!`
      });
      return { status: 'shared' };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      // Retry once without text in case specific Android OEM share sheet dislikes extra fields with PDF
      if (err && err.name !== 'NotAllowedError') {
        try {
          await navigator.share({ files: [pdfFile], title: title || 'Yash Marketing Catalog' });
          return { status: 'shared' };
        } catch (err2) {
          if (err2 && err2.name === 'AbortError') return { status: 'cancelled' };
        }
      }
      return {
        status: 'needs_tap',
        blob,
        pdfFile,
        fileName: safeFileName,
        title,
        text,
        appUrl
      };
    }
  }

  // Fallback for desktop browsers without Web Share Level 2 file sharing
  triggerPdfDownload(blob, safeFileName);
  return {
    status: 'downloaded_fallback',
    blob,
    pdfFile,
    fileName: safeFileName,
    title,
    text,
    appUrl
  };
}
