import React, { useState, useEffect, useRef } from 'react';
import { API_URL, PROMOTER_API_URL, LOGO_URL, cacheBypass, getNum, getProp, getSmartImage, getDisplayPrice, isPromoterUser, calculateSchemeProgress, triggerCelebration, logAppError, roundToNine, calculateGenuineSales, getProductNetRate, normalizeSchemes } from './utils/helpers';
import { LANGUAGES, t, translateReward } from './utils/translations';
import { Catalog } from './components/Catalog';
import PriceList from './components/PriceList';
import { Cart } from './components/Cart';
import OffersView, { CAMPAIGN_HERO_IMAGES } from './components/Offers';
import { LedgerView, OrdersHistoryView } from './components/Ledger';
import { MyShop } from './components/MyShop';
import ReplacementsView from './components/Replacements';
import { BottomNav, ContactFABs, LanguageBar } from './components/SharedUI';

// 🛡️ ISOLATED COMPONENT ERROR BOUNDARY WITH REAL-TIME DEBUG DRAWER
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, showDetails: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    const compName = this.props.componentName || "AppShell";
    console.error(`🚨 ErrorBoundary caught in <${compName}>:`, error, errorInfo);
    if (typeof logAppError === 'function') {
      logAppError(error, compName + (errorInfo && errorInfo.componentStack ? "\nComponentStack: " + errorInfo.componentStack : ''));
    }
  }

  render() {
    if (this.state.hasError) {
      const lang = this.props.lang || 'en';
      const compName = this.props.componentName || "Section";
      return (
        <div className="p-5 m-3 bg-red-50/95 border-2 border-red-300 rounded-3xl text-center shadow-lg font-sans">
          <span className="text-3xl">⚠️</span>
          <h3 className="text-sm font-black text-red-950 mt-1">
            {lang === 'mr' ? `${compName} विभागात तांत्रिक त्रुटी आली` : lang === 'hi' ? `${compName} विभाग में तकनीकी समस्या आई` : `Error in ${compName}`}
          </h3>
          <p className="text-[11px] font-semibold text-red-700 mt-1 mb-3">
            {lang === 'mr' ? 'बाकी ॲप सुरळीत चालू आहे. कृपया पुन्हा प्रयत्न करा किंवा कॅटलॉगवर जा.' : lang === 'hi' ? 'बाकी ऐप सामान्य रूप से कार्य कर रहा है। कृपया पुनः प्रयास करें या कैटलॉग पर जाएं।' : 'Rest of the app is working normally. Please retry or return to the catalog.'}
          </p>
          <div className="flex gap-2 justify-center mb-2">
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                if (this.props.onReset) this.props.onReset();
              }}
              className="bg-blue-900 text-white font-black text-xs px-4 py-2 rounded-xl shadow-md active:scale-95"
            >
              🔄 {lang === 'mr' ? 'पुन्हा प्रयत्न करा / कॅटलॉग' : lang === 'hi' ? 'पुनः प्रयास करें / कैटलॉग' : 'Retry / Go to Catalog'}
            </button>
            <button
              onClick={() => this.setState(prev => ({ showDetails: !prev.showDetails }))}
              className="bg-white text-gray-700 border border-gray-300 font-bold text-[10px] px-3 py-2 rounded-xl shadow-xs active:scale-95"
            >
              🛠️ {this.state.showDetails ? 'Hide Details' : 'View Error Log'}
            </button>
          </div>
          {this.state.showDetails && (
            <div className="mt-3 p-3 bg-gray-900 text-red-300 text-[9px] font-mono rounded-xl text-left overflow-x-auto select-all max-h-48 border border-red-800">
              <div className="font-bold text-white mb-1">Component: {compName}</div>
              <div className="font-bold text-yellow-300 mb-1">Message: {this.state.error?.message}</div>
              <pre className="whitespace-pre-wrap text-[8px] leading-tight">{this.state.error?.stack}</pre>
            </div>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}


// 📲 PWA STANDALONE & DEVICE DETECTION HELPERS
export const checkIsStandalone = () => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.location.search.includes('source=pwa') ||
    sessionStorage.getItem('isPwaSession') === 'true' ||
    (typeof document !== 'undefined' && document.referrer && document.referrer.includes('android-app://'))
  );
};

export const isAndroidDevice = () => {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
};

export const isIOSDevice = () => {
  return typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);
};

// 🔗 DEEP LINK PARSER FOR PDF / WHATSAPP PRODUCT LINKS
export const parseDeepLinkFromUrl = (urlStr) => {
  try {
    const search = urlStr ? new URL(urlStr).search : (typeof window !== 'undefined' ? window.location.search : '');
    if (!search) return null;
    const params = new URLSearchParams(search);
    const product = params.get('product') || params.get('item') || '';
    const category = params.get('category') || params.get('cat') || '';
    const name = params.get('name') || '';
    const reqView = params.get('view') || '';
    if (product || category || reqView === 'catalog') {
      return {
        view: 'catalog',
        product: product.trim(),
        category: category.trim(),
        name: name.trim(),
        ts: Date.now()
      };
    }
  } catch (_) {}
  return null;
};

function LoginScreen(props) {
  var onLogin = props.onLogin;
  var callAPI = props.callAPI;
  var loading = props.loading;
  var setLoading = props.setLoading;
  var lang = props.lang || 'en';
  var setLang = props.setLang;
  var deepLinkTarget = props.deepLinkTarget;
  const [phone, setPhone] = useState("");
  const [installPromptReady, setInstallPromptReady] = useState(typeof window !== 'undefined' && Boolean(window.__deferredInstallPrompt));

  useEffect(() => {
    const onReady = () => setInstallPromptReady(true);
    window.addEventListener('pwa-prompt-ready', onReady);
    window.addEventListener('beforeinstallprompt', onReady);
    return () => {
      window.removeEventListener('pwa-prompt-ready', onReady);
      window.removeEventListener('beforeinstallprompt', onReady);
    };
  }, []);

  const handleLogin = function() {
    if (phone.length < 10) return alert(t('enter_10_digit', lang));
    setLoading(true);
    
    const completeLogin = function(res) {
      setLoading(false);
      if (res && res.success) {
        const isPromoter = Boolean(res.isPromoter || String(res.role || '').toLowerCase().includes('promot'));
        const rawM = isPromoter ? 0 : (Number(res.monthlyTarget) || 0);
        const finalM = isPromoter ? 0 : (rawM > 0 ? Math.max(15000, rawM) : 15000);
        const rawQ = isPromoter ? 0 : (Number(res.quarterlyTarget) || 0);
        const finalQ = isPromoter ? 0 : (rawQ > 0 ? Math.max(45000, rawQ) : (finalM * 3));

        var dealerData = { 
          phone: phone, 
          shopName: res.shopName || res.promoterName || 'Promoter',
          isPromoter: isPromoter,
          role: isPromoter ? 'promoter' : 'dealer',
          staffRole: res.staffRole || '',
          empId: res.empId || '',
          promoterName: res.promoterName || '',
          assignedShop: res.assignedShop || '',
          monthlyTarget: finalM,
          quarterlyTarget: finalQ,
          targetStats: (!isPromoter && res.targetStats) ? {
            ...res.targetStats,
            monthlyTarget: finalM,
            quarterlyTarget: finalQ,
            targetDiscountPercent: 0
          } : null
        };
        localStorage.setItem("yashDealerSession", JSON.stringify(dealerData));
        if (res.targetStats) {
          try { localStorage.setItem("yashDealerTargetStats", JSON.stringify(res.targetStats)); } catch(e) {}
        }
        fetch(API_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "logEvent",
            phone: phone,
            shopName: res.shopName || "Unknown",
            event: "Dealer Login",
            details: `Manual Login | ${typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches ? "PWA App" : "Web Browser"}`
          }),
          headers: { "Content-Type": "text/plain;charset=utf-8" }
        }).catch(() => {});
        onLogin(dealerData);
      } else {
        alert((res && res.message) ? res.message : t('invalid_number', lang));
      }
    };

    const safeJsonPost = (targetUrl, bodyObj) =>
      fetch(targetUrl, {
        method: 'POST',
        body: JSON.stringify(bodyObj),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
      }).then(async (r) => {
        const txt = await r.text();
        try { return JSON.parse(txt); } catch (_) { return null; }
      }).catch(() => null);

    Promise.all([
      safeJsonPost(API_URL, { action: "verifyDealer", phone: phone }),
      safeJsonPost(PROMOTER_API_URL, { action: "verifyPromoterByPhone", phone: phone })
    ]).then(([dealerRes, promRes]) => {
      const isValidDealer = Boolean(dealerRes && dealerRes.success === true && !dealerRes.isPromoter && dealerRes.shopName);
      const isValidPromoter = Boolean(
        (promRes && promRes.success === true && promRes.isPromoter === true && (promRes.promoterName || promRes.empId)) ||
        (dealerRes && dealerRes.success === true && dealerRes.isPromoter === true && (dealerRes.promoterName || dealerRes.shopName))
      );

      if (isValidDealer) {
        completeLogin(dealerRes);
      } else if (isValidPromoter) {
        completeLogin((promRes && promRes.isPromoter) ? promRes : dealerRes);
      } else {
        const errRes = (dealerRes && dealerRes.success === false)
          ? dealerRes
          : (promRes && promRes.success === false)
          ? promRes
          : { success: false, message: dealerRes === null ? "Backend permission/sync error. Please check GAS deployment." : t('invalid_number', lang) };
        completeLogin(errRes);
      }
    }).catch(() => {
      setLoading(false);
      alert("Network Error during Login.");
    });
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-6 text-center font-sans">
      <div className="bg-white p-8 rounded-3xl shadow-2xl w-full max-w-sm border-t-8 border-blue-900">
        
        {/* Language Selection Switcher on Login */}
        <div className="flex justify-center mb-6">
          <div className="flex bg-gray-100 p-1 rounded-2xl border border-gray-200 shadow-inner">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => setLang(l.code)}
                className={`text-[11px] font-black px-3 py-1.5 rounded-xl transition-all ${
                  lang === l.code
                    ? 'bg-blue-900 text-white shadow-md'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {l.flag} {l.native}
              </button>
            ))}
          </div>
        </div>

        <img 
          src={LOGO_URL} 
          className="w-24 h-24 mx-auto mb-4 rounded-full border-4 border-gray-50 shadow-lg" 
          alt="Logo"
        />
        <h2 className="text-3xl font-black mb-1 text-gray-900">{t('app_title', lang)}</h2>
        
        {/* Quick Install Option on Login (Visible whenever NOT launched inside installed PWA) */}
        {!checkIsStandalone() && (
          <div className="mb-4">
            <button
              type="button"
              onClick={async () => {
                const promptEvent = window.__deferredInstallPrompt;
                if (promptEvent) {
                  try {
                    promptEvent.prompt();
                    await promptEvent.userChoice;
                    window.__deferredInstallPrompt = null;
                    setInstallPromptReady(false);
                  } catch (_) {}
                } else if (isIOSDevice()) {
                  alert("iPhone par app install karne ke liye neeche Share (⬆️) button dabakar 'Add to Home Screen' select karein.");
                } else {
                  alert("App install karne ke liye upar Chrome browser ke menu (⋮ 3 dots) par click karein aur 'Install app' ya 'Add to Home screen' select karein.");
                }
              }}
              className={`text-xs font-black px-4 py-2 rounded-xl inline-flex items-center gap-2 active:scale-95 transition-all shadow-sm border ${
                installPromptReady
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-500 animate-pulse'
                  : 'text-blue-800 bg-blue-50 hover:bg-blue-100 border-blue-200'
              }`}
            >
              <span>📲</span>
              <span>{installPromptReady ? 'Install Yash Marketing App Now' : 'Install Yash Marketing App'}</span>
            </button>
          </div>
        )}

        <p className="text-blue-700 font-bold text-xs mb-8 tracking-widest uppercase bg-blue-50 py-1 px-3 rounded-full inline-block">
          {t('authorized_portal', lang)}
        </p>
        {deepLinkTarget && (
          <div className="mb-4 p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl text-[11px] font-extrabold text-emerald-900 flex items-center justify-center gap-1.5">
            <span>🔗</span>
            <span>Product Link Ready • Login to View Item</span>
          </div>
        )}
        <input 
          type="tel" 
          value={phone} 
          onChange={(e) => setPhone(e.target.value)} 
          className="w-full bg-gray-50 p-4 rounded-xl mb-6 text-center font-black text-xl outline-none border border-gray-200 focus:border-blue-700" 
          placeholder={t('mobile_no_placeholder', lang)} 
        />
        <button 
          onClick={handleLogin} 
          disabled={loading} 
          className="w-full bg-blue-900 text-white font-black text-lg p-4 rounded-2xl active:scale-95 shadow-lg flex justify-center"
        >
          {loading ? (
            <div className="border-4 border-white border-t-transparent w-7 h-7 rounded-full spinner"></div>
          ) : (
            t('secure_login', lang)
          )}
        </button>
      </div>
    </div>
  );
}

function MainApp() {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("yashDealerSession");
      if (!savedUser) return null;
      const parsed = JSON.parse(savedUser);
      if (parsed && parsed.shopName === "Promoter" && !parsed.promoterName && !parsed.empId) {
        localStorage.removeItem("yashDealerSession");
        return null;
      }
      return parsed;
    } catch (e) {
      return null;
    }
  });
  const [deepLinkTarget, setDeepLinkTarget] = useState(() => parseDeepLinkFromUrl());
  const [view, setView] = useState("catalog");
  const [products, setProducts] = useState(() => {
    try {
      const cached = localStorage.getItem("yashDealerProducts");
      return cached ? JSON.parse(cached) : [];
    } catch(e) {
      return [];
    }
  });
  const [schemes, setSchemes] = useState([]);
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem("yashAppLang") || "en";
    } catch (e) {
      return "en";
    }
  });

  const handleSetLang = (newLang) => {
    setLang(newLang);
    try {
      localStorage.setItem("yashAppLang", newLang);
    } catch (e) {}
  };

  const [cart, setCart] = useState(() => {
    try {
      const savedCart = localStorage.getItem("yashDealerCart");
      const parsed = savedCart ? JSON.parse(savedCart) : {};
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  });

  // cartItems, totalItems, and totalAmount initialized safely at top level


    const [targetStats, setTargetStats] = useState(() => {
    try {
      const saved = localStorage.getItem("yashDealerTargetStats");
      return saved ? JSON.parse(saved) : (user?.targetStats || null);
    } catch (e) {
      return user?.targetStats || null;
    }
  });

  // 📲 SYNC ONESIGNAL DEALER EXTERNAL USER ID
  useEffect(() => {
    if (!user || !user.phone) return;
    const cleanPhone = String(user.phone).replace(/\D/g, '').slice(-10);
    if (window.OneSignalDeferred) {
      window.OneSignalDeferred.push(async (OneSignal) => {
        try {
          if (typeof OneSignal.login === 'function') {
            await OneSignal.login(cleanPhone);
            console.log("OneSignal linked to dealer phone:", cleanPhone);
          }
        } catch (err) {
          console.error("OneSignal login error:", err);
        }
      });
    }
  }, [user?.phone]);

  // 🎯 Auto-fetch and sync dealer target vs achievement with Strict Genuine Sales Filter
  const isPromoter = isPromoterUser(user);

  useEffect(() => {
    if (!user || !user.phone || isPromoter) return;

    Promise.all([
      fetch(API_URL, {
        method: 'POST',
        body: JSON.stringify({ action: "getTargetStats", phone: user.phone }),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
      }).then(r => r.json()).catch(() => null),
      fetch(API_URL, {
        method: 'POST',
        body: JSON.stringify({ action: "getLedger", phone: user.phone }),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
      }).then(r => r.json()).catch(() => null),
      fetch(API_URL, {
        method: 'POST',
        body: JSON.stringify({ action: "getDealerOrders", phone: user.phone }),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
      }).then(r => r.json()).catch(() => null)
    ]).then(([statsRes, ledgerRes, ordersRes]) => {
      if (statsRes && statsRes.success) {
        let stats = { ...statsRes };
        const ledgerList = (ledgerRes && ledgerRes.success && Array.isArray(ledgerRes.data)) ? ledgerRes.data : [];
        const ordersList = (ordersRes && ordersRes.success && Array.isArray(ordersRes.data)) ? ordersRes.data : [];
        const genuine = calculateGenuineSales(ledgerList, ordersList);

        const finalMonthly = Math.max(Number(statsRes.monthlyAchieved) || 0, genuine.monthlyAchieved);
        const finalQuarterly = Math.max(Number(statsRes.quarterlyAchieved) || 0, genuine.quarterlyAchieved);

        stats.monthlyAchieved = finalMonthly;
        stats.quarterlyAchieved = finalQuarterly;
        stats.monthlyBills = genuine.monthlyBills || [];
        stats.quarterlyBills = genuine.quarterlyBills || [];
        stats.quarterMonths = genuine.quarterMonths || [];

        const rawM = Number(stats.monthlyTarget) || 0;
        const mTarget = rawM > 0 ? Math.max(15000, rawM) : 15000;
        const rawQ = Number(stats.quarterlyTarget) || 0;
        const qTarget = rawQ > 0 ? Math.max(45000, rawQ) : (mTarget * 3);

        stats.monthlyTarget = mTarget;
        stats.quarterlyTarget = qTarget;
        stats.monthlyPercent = mTarget > 0 ? Math.min(200, Math.round((finalMonthly / mTarget) * 100)) : 0;
        stats.quarterlyPercent = qTarget > 0 ? Math.min(200, Math.round((finalQuarterly / qTarget) * 100)) : 0;
        stats.monthlyUnlocked = mTarget > 0 && finalMonthly >= mTarget;
        stats.quarterlyUnlocked = qTarget > 0 && finalQuarterly >= qTarget;
        stats.targetDiscountPercent = 0;
        stats.remainingForMonthly = Math.max(0, mTarget - finalMonthly);
        stats.remainingForQuarterly = Math.max(0, qTarget - finalQuarterly);

        setTargetStats(stats);
        try { localStorage.setItem("yashDealerTargetStats", JSON.stringify(stats)); } catch(e) {}
      }
    }).catch(() => {});
  }, [user?.phone]);

  const [loading, setLoading] = useState(false);
  const [customerMode, setCustomerMode] = useState(false);
  const [announcements, setAnnouncements] = useState([]);
  const [showNotice, setShowNotice] = useState(false);
  const [isNotificationGranted, setIsNotificationGranted] = useState(true);
  const [isStandalone, setIsStandalone] = useState(checkIsStandalone());
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(typeof window !== 'undefined' ? window.__deferredInstallPrompt : null);
  const [installSuccessMessage, setInstallSuccessMessage] = useState(false);
  const [showInstallBanner, setShowInstallBanner] = useState(() => !checkIsStandalone());
  const [showIOSBanner, setShowIOSBanner] = useState(true);

  useEffect(() => {
    if (window.location.search.includes('source=pwa')) {
      try { sessionStorage.setItem('isPwaSession', 'true'); } catch(e) {}
    }
    const updateStandalone = () => {
      setIsStandalone(checkIsStandalone());
    };
    updateStandalone();
    window.addEventListener('focus', updateStandalone);
    document.addEventListener('visibilitychange', updateStandalone);

    const onPromptReady = () => {
      if (window.__deferredInstallPrompt) {
        setDeferredInstallPrompt(window.__deferredInstallPrompt);
        setShowInstallBanner(true);
      }
    };
    const onBeforeInstall = (e) => {
      e.preventDefault();
      window.__deferredInstallPrompt = e;
      setDeferredInstallPrompt(e);
      setShowInstallBanner(true);
    };
    const onAppInstalled = () => {
      setInstallSuccessMessage(true);
      setShowInstallBanner(false);
      setDeferredInstallPrompt(null);
      window.__deferredInstallPrompt = null;
      updateStandalone();
    };

    window.addEventListener('pwa-prompt-ready', onPromptReady);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    let mql;
    try {
      mql = window.matchMedia('(display-mode: standalone)');
      if (mql && mql.addEventListener) mql.addEventListener('change', updateStandalone);
    } catch(e) {}

    return () => {
      window.removeEventListener('focus', updateStandalone);
      document.removeEventListener('visibilitychange', updateStandalone);
      window.removeEventListener('pwa-prompt-ready', onPromptReady);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      if (mql && mql.removeEventListener) mql.removeEventListener('change', updateStandalone);
    };
  }, []);

  const handleInstallApp = async () => {
    const promptEvent = deferredInstallPrompt || window.__deferredInstallPrompt;
    if (!promptEvent) {
      alert("Browser menu (3 dots) me jakar 'Install app' ya 'Add to Home screen' par click karein.");
      return;
    }
    try {
      promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        setInstallSuccessMessage(true);
        setShowInstallBanner(false);
      }
      setDeferredInstallPrompt(null);
      window.__deferredInstallPrompt = null;
    } catch (err) {
      console.error('Install prompt error:', err);
    }
  };

  // 🔗 Handle PWA launch_handler / launchQueue links when app is already open
  useEffect(() => {
    if (typeof window !== 'undefined' && 'launchQueue' in window && typeof window.launchQueue.setConsumer === 'function') {
      try {
        window.launchQueue.setConsumer((launchParams) => {
          if (launchParams && launchParams.targetURL) {
            const dl = parseDeepLinkFromUrl(launchParams.targetURL);
            if (dl) {
              setDeepLinkTarget(dl);
              setView('catalog');
            }
          }
        });
      } catch (_) {}
    }
  }, []);

  useEffect(() => {
    window.history.replaceState({ page: 'catalog' }, '');
    const handlePopState = (e) => {
      if (e.state && e.state.page) {
        setView(e.state.page);
      } else {
        setView('catalog');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleSetView = (newView) => {
    if (isPromoter && newView === 'ledger') newView = 'catalog';
    if (!isPromoter && newView === 'myshop') newView = 'catalog';
    if (newView !== view) {
      window.history.pushState({ page: newView }, '');
      setView(newView);
      if (newView === "offers") logSpyData("Viewed Offers", "Opened Offers & Schemes Tab");
      else if (newView === "ledger") logSpyData("Viewed Ledger", "Opened Ledger Statement Tab");
      else if (newView === "orders") logSpyData("Viewed Orders", "Opened Order Tracking Tab");
      else if (newView === "replacements") logSpyData("Viewed Replacements", "Opened Replacements Tab");
      else if (newView === "cart") logSpyData("Viewed Cart", `Cart review (${totalItems} items, ?${totalAmount.toLocaleString("en-IN")})`);
    }
  };

  // 🛡️ GLOBAL AUTOMATED ERROR TELEMETRY
  useEffect(() => {
    const handleGlobalError = (event) => {
      logAppError(event.error || event.message, 'window.onerror');
    };
    const handleRejection = (event) => {
      logAppError(event.reason, 'window.onunhandledrejection');
    };
    window.addEventListener('error', handleGlobalError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleGlobalError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  // 🎉 ENHANCED AUTOMATIC SCHEME ENROLLMENT & UNLOCK DETECTOR
  const unlockedSchemesRef = useRef(new Set());
  const isInitialMountRef = useRef(true);
  const [celebrationModal, setCelebrationModal] = useState(null);

  const triggerCelebrationModal = (payload) => {
    setCelebrationModal(payload);
    triggerCelebration(payload?.title || "Scheme Unlocked");
  };

  useEffect(() => {
    const currentItems = cart && typeof cart === 'object' && !Array.isArray(cart) ? Object.values(cart) : [];
    if (!user || !schemes || schemes.length === 0) return;

    const getSchemeKey = (s) => String(s.id || (s.target || s.message) + '_' + s.minQty + '_' + s.reward).toLowerCase();

    // Find all schemes currently satisfied by cart items
    const currentlyUnlocked = [];
    schemes.forEach(s => {
      const prog = calculateSchemeProgress(currentItems, s);
      if (prog && prog.isUnlocked) {
        currentlyUnlocked.push(s);
      }
    });

    const currentKeys = new Set(currentlyUnlocked.map(getSchemeKey));

    // Avoid celebrating pre-existing cart items on first startup
    if (isInitialMountRef.current) {
      unlockedSchemesRef.current = currentKeys;
      isInitialMountRef.current = false;
      return;
    }

    // Identify newly unlocked schemes
    const newlyUnlocked = currentlyUnlocked.filter(s => !unlockedSchemesRef.current.has(getSchemeKey(s)));

    if (newlyUnlocked.length > 0) {
      const targetScheme = newlyUnlocked[newlyUnlocked.length - 1];
      const targetStr = String(targetScheme.target || '').toLowerCase();
      const msgStr = String(targetScheme.message || targetScheme.target || "Special Scheme Offer");

      // Resolve product image for celebration card
      let img = null;
      if (typeof CAMPAIGN_HERO_IMAGES === 'object') {
        for (const [k, url] of Object.entries(CAMPAIGN_HERO_IMAGES)) {
          const cleanK = k.replace('boat_', '').replace('velocity_', '');
          if (targetStr.includes(cleanK) || msgStr.toLowerCase().includes(cleanK)) {
            img = url;
            break;
          }
        }
      }

      if (!img && Array.isArray(products) && products.length > 0) {
        const matchingProd = products.find(p => {
          const name = String(getProp(p, 'ProductName')).toLowerCase();
          return targetStr.split(',').some(t => t.trim() && name.includes(t.trim()));
        });
        if (matchingProd) img = getSmartImage(matchingProd);
      }

      // Check net rate info if available
      const matchingCartItem = currentItems.find(item => {
        const name = String(getProp(item, 'ProductName')).toLowerCase();
        return targetStr.split(',').some(t => t.trim() && name.includes(t.trim()));
      });

      let netRateText = "";
      if (matchingCartItem && typeof getProductNetRate === 'function') {
        const netInfo = getProductNetRate(matchingCartItem, schemes);
        if (netInfo && netInfo.netPrice) {
          netRateText = `Net Rate: ₹${netInfo.netPrice}/pc`;
        }
      }

      const rawReward = targetScheme.reward || "Free Gift Reward Unlocked!";
      const displayReward = (/^\d+/.test(rawReward) || /free/i.test(rawReward)) ? rawReward : `1 Free ${rawReward}`;

      const payload = {
        title: targetScheme.message || targetScheme.target || "Special Offer Scheme",
        reward: displayReward,
        target: targetScheme.target || "",
        minQty: targetScheme.minQty || 0,
        img: img || 'https://www.boat-lifestyle.com/cdn/shop/products/Untitled-10_600x.png?v=1618990378',
        netRateText: netRateText
      };

      triggerCelebrationModal(payload);
    }

    unlockedSchemesRef.current = currentKeys;
  }, [cart, schemes, user, products]);


  useEffect(() => {
    try {
      const savedUser = localStorage.getItem("yashDealerSession");
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        if (parsed && parsed.phone && (!parsed.shopName || parsed.shopName === "Unknown")) {
          fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ action: "verifyDealer", phone: parsed.phone }),
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
          }).then(r => r.json()).then(res => {
            if (res && res.success && res.shopName) {
              parsed.shopName = res.shopName;
              localStorage.setItem("yashDealerSession", JSON.stringify(parsed));
              setUser({ ...parsed });
            }
          }).catch(() => {});
        }
        const todayStr = new Date().toISOString().slice(0, 10);
        const sessionKey = `ym_app_open_${todayStr}_${parsed.phone}`;
        if (!sessionStorage.getItem(sessionKey)) {
          sessionStorage.setItem(sessionKey, "true");
          logSpyData("App Opened", `${isStandalone ? "PWA App" : "Web Browser"} | Saved Cart: ${Object.keys(cart || {}).length} items`, parsed);
        }
      }
    } catch (e) {
      console.error("Session restore failed:", e);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("yashDealerCart", JSON.stringify(cart));
  }, [cart]);

  // Fetch real-time schemes globally so all views (Catalog, Cart, Offers) are synchronized
  useEffect(() => {
    fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({ action: "getSchemes" }),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    })
    .then((r) => r.json())
    .then((res) => {
      if (res && res.success && Array.isArray(res.data)) {
        setSchemes(normalizeSchemes(res.data));
      }
    })
    .catch(() => {});
  }, []);

  // Fetch real-time products globally on app startup so Offers, Catalog, and PriceList are immediately populated
  useEffect(() => {
    fetch(API_URL + (API_URL.includes('?') ? '&' : '?') + 't=' + Date.now(), {
      method: 'POST',
      body: JSON.stringify({ action: "getProducts" }),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    })
    .then((r) => r.json())
    .then((res) => {
      if (res && res.success && Array.isArray(res.data)) {
        const liveProducts = res.data.map(p => {
          const copy = Object.assign({}, p);
          const rawPrice = getProp(copy, "DealerPrice") || copy.DealerPrice || copy.rate || copy.price;
          copy.DealerPrice = getNum(rawPrice);
          return copy;
        });
        setProducts(liveProducts);
        try {
          localStorage.setItem("yashDealerProducts", JSON.stringify(liveProducts));
        } catch(e) {}
      }
    })
    .catch(() => {});
  }, []);

  useEffect(() => {
    const checkNotification = () => {
      if (window.Notification) {
        if (Notification.permission === "granted") {
          setIsNotificationGranted(true);
        } else {
          setIsNotificationGranted(false);
        }
      }
    };

    checkNotification();
    window.addEventListener('focus', checkNotification);
    document.addEventListener('visibilitychange', checkNotification);
    return () => {
      window.removeEventListener('focus', checkNotification);
      document.removeEventListener('visibilitychange', checkNotification);
    };
  }, []);

  useEffect(() => {
    if (user) {
      fetch(API_URL + cacheBypass, {
        method: 'POST',
        body: JSON.stringify({ action: "getAnnouncements" }),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
      })
      .then(r => r.json())
      .then(res => {
        let parsedData = [];
        if (res && res.success && Array.isArray(res.data)) {
          parsedData = res.data;
        } else if (res && Array.isArray(res.data)) {
          parsedData = res.data;
        } else if (Array.isArray(res)) {
          parsedData = res;
        }

        if (parsedData.length > 0) {
          setAnnouncements(parsedData);
          setShowNotice(true);
        } else {
          setShowNotice(false);
        }
      }).catch((e) => {
        var defaultMsg = [{
          title: "Welcome to Yash Marketing",
          message: "Naye schemes aur bulk order discount live hain. Kisi bhi inquiry ke liye direct WhatsApp par contact karein."
        }];
        setAnnouncements(defaultMsg);
        setShowNotice(true);
      });
    }
  }, [user]);

  const logSpyData = (eventName, detailsStr, overrideUser) => {
    try {
      const activeUser = overrideUser || user || (() => {
        try {
          const s = localStorage.getItem("yashDealerSession");
          return s ? JSON.parse(s) : null;
        } catch(e) { return null; }
      })();
      const phone = activeUser && activeUser.phone ? String(activeUser.phone).trim() : "Unknown";
      const shopName = activeUser && activeUser.shopName ? String(activeUser.shopName).trim() : "Unknown";
      const details = detailsStr || "";
      fetch(API_URL, {
        method: "POST",
        body: JSON.stringify({
          action: "logEvent",
          phone: phone,
          shopName: shopName,
          event: eventName,
          details: details
        }),
        headers: { "Content-Type": "text/plain;charset=utf-8" }
      }).catch(e => console.log("Silent Log Failed"));
    } catch(e) {}
  };

  const globalProps = { logSpyData, customerMode, isPromoter, triggerCelebrationModal };

  const callAPI = async function(payload) {
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
      });
      return await response.json();
    } catch (e) {
      alert("🚨 NETWORK ERROR: Please check your internet connection.");
      return { success: false, message: e.message || "Network Error" };
    }
  };

  const handleRequestPermission = async () => {
    if (window.OneSignalDeferred) {
      window.OneSignalDeferred.push(async (OneSignal) => {
        try {
          await OneSignal.Notifications.requestPermission();
          if (window.Notification && Notification.permission === 'granted') {
            setIsNotificationGranted(true);
            return;
          }
        } catch (error) {
          console.error("OneSignal permission error:", error);
        }
      });
    }

    if (window.Notification) {
      try {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          setIsNotificationGranted(true);
          return;
        }
      } catch (err) {
        console.error("Notification request error:", err);
      }

      if (Notification.permission === 'denied') {
        alert("⚠️ Notifications browser me Blocked hain!\n\nKripya browser ke address bar me Lock (🔒) icon par click karein aur Notifications ko 'Allow' karke 'CHECK AGAIN' dabayein.");
      } else {
        alert("App use karne ke liye Permission allow karna compulsory hai!");
      }
    } else {
      setIsNotificationGranted(true);
    }
  };

  const handleLogout = () => {
    logSpyData("Dealer Logout", "User logged out manually");
    if (window.OneSignalDeferred) {
      window.OneSignalDeferred.push(async (OneSignal) => {
        try { if (typeof OneSignal.logout === 'function') await OneSignal.logout(); } catch(e) {}
      });
    }
    localStorage.removeItem("yashDealerSession");
    localStorage.removeItem("yashDealerCart");
    localStorage.removeItem("yashOrderRemarks");
    localStorage.removeItem("yashPaymentMode");
    setUser(null);
    setCart({});
    handleSetView("catalog");
  };

  if (!user) {
    return (
      <ErrorBoundary componentName="LoginScreen" lang={lang}>
        <LoginScreen onLogin={(data) => { setUser(data); setView("catalog"); }} deepLinkTarget={deepLinkTarget} callAPI={callAPI} loading={loading} setLoading={setLoading} lang={lang} setLang={handleSetLang} />
      </ErrorBoundary>
    );
  }

  // 📲 MANDATORY INSTALLATION GATE (FOR ANDROID DEALERS)
  const isAndroid = isAndroidDevice();
  const isIOS = isIOSDevice();

  if (isAndroid && !isStandalone && !deepLinkTarget) {
    return (
      <ErrorBoundary componentName="MandatoryAppInstall" lang={lang}>
        <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-slate-950 via-blue-950 to-slate-900 text-white p-5 text-center select-none font-sans">
          <div className="bg-white text-gray-800 p-6 sm:p-8 rounded-3xl shadow-2xl w-full max-w-sm border-t-8 border-blue-600 animate-slide-up relative">
            
            {/* Top Language Switcher */}
            <div className="flex justify-center mb-4">
              <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => handleSetLang(l.code)}
                    className={`text-[10px] font-black px-2.5 py-1 rounded-lg transition-all ${
                      lang === l.code ? 'bg-blue-900 text-white shadow' : 'text-gray-600'
                    }`}
                  >
                    {l.flag} {l.native}
                  </button>
                ))}
              </div>
            </div>

            {/* App Icon / Logo Badge */}
            <div className="relative inline-block mx-auto mb-3">
              <div className="w-20 h-20 rounded-2xl p-1 bg-gradient-to-tr from-blue-600 to-indigo-500 shadow-xl mx-auto flex items-center justify-center overflow-hidden">
                <img src="/icon-192.png" alt="Yash Marketing" className="w-full h-full object-cover rounded-xl" />
              </div>
              <span className="absolute -bottom-1 -right-1 bg-blue-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full border border-white shadow">
                APP
              </span>
            </div>

            <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">
              {lang === 'mr' ? 'ॲप इन्स्टॉल करणे आवश्यक आहे!' : lang === 'hi' ? 'ऐप इनस्टॉल करना जरूरी है!' : 'App Install Karna Compulsory Hai!'}
            </h2>
            <div className="text-[10px] font-bold text-blue-700 bg-blue-50 py-1 px-3 rounded-full inline-block mt-1">
              📱 Yash Marketing Official Portal
            </div>

            <p className="text-xs font-semibold text-gray-600 mt-3 leading-relaxed">
              {lang === 'mr' 
                ? 'यश मार्केटिंग पोर्टल वापरण्यासाठी ॲप आपल्या मोबाईलमध्ये इन्स्टॉल करणे बंधनकारक आहे.'
                : lang === 'hi'
                ? 'यश मार्केटिंग पोर्टल इस्तेमाल करने के लिए ऐप को अपने फोन में इनस्टॉल करना अनिवार्य है।'
                : 'Yash Marketing Portal ka use karne ke liye App ko phone me Install karna compulsory hai.'}
            </p>

            {/* Benefits Box */}
            <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-2xl text-left space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-sm">🚀</span>
                <span className="text-[10px] font-bold text-gray-700">
                  {lang === 'mr' ? 'फोन ॲप ड्रॉवरमधून १-टॅप थेट ओपन' : lang === 'hi' ? 'फोन के ऐप ड्रॉवर से 1-टैप डायरेक्ट ओपन' : 'Phone App Drawer se 1-Tap Direct Open'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm">🔔</span>
                <span className="text-[10px] font-bold text-gray-700">
                  {lang === 'mr' ? 'नवीन ऑफर्स आणि पेमेंट अपडेट्स सूचना' : lang === 'hi' ? 'नए ऑफर्स और पेमेंट अपडेट्स के नोटिफिकेशन्स' : 'Daily Schemes & Payment Alert Notifications'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm">📦</span>
                <span className="text-[10px] font-bold text-gray-700">
                  {lang === 'mr' ? 'टार्गेट प्रगती आणि जलद ऑर्डर बुकिंग' : lang === 'hi' ? 'टारगेट प्रोग्रेस और फास्ट ऑर्डर बुकिंग' : 'Target Progress & Faster Order Booking'}
                </span>
              </div>
            </div>

            {/* Success state if install was triggered */}
            {installSuccessMessage && (
              <div className="mt-4 p-3 bg-green-50 border border-green-300 rounded-2xl text-center animate-slide-up">
                <span className="text-2xl">🎉</span>
                <h4 className="text-xs font-black text-green-900 mt-0.5">App Download / Install Shuru!</h4>
                <p className="text-[10px] text-green-800 font-medium mt-1">
                  Ab Chrome browser band karein aur apne Phone ke <strong>App Drawer / Home Screen</strong> se <strong>"Yash Marketing"</strong> app kholein.
                </p>
              </div>
            )}

            {/* 3-Step Manual Guide if prompt not fired */}
            {!deferredInstallPrompt && !window.__deferredInstallPrompt && !installSuccessMessage && (
              <div className="mt-4 p-3 bg-amber-50 border border-amber-300 rounded-2xl text-left">
                <p className="text-[10px] font-bold text-amber-900">
                  💡 <strong>Direct Install Karne Ka Tareeqa:</strong>
                </p>
                <ol className="text-[10px] text-amber-900 list-decimal ml-4 mt-1 space-y-0.5 font-medium">
                  <li>Chrome browser me upar daayi taraf <strong>3 dots (⋮)</strong> dabayein.</li>
                  <li>Menu me <strong>"Install app"</strong> ya <strong>"Add to Home screen"</strong> chunein.</li>
                  <li>Install hote hi Phone ke <strong>App Drawer</strong> se open karein.</li>
                </ol>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2 mt-5">
              <button
                type="button"
                onClick={handleInstallApp}
                className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-800 text-white font-black text-sm py-3.5 rounded-xl shadow-lg shadow-blue-500/30 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <span>📲</span>
                <span>INSTALL YASH MARKETING APP</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const currentStandalone = checkIsStandalone();
                  if (currentStandalone) {
                    setIsStandalone(true);
                  } else {
                    alert("⚠️ Aap abhi Chrome Browser me hain!\n\nKripya pehle upar 'INSTALL' button dabakar app install karein, fir apne Phone ke App Drawer (Home Screen) me se 'Yash Marketing' app icon kholkar access karein.");
                  }
                }}
                className="w-full bg-blue-50 text-blue-900 border border-blue-200 font-bold text-xs py-2.5 rounded-xl hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5"
              >
                <span>🔄</span>
                <span>MAINE INSTALL KAR LIYA / OPEN IN APP</span>
              </button>

              <button 
                type="button"
                onClick={handleLogout} 
                className="w-full bg-gray-100 text-gray-500 font-bold text-xs py-2 rounded-xl hover:bg-gray-200 transition-colors"
              >
                Logout Account
              </button>
            </div>

          </div>
        </div>
      </ErrorBoundary>
    );
  }

  if (!isNotificationGranted) {
    const isDenied = window.Notification && Notification.permission === "denied";

    return (
      <ErrorBoundary componentName="NotificationPermission" lang={lang}>
        <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-6 text-center select-none font-sans">
        <div className="bg-white text-gray-800 p-8 rounded-3xl shadow-2xl w-full max-w-sm border-t-8 border-red-600 animate-slide-up">
          <span className="text-5xl animate-bounce inline-block">🔔</span>
          <h2 className="text-xl font-black text-gray-900 mt-4 uppercase tracking-tight">Permission Required!</h2>
          <p className="text-xs font-semibold text-gray-500 mt-4 leading-relaxed bg-gray-50 p-4 rounded-xl border border-gray-100">
            Yash Marketing Portal ka use karne ke liye Push Notification allow karna compulsory hai. Isse aapko naye schemes, payments aur order updates instantly mobile screen par milenge.
          </p>

          {isDenied && (
            <div className="mt-4 p-3 bg-amber-50 border border-amber-300 rounded-xl text-left">
              <p className="text-[11px] font-bold text-amber-900">
                ⚠️ <strong>Browser me permission Blocked hai:</strong>
              </p>
              <ol className="text-[10px] text-amber-800 list-decimal ml-4 mt-1 space-y-0.5 font-medium">
                <li>Browser ke address bar me Lock (🔒) icon dabayein.</li>
                <li>Notifications ko <strong>Allow</strong> karein.</li>
                <li>Neeche <strong>Check Again</strong> button dabayein.</li>
              </ol>
            </div>
          )}

          <div className="space-y-2 mt-6">
            <button 
              onClick={handleRequestPermission} 
              className="w-full bg-red-600 text-white font-black text-sm py-4 rounded-xl shadow-lg active:scale-95"
            >
              {isDenied ? "🔄 CHECK AGAIN" : "ENABLE NOTIFICATIONS NOW"}
            </button>
            <button 
              onClick={handleLogout} 
              className="w-full bg-gray-100 text-gray-600 font-bold text-xs py-2.5 rounded-xl hover:bg-gray-200 transition-colors"
            >
              Logout Account
            </button>
          </div>
        </div>
      </div>
      </ErrorBoundary>
    );
  }

  const cartItems = cart && typeof cart === 'object' && !Array.isArray(cart) ? Object.values(cart) : [];
  const totalItems = cartItems.reduce((a, b) => a + (getNum(b.qty) || 0), 0);
  
  const totalAmount = cartItems.reduce((a, b) => {
    const itemPrice = getDisplayPrice(b, isPromoter);
    return a + (itemPrice * (getNum(b.qty) || 0));
  }, 0) - (function(){
    let nQty = 0, pQty = 0, nPrice = 0, pPrice = 0;
    cartItems.forEach(i => {
      let n = String(getProp(i, "ProductName")).toLowerCase().trim();
      let qty = getNum(i.qty) || 0;
      if (n === "velocity neckband wave") { nQty += qty; nPrice = getNum(getProp(i, "DealerPrice")); }
      if (n === "velocity airpods tws pods") { pQty += qty; pPrice = getNum(getProp(i, "DealerPrice")); }
    });
    let combos = Math.min(nQty, pQty);
    let stPrice = nPrice + pPrice;
    return (!isPromoter && combos > 0 && stPrice > 400) ? (stPrice - 400) * combos : 0;
  })();

  return (
    <div className="max-w-md mx-auto bg-gray-100 min-h-screen relative pb-[80px] shadow-xl">
      {/* 🌐 PROMINENT TOP LANGUAGE BAR (ONLY 1 SINGLE CLEAN BAR ON SCREEN) */}
      <LanguageBar currentLang={lang} onSelectLang={handleSetLang} />

      {/* 🍎 IPHONE GUIDANCE BANNER (NON-BLOCKING) */}
      {isIOS && !isStandalone && showIOSBanner && !customerMode && (
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white px-3 py-2 flex items-center justify-between text-xs border-b border-blue-800 shadow-sm relative z-50 animate-slide-up">
          <div className="flex items-center gap-2">
            <span className="text-base">🍎</span>
            <div className="text-[11px] leading-tight">
              <strong className="text-amber-300">iPhone Tip: </strong>
              <span>Safari ke neeche <strong>⬆️ Share</strong> dabakar <strong>"Add to Home Screen"</strong> karein.</span>
            </div>
          </div>
          <button onClick={() => setShowIOSBanner(false)} className="text-gray-400 hover:text-white font-bold text-xs p-1 ml-2">
            ✕
          </button>
        </div>
      )}

      {/* 📲 ONE-TAP INSTALL APP BANNER (Visible whenever running in browser instead of installed PWA, including PDF deep-links) */}
      {showInstallBanner && !isStandalone && !isIOS && !customerMode && (
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white px-3 py-2 flex items-center justify-between shadow-md relative z-50 border-b border-orange-400 animate-slide-up">
          <div className="flex items-center gap-2">
            <span className="text-xl">📲</span>
            <div>
              <div className="text-[11px] font-black leading-tight">Yash Marketing App Install Karein</div>
              <div className="text-[9px] text-amber-100">App drawer me as a real app add karein</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={handleInstallApp} className="bg-white text-orange-700 font-black text-[10px] px-2.5 py-1.5 rounded-lg shadow active:scale-95">
              INSTALL
            </button>
            <button onClick={() => setShowInstallBanner(false)} className="text-amber-200 hover:text-white font-bold text-xs p-1">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Sticky Main Header */}
      <div className="bg-blue-900 text-white p-3.5 sticky top-0 z-40 flex justify-between items-center shadow-md">
        <div>
          <h1 className="font-extrabold text-sm flex items-center gap-1.5 select-none">
            <img src={LOGO_URL} className="w-6 h-6 rounded-full border border-blue-400" alt="Logo" />
            {t('app_title', lang)} <span className="text-[8px] bg-blue-800 text-blue-200 px-1 rounded font-normal select-none">v6.4</span>
          </h1>
          <p className="text-[9px] text-blue-200 font-bold uppercase mt-0.5 truncate max-w-[120px]">{user.shopName}</p>
        </div>
        
        <div className="flex gap-1.5 items-center">
          <button 
            onClick={() => handleSetView(view === 'pricelist' ? 'catalog' : 'pricelist')}
            className={`text-[10px] font-black px-2.5 py-2 rounded-lg transition-colors shadow-sm flex items-center gap-1 ${view === 'pricelist' ? 'bg-amber-400 text-blue-950 font-black' : 'bg-blue-800 text-blue-100 hover:bg-blue-700'}`}
            title="View Price List"
          >
            <span>📋</span> {t('price_list', lang) || 'Price List'}
          </button>

          {isPromoter ? (
            <span className="text-[10px] font-black px-2.5 py-2 rounded-lg bg-amber-400 text-slate-950 shadow-sm">
              🎯 PROMOTER
            </span>
          ) : (
            <button onClick={() => {
              const m = !customerMode;
              setCustomerMode(m);
              if (m && (view === "ledger" || view === "orders" || view === "replacements" || view === "pricelist")) handleSetView("catalog");
              logSpyData(m ? "Enabled Customer Mode" : "Disabled Customer Mode");
            }} className={`text-[10px] font-black px-2.5 py-2 rounded-lg transition-colors shadow-sm ${customerMode ? 'bg-green-600 text-white' : 'bg-blue-800 text-blue-100'}`}>
              {customerMode ? `👥 ${t('customer_mode', lang)}` : `💼 ${t('dealer_mode', lang)}`}
            </button>
          )}
          
          <button onClick={handleLogout} className="text-white text-[10px] font-bold bg-red-600 px-2 py-2 rounded-lg shadow-sm">
            {t('logout', lang)}
          </button>
        </div>
      </div>

      {/* 🛡️ ISOLATED VIEW ROUTING: IF ONE SECTION FAILS, THE REST OF THE APP STAYS 100% OPERATIONAL */}
      <div className="relative">
        {view === "catalog" ? (
          <ErrorBoundary componentName="Catalog" lang={lang} onReset={() => handleSetView("catalog")}>
            <Catalog user={user} callAPI={callAPI} cart={cart} setCart={setCart} products={products} setProducts={setProducts} setView={handleSetView} globalProps={globalProps} schemes={schemes} lang={lang} setLang={handleSetLang} targetStats={targetStats} deepLinkTarget={deepLinkTarget} clearDeepLink={() => setDeepLinkTarget(null)} />
          </ErrorBoundary>
        ) : view === "pricelist" ? (
          <ErrorBoundary componentName="PriceList" lang={lang} onReset={() => handleSetView("catalog")}>
            <PriceList 
              products={products} 
              cart={cart} 
              setCart={setCart} 
              setView={handleSetView} 
              user={user} 
              globalProps={globalProps} 
              schemes={schemes} 
              lang={lang} 
            />
          </ErrorBoundary>
        ) : view === "cart" ? (
          <ErrorBoundary componentName="Cart" lang={lang} onReset={() => handleSetView("catalog")}>
            <Cart user={user} cart={cart} setCart={setCart} setView={handleSetView} callAPI={callAPI} globalProps={globalProps} schemes={schemes} lang={lang} targetStats={targetStats} />
          </ErrorBoundary>
        ) : view === "offers" ? (
          <ErrorBoundary componentName="Offers" lang={lang} onReset={() => handleSetView("catalog")}>
            <OffersView user={user} products={products} setProducts={setProducts} cart={cart} setCart={setCart} setView={handleSetView} schemes={schemes} globalProps={globalProps} lang={lang} />
          </ErrorBoundary>
        ) : view === "myshop" && isPromoter ? (
          <ErrorBoundary componentName="MyShop" lang={lang} onReset={() => handleSetView("catalog")}>
            <MyShop user={user} products={products} setView={handleSetView} lang={lang} />
          </ErrorBoundary>
        ) : view === "ledger" && !isPromoter ? (
          <ErrorBoundary componentName="Ledger" lang={lang} onReset={() => handleSetView("catalog")}>
            <LedgerView user={user} callAPI={callAPI} globalProps={globalProps} lang={lang} />
          </ErrorBoundary>
        ) : view === "replacements" ? (
          <ErrorBoundary componentName="Replacements" lang={lang} onReset={() => handleSetView("catalog")}>
            <ReplacementsView user={user} callAPI={callAPI} globalProps={globalProps} products={products} lang={lang} />
          </ErrorBoundary>
        ) : (
          <ErrorBoundary componentName="OrdersHistory" lang={lang} onReset={() => handleSetView("catalog")}>
            <OrdersHistoryView user={user} callAPI={callAPI} globalProps={globalProps} lang={lang} />
          </ErrorBoundary>
        )}
      </div>

      {/* 🏆 ENHANCED SCHEME UNLOCKED & ENROLLED CELEBRATION MODAL */}
      {celebrationModal && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          {/* Backdrop click to dismiss */}
          <div className="absolute inset-0" onClick={() => setCelebrationModal(null)}></div>

          {/* Celebration Card */}
          <div className="relative bg-white w-full max-w-sm rounded-3xl p-5 shadow-2xl border-2 border-amber-400 text-center flex flex-col items-center gap-3 z-10 overflow-hidden animate-slide-up">
            
            {/* Ambient Corner Glows */}
            <div className="absolute -top-12 -right-12 w-28 h-28 bg-gradient-to-br from-amber-400 to-yellow-300 rounded-full opacity-30 blur-lg pointer-events-none"></div>
            <div className="absolute -bottom-12 -left-12 w-28 h-28 bg-gradient-to-tr from-emerald-400 to-green-300 rounded-full opacity-30 blur-lg pointer-events-none"></div>

            {/* Close Button Top-Right */}
            <button 
              onClick={() => setCelebrationModal(null)}
              className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 font-black text-xs flex items-center justify-center border border-gray-200 z-20"
            >
              ✕
            </button>

            {/* Bouncing Trophy Badge */}
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-400 via-yellow-400 to-amber-500 flex items-center justify-center text-3xl shadow-lg border-2 border-white -mt-2 animate-bounce">
              🏆
            </div>

            {/* Scheme Unlocked Header */}
            <div className="px-1">
              <span className="inline-block bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black text-[10px] uppercase tracking-widest px-3 py-1 rounded-full shadow-xs mb-1.5">
                🎉 SCHEME UNLOCKED & ENROLLED!
              </span>
              <h3 className="font-black text-gray-950 text-base leading-tight">
                {celebrationModal.title}
              </h3>
              <p className="text-[11px] font-bold text-gray-500 mt-1">
                {lang === 'mr' ? 'अभिनंदन! तुम्ही या योजनेसाठी पात्र झाला आहात!' : lang === 'hi' ? 'बधाई हो! आप इस स्कीम में शामिल हो गए हैं!' : 'Congratulations! You are enrolled in this scheme!'}
              </p>
            </div>

            {/* Product & Reward Summary Pill */}
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-200/80 flex items-center gap-3 text-left shadow-inner">
              <div className="w-16 h-16 bg-white rounded-xl border border-gray-200 shrink-0 p-1 flex items-center justify-center shadow-xs overflow-hidden">
                <img 
                  src={celebrationModal.img || 'https://www.boat-lifestyle.com/cdn/shop/products/Untitled-10_600x.png?v=1618990378'} 
                  alt={celebrationModal.title}
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    e.target.src = 'https://www.boat-lifestyle.com/cdn/shop/products/Untitled-10_600x.png?v=1618990378';
                  }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[9px] font-black uppercase text-amber-700 tracking-wider">
                  🎁 UNLOCKED SCHEME REWARD:
                </div>
                <div className="font-black text-xs text-gray-900 leading-snug truncate mt-0.5">
                  {celebrationModal.reward}
                </div>
                {celebrationModal.netRateText && (
                  <div className="text-[10px] font-black text-emerald-700 mt-0.5">
                    💰 {celebrationModal.netRateText}
                  </div>
                )}
                <div className="mt-1 inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[9px] font-extrabold px-2 py-0.5 rounded-md border border-emerald-300">
                  <span>✅</span>
                  <span>Applied to Your Order</span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="w-full flex flex-col gap-2 mt-1">
              <button 
                onClick={() => setCelebrationModal(null)}
                className="w-full bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs py-3 rounded-2xl shadow-md active:scale-98 transition-all flex items-center justify-center gap-1.5"
              >
                <span>🎉</span>
                <span>{lang === 'hi' ? 'शानदार! खरीदारी जारी रखें' : lang === 'mr' ? 'छान! खरेदी सुरू ठेवा' : 'AWESOME! KEEP SHOPPING'}</span>
              </button>

              <button 
                onClick={() => {
                  setCelebrationModal(null);
                  handleSetView('cart');
                }}
                className="w-full bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 font-extrabold text-xs py-2.5 rounded-2xl active:scale-98 transition-all flex items-center justify-center gap-1"
              >
                <span>🛒</span>
                <span>{lang === 'hi' ? 'कार्ट और स्कीम रिवॉर्ड्स देखें ›' : 'VIEW CART & REWARDS ›'}</span>
              </button>
            </div>

          </div>
        </div>
      )}

      <ContactFABs 
        view={view} 
        onWhatsAppClick={() => logSpyData("Contact Support (WhatsApp)", "Clicked WhatsApp Floating Button")} 
        onCallClick={() => logSpyData("Contact Support (Call)", "Clicked Phone Call Floating Button")} 
      />
      <BottomNav view={view} setView={handleSetView} totalItems={totalItems} customerMode={customerMode} isPromoter={isPromoter} lang={lang} />

      {(view === "catalog" || view === "offers") && totalItems > 0 && !customerMode && (
        <div className="fixed bottom-[80px] left-4 right-4 max-w-md mx-auto bg-green-600 text-white rounded-2xl shadow-2xl p-4 flex justify-between items-center z-30 opacity-95">
          <div>
            <div className="text-[10px] uppercase font-black opacity-80">{totalItems} {t('total_qty', lang)}</div>
            <div className="font-black text-lg leading-none">₹{totalAmount.toLocaleString('en-IN')}</div>
          </div>
          <button onClick={() => handleSetView("cart")} className="bg-white text-green-700 font-black px-6 py-2 rounded-xl shadow-md active:scale-95">
            {t('view_cart', lang)}
          </button>
        </div>
      )}

      {user && showNotice && announcements.length > 0 && (
        <div className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-6 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm border-t-8 border-amber-600 shadow-2xl relative text-center animate-slide-up">
            <span className="text-4xl">🔔</span>
            <h2 className="text-xl font-black text-gray-900 mt-3">{announcements[0].title}</h2>
            <p className="text-sm font-semibold text-gray-600 mt-4 leading-relaxed bg-gray-50 p-4 rounded-2xl border border-gray-100">{announcements[0].message}</p>
            <button onClick={() => setShowNotice(false)} className="w-full bg-amber-600 text-white font-black text-md py-3.5 rounded-xl mt-6 shadow-lg active:scale-95">GOT IT, THANKYOU!</button>
          </div>
        </div>
      )}
          </div>
  );
}


export default function App() {
  return (
    <ErrorBoundary componentName="RootAppShell">
      <MainApp />
    </ErrorBoundary>
  );
}
