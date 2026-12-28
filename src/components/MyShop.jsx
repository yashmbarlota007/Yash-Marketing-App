import React, { useState, useEffect, useMemo } from 'react';
import { PROMOTER_API_URL, getNum, getProp, getSmartImage, getDisplayPrice } from '../utils/helpers';

/**
 * Promoter-only My Shop dashboard: office-taken stock (batches),
 * shop stock audit, Cash/UPI/Pending payment hisab, and quick warehouse ordering.
 */
export function MyShop({ user = {}, products = [], setView, lang = 'en' }) {
  const promoterName = String(user.promoterName || user.shopName || '').trim();
  const [subTab, setSubTab] = useState('stock');
  const [period, setPeriod] = useState('today');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [batches, setBatches] = useState([]);
  const [sales, setSales] = useState([]);
  const [shops, setShops] = useState([]);
  const [dpsRecords, setDpsRecords] = useState([]);
  const [dpsLoading, setDpsLoading] = useState(false);
  const [showAllShopsAudit, setShowAllShopsAudit] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [activeShopName, setActiveShopName] = useState(() => {
    try { return localStorage.getItem('yashPromoterActiveShop') || user.assignedShop || user.shopName || ''; }
    catch (_) { return user.assignedShop || user.shopName || ''; }
  });
  const [showShopPicker, setShowShopPicker] = useState(false);
  const [shopSearch, setShopSearch] = useState('');

  const [saleModalBatch, setSaleModalBatch] = useState(null);
  const [saleQty, setSaleQty] = useState(1);
  const [saleRate, setSaleRate] = useState('');
  const [salePayMode, setSalePayMode] = useState('Cash');
  const [saleCashAmt, setSaleCashAmt] = useState('');
  const [saleUpiAmt, setSaleUpiAmt] = useState('');
  const [saleNotes, setSaleNotes] = useState('');
  const [submittingSale, setSubmittingSale] = useState(false);

  const [auditRecord, setAuditRecord] = useState(null);
  const [auditInShopQty, setAuditInShopQty] = useState(0);
  const [auditNotes, setAuditNotes] = useState('');
  const [submittingAudit, setSubmittingAudit] = useState(false);

  const productLookup = useMemo(() => {
    const byCode = {};
    (Array.isArray(products) ? products : []).forEach((p) => {
      const code = String(getProp(p, 'ItemCode') || '').trim().toUpperCase();
      if (code) byCode[code] = p;
    });
    return byCode;
  }, [products]);

  const callPromoterApi = async (action, payload = {}) => {
    const res = await fetch(PROMOTER_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...payload })
    });
    const data = await res.json();
    if (!data || data.success === false) throw new Error((data && (data.error || data.message)) || 'API failed');
    return data;
  };

  const loadDashboard = async (selectedPeriod = period) => {
    setLoading(true); setErrorMsg('');
    try {
      const data = await callPromoterApi('getPromoterDashboard', { promoterName, period: selectedPeriod, isManager: false });
      setBatches(Array.isArray(data.batches) ? data.batches : []);
      setSales(Array.isArray(data.sales) ? data.sales : []);
      setShops(Array.isArray(data.shops) ? data.shops : []);
    } catch (err) { setErrorMsg(err.message || 'Promoter data load nahi ho paya.'); }
    finally { setLoading(false); }
  };

  const loadShopAudit = async () => {
    setDpsLoading(true);
    try {
      const data = await callPromoterApi('getDealerPromoterStock', {});
      setDpsRecords(Array.isArray(data.records) ? data.records : []);
    } catch (_) { setDpsRecords([]); }
    finally { setDpsLoading(false); }
  };

  useEffect(() => { loadDashboard(period); }, [period, promoterName]);
  useEffect(() => { if (subTab === 'shopStock') loadShopAudit(); }, [subTab]);

  const selectShop = (name) => {
    const clean = String(name || '').trim();
    setActiveShopName(clean);
    try { localStorage.setItem('yashPromoterActiveShop', clean); } catch (_) {}
    setShowShopPicker(false);
  };

  const openBatches = batches.filter((b) => String(b.status || '').toUpperCase() === 'OPEN' || getNum(b.remainingQty) > 0);
  const totalInHandQty = batches.reduce((a, b) => a + getNum(b.remainingQty), 0);
  const totalIssuedQty = batches.reduce((a, b) => a + getNum(b.issuedQty), 0);
  const totalSoldQty = batches.reduce((a, b) => a + getNum(b.soldQty), 0);
  const totalReturnedQty = batches.reduce((a, b) => a + getNum(b.returnedQty), 0);
  const totalSaleValue = sales.reduce((a, s) => a + getNum(s.totalAmt), 0);
  const totalCashAmt = sales.reduce((a, s) => a + getNum(s.cashAmt), 0);
  const totalUpiAmt = sales.reduce((a, s) => a + getNum(s.upiAmt), 0);
  const totalPendingAmt = sales.reduce((a, s) => a + getNum(s.creditAmt), 0);

  const getBatchMop = (batch) => {
    const matched = productLookup[String(batch.itemCode || '').trim().toUpperCase()];
    const mop = matched ? getDisplayPrice(matched, true) : 0;
    return mop > 0 ? mop : getNum(batch.rate);
  };

  const openSaleModal = (batch) => {
    const mop = getBatchMop(batch);
    setSaleModalBatch(batch); setSaleQty(1); setSaleRate(String(mop > 0 ? mop : ''));
    setSalePayMode('Cash'); setSaleCashAmt(''); setSaleUpiAmt(''); setSaleNotes('');
  };

  const submitBatchSale = async () => {
    if (!saleModalBatch) return;
    const qtyNum = Math.max(1, parseInt(saleQty, 10) || 1);
    const maxQ = getNum(saleModalBatch.remainingQty);
    if (qtyNum > maxQ) return alert('Sirf ' + maxQ + ' pcs haath me bache hain.');
    const rateNum = getNum(saleRate);
    if (rateNum <= 0) return alert('Valid Selling Price (MOP) daalein.');
    const total = qtyNum * rateNum;
    let cash = 0, upi = 0, credit = 0;
    if (salePayMode === 'Cash') cash = total;
    else if (salePayMode === 'UPI') upi = total;
    else if (salePayMode === 'Credit') credit = total;
    else {
      cash = getNum(saleCashAmt); upi = getNum(saleUpiAmt);
      if (cash + upi > total) return alert('Cash + UPI total amount se zyada nahi ho sakta.');
      credit = Math.max(0, total - (cash + upi));
    }
    setSubmittingSale(true);
    try {
      await callPromoterApi('recordPromoterCartSale', {
        promoterName, customerName: activeShopName || promoterName, phone: user.phone || '',
        paymentMode: salePayMode, cashAmt: cash, upiAmt: upi, creditAmt: credit, notes: saleNotes,
        items: [{ batchId: saleModalBatch.batchId, qty: qtyNum, rate: rateNum, productName: saleModalBatch.productName, itemCode: saleModalBatch.itemCode }]
      });
      setSaleModalBatch(null); await loadDashboard(period); alert('✅ Sale & Payment entry save ho gayi!');
    } catch (err) { alert('❌ Sale save fail: ' + err.message); }
    finally { setSubmittingSale(false); }
  };

  const submitShopAudit = async () => {
    if (!auditRecord) return;
    const maxG = getNum(auditRecord.qtyGiven);
    const inShop = Math.max(0, Math.min(maxG, parseInt(auditInShopQty, 10) || 0));
    setSubmittingAudit(true);
    try {
      const res = await callPromoterApi('updateDealerPromoterStockAudit', {
        recordId: auditRecord.recordId, qtyInShop: inShop, checkedBy: promoterName || 'Promoter', notes: auditNotes
      });
      setAuditRecord(null); await loadShopAudit();
      alert('✅ Shop Stock updated! Shop Me: ' + res.qtyInShop + ' | Customer Bika: ' + res.qtySoldToCustomer);
    } catch (err) { alert('❌ Update failed: ' + err.message); }
    finally { setSubmittingAudit(false); }
  };

  const filteredBatches = batches.filter((b) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return String(b.productName || '').toLowerCase().includes(q) || String(b.brand || '').toLowerCase().includes(q) || String(b.itemCode || '').toLowerCase().includes(q);
  });

  const filteredDps = dpsRecords.filter((r) => {
    if (!showAllShopsAudit && activeShopName) {
      const sN = activeShopName.toLowerCase(), rS = String(r.shopName || '').toLowerCase();
      if (rS && !rS.includes(sN) && !sN.includes(rS)) return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return String(r.productName || '').toLowerCase().includes(q) || String(r.shopName || '').toLowerCase().includes(q);
  });

  const filteredShops = shops.filter((s) => !shopSearch.trim() || String(s.name || '').toLowerCase().includes(shopSearch.toLowerCase()));

  return (
    <div className="max-w-md mx-auto p-3.5 pb-28 space-y-3.5 font-sans">
      <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900 text-white rounded-3xl p-4 shadow-xl border border-blue-800">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 bg-amber-400 text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
              🏪 {lang === 'hi' ? 'प्रमोटर - मेरी दुकान' : lang === 'mr' ? 'प्रमोटर - माझे दुकान' : 'PROMOTER MY SHOP'}
            </span>
            <h2 className="text-base font-black mt-1.5 truncate">{activeShopName || promoterName || 'Select Your Shop'}</h2>
            <p className="text-[11px] text-blue-200 font-bold">👤 {promoterName || 'Promoter'} {user.empId ? `• ${user.empId}` : ''}</p>
          </div>
          <button onClick={() => setShowShopPicker(true)} className="shrink-0 bg-white/15 hover:bg-white/25 text-white text-[10px] font-black px-2.5 py-1.5 rounded-xl border border-white/20">🔄 Shop Badlein</button>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button onClick={() => setView('catalog')} className="bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs py-2.5 px-3 rounded-xl shadow-md flex items-center justify-center gap-1.5 active:scale-95">📦 Warehouse Order Dalein</button>
          <button onClick={() => loadDashboard(period)} className="bg-white/10 hover:bg-white/20 text-white font-black text-xs py-2.5 px-3 rounded-xl border border-white/15 flex items-center justify-center gap-1.5 active:scale-95">🔄 Refresh Hisab</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-[10px] font-black uppercase text-slate-400">Office Se Liya Stock</div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-black text-blue-950">{totalInHandQty} pcs</span>
            <span className="text-[10px] font-bold text-slate-500">haath me</span>
          </div>
          <div className="text-[10px] font-bold text-slate-500 mt-1">Issued: {totalIssuedQty} • Sold: {totalSoldQty} {totalReturnedQty > 0 ? `• Ret: ${totalReturnedQty}` : ''}</div>
        </div>
        <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-[10px] font-black uppercase text-slate-400">Payment ({period.toUpperCase()})</div>
          <div className="text-xl font-black text-emerald-700 mt-1">₹{Math.round(totalSaleValue).toLocaleString('en-IN')}</div>
          <div className="text-[10px] font-bold text-slate-500 mt-1 truncate">Cash: ₹{Math.round(totalCashAmt)} • UPI: ₹{Math.round(totalUpiAmt)}</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 bg-gray-100 p-1 rounded-2xl border border-gray-200">
        <button onClick={() => setSubTab('stock')} className={`py-2 rounded-xl text-[11px] font-black transition-all ${subTab === 'stock' ? 'bg-blue-900 text-white shadow-sm' : 'text-gray-600'}`}>📦 Mera Stock ({openBatches.length})</button>
        <button onClick={() => setSubTab('shopStock')} className={`py-2 rounded-xl text-[11px] font-black transition-all ${subTab === 'shopStock' ? 'bg-blue-900 text-white shadow-sm' : 'text-gray-600'}`}>🏪 Shop Audit</button>
        <button onClick={() => setSubTab('hisab')} className={`py-2 rounded-xl text-[11px] font-black transition-all ${subTab === 'hisab' ? 'bg-blue-900 text-white shadow-sm' : 'text-gray-600'}`}>💰 Payment ({sales.length})</button>
      </div>

      <div className="flex gap-2 items-center">
        <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search item, brand or shop..." className="flex-1 bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:border-blue-400" />
        {subTab !== 'shopStock' && (
          <select value={period} onChange={(e) => setPeriod(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-black text-blue-900 outline-none">
            <option value="today">Today</option><option value="week">7 Days</option><option value="month">Month</option><option value="all">All</option>
          </select>
        )}
      </div>

      {errorMsg && <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-2xl p-3 text-xs font-bold">⚠️ {errorMsg}</div>}

      {subTab === 'stock' && (
        <div className="space-y-2.5">
          {loading ? <div className="bg-white rounded-2xl p-8 text-center text-xs font-bold text-gray-400 border">Loading Office Stock...</div>
          : filteredBatches.length === 0 ? <div className="bg-white rounded-2xl p-8 text-center text-xs font-bold text-gray-500 border">Abhi office se liya hua koi stock batch nahi mila.</div>
          : filteredBatches.map((b) => {
            const rem = getNum(b.remainingQty), mopRate = getBatchMop(b);
            const prodObj = productLookup[String(b.itemCode || '').trim().toUpperCase()];
            const img = prodObj ? getSmartImage(prodObj) : null;
            return (
              <div key={b.batchId} className="bg-white rounded-2xl p-3.5 border border-gray-200 shadow-xs space-y-2">
                <div className="flex items-start gap-3">
                  {img ? <img src={img} alt={b.productName} className="w-12 h-12 rounded-xl object-contain bg-gray-50 border p-1 shrink-0" /> : <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center font-black text-lg shrink-0">📦</div>}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">{b.brand || b.itemCode}</span>
                      <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${rem > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}`}>{rem > 0 ? `Haath Me: ${rem} pcs` : 'SETTLED'}</span>
                    </div>
                    <h4 className="font-black text-xs text-gray-900 mt-1 leading-snug">{b.productName}</h4>
                    <div className="text-[10px] text-gray-500 font-bold mt-0.5">📅 {b.date} • Issued By: {b.issuedBy || 'Office'} • MOP: {mopRate > 0 ? `₹${mopRate.toLocaleString('en-IN')}` : 'Not Set'}</div>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-center bg-slate-50 p-2 rounded-xl border border-slate-100 text-[10px]">
                  <div><div className="text-gray-400 font-bold">Liya</div><div className="font-black text-gray-900">{b.issuedQty}</div></div>
                  <div><div className="text-gray-400 font-bold">Bika</div><div className="font-black text-emerald-700">{b.soldQty}</div></div>
                  <div><div className="text-gray-400 font-bold">Return</div><div className="font-black text-blue-700">{b.returnedQty}</div></div>
                  <div><div className="text-gray-400 font-bold">Bacha</div><div className="font-black text-amber-700">{rem}</div></div>
                </div>
                <div className="flex items-center justify-between text-[10px] font-bold text-gray-600 pt-0.5">
                  <span>Cash: ₹{getNum(b.cashAmt)} • UPI: ₹{getNum(b.upiAmt)} • Baaki: ₹{getNum(b.pendingAmt)}</span>
                  {rem > 0 && <button onClick={() => openSaleModal(b)} className="bg-blue-900 hover:bg-blue-800 text-white font-black text-[10px] px-3 py-1.5 rounded-lg shadow-xs active:scale-95">+ Record Sale</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'shopStock' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-black text-gray-600">{showAllShopsAudit ? 'All Shops Records' : `Shop: ${activeShopName || 'All'}`}</span>
            <button onClick={() => setShowAllShopsAudit(!showAllShopsAudit)} className="text-[10px] font-black text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">{showAllShopsAudit ? 'Sirf Meri Shop Dikhao' : 'Sabhi Shops Dikhao'}</button>
          </div>
          {dpsLoading ? <div className="bg-white rounded-2xl p-8 text-center text-xs font-bold text-gray-400 border">Loading Shop Stock...</div>
          : filteredDps.length === 0 ? <div className="bg-white rounded-2xl p-8 text-center text-xs font-bold text-gray-500 border">Is shop ka koi promoter stock audit record nahi mila.</div>
          : filteredDps.map((r) => (
            <div key={r.recordId} className="bg-white rounded-2xl p-3.5 border border-gray-200 shadow-xs space-y-2">
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-black text-blue-800 uppercase truncate">🏪 {r.shopName}</div>
                  <h4 className="font-black text-xs text-gray-900 mt-0.5">{r.productName}</h4>
                  <div className="text-[10px] text-gray-500 font-bold">Date: {r.dateGiven} • {r.promoterName}</div>
                </div>
                <button onClick={() => { setAuditRecord(r); setAuditInShopQty(getNum(r.qtyInShop)); setAuditNotes(''); }} className="shrink-0 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[10px] font-black px-2.5 py-1.5 rounded-lg">✏️ Update</button>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center bg-slate-50 p-2 rounded-xl text-[10px]">
                <div><div className="text-gray-400 font-bold">Diya</div><div className="font-black text-gray-900">{r.qtyGiven}</div></div>
                <div><div className="text-gray-400 font-bold">Shop Me</div><div className="font-black text-blue-700">{r.qtyInShop}</div></div>
                <div><div className="text-gray-400 font-bold">Customer Bika</div><div className="font-black text-emerald-700">{r.qtySoldToCustomer}</div></div>
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'hisab' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-2.5"><div className="text-[9px] font-black text-emerald-700 uppercase">Cash</div><div className="font-black text-sm text-emerald-900 mt-0.5">₹{Math.round(totalCashAmt).toLocaleString('en-IN')}</div></div>
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-2.5"><div className="text-[9px] font-black text-blue-700 uppercase">UPI</div><div className="font-black text-sm text-blue-900 mt-0.5">₹{Math.round(totalUpiAmt).toLocaleString('en-IN')}</div></div>
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5"><div className="text-[9px] font-black text-amber-700 uppercase">Pending</div><div className="font-black text-sm text-amber-900 mt-0.5">₹{Math.round(totalPendingAmt).toLocaleString('en-IN')}</div></div>
          </div>
          {loading ? <div className="bg-white rounded-2xl p-8 text-center text-xs font-bold text-gray-400 border">Loading Payment Hisab...</div>
          : sales.length === 0 ? <div className="bg-white rounded-2xl p-8 text-center text-xs font-bold text-gray-500 border">Is period me koi sale/payment entry nahi mili.</div>
          : sales.map((s) => (
            <div key={s.saleId} className="bg-white rounded-2xl p-3.5 border border-gray-200 shadow-xs">
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <h4 className="font-black text-xs text-gray-900 truncate">{s.productName} × {s.soldQty}</h4>
                  <div className="text-[10px] text-gray-500 font-bold mt-0.5">🏪 {s.customer || activeShopName || 'Walk-in'} • {s.date}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-black text-sm text-emerald-700">₹{Math.round(getNum(s.totalAmt)).toLocaleString('en-IN')}</div>
                  <span className="text-[9px] font-black bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded uppercase">{s.paymentMode}</span>
                </div>
              </div>
              {(getNum(s.creditAmt) > 0 || s.notes) && (
                <div className="text-[10px] text-gray-500 font-bold mt-1.5 pt-1.5 border-t border-gray-100">
                  {getNum(s.creditAmt) > 0 && <span className="text-amber-700 mr-2">Pending: ₹{getNum(s.creditAmt)}</span>}
                  {s.notes && <span>📝 {s.notes}</span>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showShopPicker && (
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-4 shadow-2xl max-h-[80vh] flex flex-col">
            <div className="flex justify-between items-center mb-3"><h3 className="font-black text-sm text-gray-900">🏪 Apni Shop Select Karein</h3><button onClick={() => setShowShopPicker(false)} className="w-7 h-7 rounded-full bg-gray-100 font-black text-xs">✕</button></div>
            <input type="text" value={shopSearch} onChange={(e) => setShopSearch(e.target.value)} placeholder="Shop naam search karein..." className="w-full bg-gray-100 rounded-xl px-3 py-2 text-xs font-bold mb-2 outline-none" />
            <div className="overflow-y-auto flex-1 divide-y divide-gray-100">
              {filteredShops.map((sh, i) => (<button key={i} onClick={() => selectShop(sh.name)} className="w-full text-left py-2.5 px-2 hover:bg-blue-50 rounded-lg"><div className="font-black text-xs text-gray-900">{sh.name}</div>{sh.area && <div className="text-[10px] text-gray-500 font-bold">{sh.area}</div>}</button>))}
              {filteredShops.length === 0 && <div className="py-6 text-center text-xs text-gray-400 font-bold">Koi shop nahi mili.</div>}
            </div>
          </div>
        </div>
      )}

      {saleModalBatch && (
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-4 shadow-2xl space-y-3">
            <div className="flex justify-between items-start gap-2">
              <div><h3 className="font-black text-sm text-gray-900">💰 Record Sale & Payment</h3><p className="text-[11px] font-bold text-gray-500 mt-0.5">{saleModalBatch.productName} (Bacha: {saleModalBatch.remainingQty} pcs)</p></div>
              <button onClick={() => setSaleModalBatch(null)} className="w-7 h-7 rounded-full bg-gray-100 font-black text-xs">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="text-[10px] font-black text-gray-500 uppercase">Sold Qty</label><input type="number" min={1} max={getNum(saleModalBatch.remainingQty)} value={saleQty} onChange={(e) => setSaleQty(e.target.value)} className="w-full border border-gray-200 rounded-xl p-2 text-xs font-black mt-0.5" /></div>
              <div><label className="text-[10px] font-black text-gray-500 uppercase">Selling Price (MOP)</label><input type="number" value={saleRate} onChange={(e) => setSaleRate(e.target.value)} className="w-full border border-gray-200 rounded-xl p-2 text-xs font-black mt-0.5" /></div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-center font-black text-xs text-emerald-900">Total Amount: ₹{((parseInt(saleQty, 10) || 0) * getNum(saleRate)).toLocaleString('en-IN')}</div>
            <div className="grid grid-cols-4 gap-1.5">{['Cash', 'UPI', 'Split', 'Credit'].map((pm) => (<button key={pm} onClick={() => setSalePayMode(pm)} className={`py-2 rounded-xl text-[10px] font-black border ${salePayMode === pm ? 'bg-blue-900 text-white border-blue-900' : 'bg-white text-gray-700 border-gray-200'}`}>{pm}</button>))}</div>
            {salePayMode === 'Split' && <div className="grid grid-cols-2 gap-2"><input type="number" placeholder="Cash ₹" value={saleCashAmt} onChange={(e) => setSaleCashAmt(e.target.value)} className="border rounded-xl p-2 text-xs font-bold" /><input type="number" placeholder="UPI ₹" value={saleUpiAmt} onChange={(e) => setSaleUpiAmt(e.target.value)} className="border rounded-xl p-2 text-xs font-bold" /></div>}
            <input type="text" placeholder="Customer / Notes (optional)..." value={saleNotes} onChange={(e) => setSaleNotes(e.target.value)} className="w-full border border-gray-200 rounded-xl p-2.5 text-xs font-bold" />
            <button disabled={submittingSale} onClick={submitBatchSale} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-3 rounded-xl shadow-md disabled:opacity-60">{submittingSale ? 'Saving...' : '✅ Save Sale & Payment'}</button>
          </div>
        </div>
      )}

      {auditRecord && (
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-4 shadow-2xl space-y-3">
            <div className="flex justify-between items-start">
              <div><h3 className="font-black text-sm text-gray-900">🏪 Update Shop Stock</h3><p className="text-[11px] font-bold text-gray-500 mt-0.5">{auditRecord.productName}</p></div>
              <button onClick={() => setAuditRecord(null)} className="w-7 h-7 rounded-full bg-gray-100 font-black text-xs">✕</button>
            </div>
            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase">Shop Me Bacha Qty (Max {auditRecord.qtyGiven})</label>
              <input type="number" min={0} max={getNum(auditRecord.qtyGiven)} value={auditInShopQty} onChange={(e) => setAuditInShopQty(e.target.value)} className="w-full border border-gray-200 rounded-xl p-2.5 text-sm font-black mt-1" />
              <div className="text-[11px] font-black text-emerald-700 mt-1">Customer Ko Bika: {Math.max(0, getNum(auditRecord.qtyGiven) - (parseInt(auditInShopQty, 10) || 0))} pcs</div>
            </div>
            <input type="text" placeholder="Notes (optional)..." value={auditNotes} onChange={(e) => setAuditNotes(e.target.value)} className="w-full border border-gray-200 rounded-xl p-2.5 text-xs font-bold" />
            <button disabled={submittingAudit} onClick={submitShopAudit} className="w-full bg-blue-900 text-white font-black text-xs py-3 rounded-xl shadow-md disabled:opacity-60">{submittingAudit ? 'Updating...' : '✅ Save Shop Stock'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
