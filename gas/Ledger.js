// =====================================================================
// 🎯 DEALER TARGETS MANAGEMENT SYSTEM (6-MONTH AVG + 20% GROWTH)
// =====================================================================

function findPromoterInStaffSheets_(targetPhoneClean) {
  if (!targetPhoneClean || targetPhoneClean.length !== 10) return null;
  var staffSpreadsheetIds = [
    null, // active spreadsheet first
    "1ZpvENHxTp_4_QEfc0IUzU5RJL-ZiwxmfxZNM178U7AA", // Attendance spreadsheet
    "1aWuHrdbwVkasyCHgt6z55X7Ob5S0tt127UZ1dKKCiL4", // Market Visit / Promoter spreadsheet
    "1np1XfpYjqXcbbNwT7_Q3XzmxxGrcYKacXQV04p1ilYw"  // Task / CRM staff spreadsheet
  ];
  var sheetNames = ["Staff Master", "Staff_Master", "staff master", "Staff"];

  for (var sIdx = 0; sIdx < staffSpreadsheetIds.length; sIdx++) {
    var targetSs = null;
    try {
      targetSs = staffSpreadsheetIds[sIdx] ? SpreadsheetApp.openById(staffSpreadsheetIds[sIdx]) : SpreadsheetApp.getActiveSpreadsheet();
    } catch (eOpen) {
      targetSs = null;
    }
    if (!targetSs) continue;

    for (var nIdx = 0; nIdx < sheetNames.length; nIdx++) {
      var sh = targetSs.getSheetByName(sheetNames[nIdx]);
      if (!sh || sh.getLastRow() <= 1) continue;

      var data = sh.getDataRange().getValues();
      var headers = data[0] || [];
      var idCol = -1, nameCol = -1, roleCol = -1, phoneCols = [], shopCol = -1;

      for (var c = 0; c < headers.length; c++) {
        var h = String(headers[c] || "").toLowerCase().replace(/[^a-z0-9]/g, "");
        if (!h) continue;
        if (idCol === -1 && (h === "employeeid" || h === "empid" || h === "id")) idCol = c;
        else if (nameCol === -1 && (h === "name" || h === "staffname" || h === "employeename" || h === "promotername")) nameCol = c;
        else if (roleCol === -1 && (h === "role" || h === "designation")) roleCol = c;
        else if (h.indexOf("phone") > -1 || h.indexOf("mobile") > -1 || h.indexOf("contact") > -1 || h.indexOf("whatsapp") > -1) {
          phoneCols.push(c);
        } else if (shopCol === -1 && (h === "assignedshop" || h === "shopname" || h === "shop" || h === "dealername" || h === "dealer" || h === "outlet" || h === "areas" || h === "area")) {
          shopCol = c;
        }
      }

      if (idCol === -1) idCol = 0;
      if (nameCol === -1) nameCol = 1;
      if (roleCol === -1) roleCol = 5;

      for (var r = 1; r < data.length; r++) {
        var row = data[r];
        var rawRole = row[roleCol] ? String(row[roleCol]).trim() : "";
        if (rawRole.toLowerCase().indexOf("promot") === -1) continue;

        var matched = false;
        for (var pIdx = 0; pIdx < phoneCols.length; pIdx++) {
          var pDigits = String(row[phoneCols[pIdx]] || "").replace(/\D/g, "").slice(-10);
          if (pDigits && pDigits === targetPhoneClean) {
            matched = true;
            break;
          }
        }
        // Fallback: scan cells if explicit phone column header was not named Phone/Mobile
        if (!matched) {
          for (var cc = 0; cc < row.length; cc++) {
            var cellStr = String(row[cc] || "").trim();
            var digits = cellStr.replace(/\D/g, "");
            if (digits.length >= 10 && digits.length <= 12 && digits.slice(-10) === targetPhoneClean) {
              matched = true;
              break;
            }
          }
        }

        if (matched) {
          var empId = row[idCol] ? String(row[idCol]).trim() : "";
          var staffName = row[nameCol] ? String(row[nameCol]).trim() : "Promoter";
          var assignedShop = (shopCol > -1 && row[shopCol]) ? String(row[shopCol]).trim() : "";
          return {
            success: true,
            isPromoter: true,
            role: "promoter",
            staffRole: rawRole,
            empId: empId,
            promoterName: staffName,
            assignedShop: assignedShop,
            shopName: assignedShop || staffName,
            phone: targetPhoneClean,
            monthlyTarget: 0,
            quarterlyTarget: 0,
            targetStats: null
          };
        }
      }
    }
  }
  return null;
}

function verifyDealer(phone) {
  var targetPhoneClean = phone ? phone.toString().replace(/\D/g, '').slice(-10) : "";
  if (targetPhoneClean === "") {
    return { success: false, message: "Invalid phone number format." };
  }

  // 1. Auto-detect Promoter from Staff / Attendance sheets first
  try {
    var promoterMatch = findPromoterInStaffSheets_(targetPhoneClean);
    if (promoterMatch) return promoterMatch;
  } catch (pErr) {}

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Dealers");
  if (!sheet) {
    return { success: false, message: "Number not registered." };
  }
  var data = sheet.getDataRange().getValues();
  var headers = data[0] || [];
  var roleCol = -1;
  for (var h = 0; h < headers.length; h++) {
    var hLow = String(headers[h] || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (hLow === "role" || hLow === "type" || hLow === "usertype") {
      roleCol = h;
      break;
    }
  }

  for (var i = 1; i < data.length; i++) {
    var sheetPhoneRaw = data[i][0];
    if (sheetPhoneRaw) {
      var sheetPhoneClean = sheetPhoneRaw.toString().replace(/\D/g, '').slice(-10);
      if (sheetPhoneClean === targetPhoneClean) {
        var rowRole = roleCol > -1 && data[i][roleCol] ? String(data[i][roleCol]).trim() : "";
        if (rowRole.toLowerCase().indexOf("promot") > -1) {
          var pShop = data[i][1] ? String(data[i][1]).trim() : "Promoter";
          return {
            success: true,
            isPromoter: true,
            role: "promoter",
            staffRole: rowRole,
            promoterName: pShop,
            assignedShop: data[i][2] ? String(data[i][2]).trim() : "",
            shopName: pShop,
            phone: targetPhoneClean,
            monthlyTarget: 0,
            quarterlyTarget: 0,
            targetStats: null
          };
        }

        var mTarget = Number(data[i][5]) || 0;
        if (mTarget < 15000) mTarget = 15000;
        var qTarget = Number(data[i][6]) || 0;
        if (qTarget < 45000) qTarget = mTarget * 3;
        var stats = getDealerTargetStats(targetPhoneClean);
        return {
          success: true,
          isPromoter: false,
          role: "dealer",
          shopName: data[i][1],
          phone: targetPhoneClean,
          monthlyTarget: mTarget,
          quarterlyTarget: qTarget,
          targetStats: stats
        };
      }
    }
  }
  return { success: false, message: "Number not registered." };
}

function calculateAndSetupDealerTargets() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var dealersSheet = ss.getSheetByName("Dealers");
    if (!dealersSheet) return { success: false, message: "Dealers sheet not found" };

    var dealersData = dealersSheet.getDataRange().getValues();
    if (dealersData.length < 2) return { success: false, message: "No dealers found in sheet" };

    // 1. Rename Column F (6) and Column G (7)
    dealersSheet.getRange(1, 6).setValue("Monthly Targets");
    dealersSheet.getRange(1, 7).setValue("Quarterly Targets");

    dealersSheet.getRange(1, 6, 1, 2)
      .setFontWeight("bold")
      .setBackground("#1e3a8a")
      .setFontColor("#ffffff")
      .setHorizontalAlignment("center");

    // 2. Cutoff: 180 days ago (last 6 months)
    var now = new Date();
    var sixMonthsAgo = new Date(now.getTime() - (180 * 24 * 60 * 60 * 1000));

    var salesByPhone = {};
    var salesByShop = {};

    function cleanPhone(p) {
      return p ? p.toString().replace(/\D/g, '').slice(-10) : "";
    }
    function cleanStr(s) {
      return s ? s.toString().toLowerCase().replace(/[^a-z0-9]/g, '') : "";
    }

    // A. Ledger debits (bills)
    try {
      var ledgerSheet = ss.getSheetByName("Ledger");
      if (ledgerSheet) {
        var lData = ledgerSheet.getDataRange().getValues();
        var currentSectionShop = "";
        var drIdx = 6;

        for (var j = 0; j < lData.length; j++) {
          var row = lData[j];
          var colA = row[0] ? row[0].toString().trim() : "";
          var colB = row[1] ? row[1].toString().trim() : "";

          if (colA !== "" && colA.toLowerCase().indexOf("ledger:") > -1) {
            currentSectionShop = cleanStr(colB);
            drIdx = 6;
            continue;
          }

          if (currentSectionShop !== "") {
            if (colA.toLowerCase() === "date" || colA.toLowerCase().indexOf("date") === 0) {
              for (var c = 0; c < row.length; c++) {
                var h = row[c] ? row[c].toString().toLowerCase().replace(/\./g, '').trim() : "";
                if (h === "debit") drIdx = c;
              }
              continue;
            }

            var debitVal = parseFloat(row[drIdx] ? row[drIdx].toString().replace(/,/g, '') : "0") || 0;
            if (debitVal > 0) {
              var txDate = null;
              if (row[0] instanceof Date) {
                txDate = row[0];
              } else if (colA.includes('-')) {
                var p = colA.split('-');
                if (p.length === 3) {
                  if (p[0].length === 4) txDate = new Date(colA);
                  else txDate = new Date(p[2] + '-' + p[1] + '-' + p[0]);
                }
              }

              if (!txDate || txDate >= sixMonthsAgo) {
                salesByShop[currentSectionShop] = (salesByShop[currentSectionShop] || 0) + debitVal;
              }
            }
          }
        }
      }
    } catch(lErr) {
      Logger.log("Ledger calculation err: " + lErr.toString());
    }

    // B. Orders sheet
    try {
      var ordersSheet = ss.getSheetByName("Orders") || ss.getSheetByName("orders");
      if (ordersSheet) {
        var oData = ordersSheet.getDataRange().getValues();
        if (oData.length > 1) {
          var oHeaders = oData[0].map(function(h) { return h ? h.toString().toLowerCase().replace(/[\s_-]/g, '') : ""; });
          var phIdx = oHeaders.indexOf("phone");
          if (phIdx === -1) phIdx = oHeaders.indexOf("mobile");
          var shopIdx = oHeaders.indexOf("shopname");
          var amtIdx = oHeaders.indexOf("totalvalue");
          if (amtIdx === -1) amtIdx = oHeaders.indexOf("finalamount");
          if (amtIdx === -1) amtIdx = oHeaders.indexOf("amount");
          var dateIdx = oHeaders.indexOf("date");
          var statusIdx = oHeaders.indexOf("status");

          for (var k = 1; k < oData.length; k++) {
            var oRow = oData[k];
            var oStatus = statusIdx > -1 && oRow[statusIdx] ? oRow[statusIdx].toString().toLowerCase() : "";
            if (oStatus === "cancelled" || oStatus === "rejected") continue;

            var oAmt = parseFloat(amtIdx > -1 && oRow[amtIdx] ? oRow[amtIdx].toString().replace(/,/g, '') : "0") || 0;
            if (oAmt > 0) {
              var oPhone = phIdx > -1 ? cleanPhone(oRow[phIdx]) : "";
              var oShop = shopIdx > -1 ? cleanStr(oRow[shopIdx]) : "";

              var ordDate = null;
              if (dateIdx > -1 && oRow[dateIdx] instanceof Date) {
                ordDate = oRow[dateIdx];
              } else if (dateIdx > -1 && oRow[dateIdx]) {
                var ds = oRow[dateIdx].toString();
                if (ds.includes('-')) {
                  var dp = ds.split('-');
                  if (dp[0].length === 4) ordDate = new Date(ds);
                  else ordDate = new Date(dp[2] + '-' + dp[1] + '-' + dp[0]);
                }
              }

              if (!ordDate || ordDate >= sixMonthsAgo) {
                if (oPhone) salesByPhone[oPhone] = (salesByPhone[oPhone] || 0) + oAmt;
                if (oShop) salesByShop[oShop] = (salesByShop[oShop] || 0) + oAmt;
              }
            }
          }
        }
      }
    } catch(oErr) {
      Logger.log("Orders calculation err: " + oErr.toString());
    }

    // 3. Calculate 6-month avg + 20% growth and write
    var updatedDealers = [];
    var targetsRange = dealersSheet.getRange(2, 6, dealersData.length - 1, 2);
    var targetsValues = [];

    for (var i = 1; i < dealersData.length; i++) {
      var dPhone = cleanPhone(dealersData[i][0]);
      var dShop = dealersData[i][1] ? dealersData[i][1].toString().trim() : "";
      var normDShop = cleanStr(dShop);

      var existingM = Number(dealersData[i][5]) || 0;
      var existingQ = Number(dealersData[i][6]) || 0;

      var totalSales6M = Math.max(
        salesByPhone[dPhone] || 0,
        salesByShop[normDShop] || 0
      );

      var monthlyTarget = 0;
      var quarterlyTarget = 0;

      if (totalSales6M > 0) {
        var monthlyAvg = totalSales6M / 6;
        // 20% Growth Target
        monthlyTarget = Math.round((monthlyAvg * 1.20) / 100) * 100;
        if (monthlyTarget < 15000) monthlyTarget = 15000;
      } else if (existingM > 0) {
        monthlyTarget = Math.max(15000, existingM);
      } else {
        monthlyTarget = 15000; // Base target: minimum ?15,000 for any dealer
      }

      if (monthlyTarget < 15000) monthlyTarget = 15000;
      quarterlyTarget = (existingQ >= 45000 && totalSales6M === 0) ? existingQ : (monthlyTarget * 3);
      if (quarterlyTarget < 45000) quarterlyTarget = 45000;

      targetsValues.push([monthlyTarget, quarterlyTarget]);

      updatedDealers.push({
        phone: dPhone,
        shopName: dShop,
        sales6Months: Math.round(totalSales6M),
        monthlyTarget: monthlyTarget,
        quarterlyTarget: quarterlyTarget
      });
    }

    targetsRange.setValues(targetsValues);
    targetsRange.setNumberFormat("₹#,##0");

    return {
      success: true,
      message: "Successfully populated Column F (Monthly Targets) and Column G (Quarterly Targets)",
      count: updatedDealers.length,
      sample: updatedDealers.slice(0, 10)
    };
  } catch(err) {
    return { success: false, message: err.toString() };
  }
}

function isMatchingLedgerSection(row, targetShopName, targetPhone) {
  if (!row || row.length === 0) return false;

  var rowStr = "";
  for (var c = 0; c < Math.min(6, row.length); c++) {
    rowStr += " " + String(row[c] || "").trim();
  }
  var rowLower = rowStr.toLowerCase();
  var hasHeaderMarker = rowLower.indexOf("ledger:") > -1 || 
                        rowLower.indexOf("ledger :") > -1 || 
                        rowLower.indexOf("ledger name:") > -1 ||
                        rowLower.indexOf("party name:") > -1 ||
                        rowLower.indexOf("account:") > -1 ||
                        rowLower.indexOf("party:") > -1;
  if (!hasHeaderMarker) return false;

  var sectionText = "";
  var markerIdx = rowLower.indexOf("ledger name:");
  if (markerIdx === -1) markerIdx = rowLower.indexOf("ledger:");
  if (markerIdx === -1) markerIdx = rowLower.indexOf("ledger :");
  if (markerIdx === -1) markerIdx = rowLower.indexOf("party name:");
  if (markerIdx === -1) markerIdx = rowLower.indexOf("account:");
  if (markerIdx === -1) markerIdx = rowLower.indexOf("party:");

  if (markerIdx > -1) {
    var colonPos = rowStr.indexOf(":", markerIdx);
    if (colonPos > -1) {
      sectionText = rowStr.substring(colonPos + 1).trim();
    }
  }

  if (!sectionText) {
    for (var c = 1; c < Math.min(5, row.length); c++) {
      var val = String(row[c] || "").trim();
      if (val && val.toLowerCase().indexOf("ledger") === -1) {
        sectionText = val;
        break;
      }
    }
  }
  if (!sectionText && row[1]) sectionText = String(row[1]).trim();
  if (!sectionText && row[0]) sectionText = String(row[0]).trim();

  function clean(s) {
    return s ? s.toString().toLowerCase().replace(/[^a-z0-9]/g, '') : "";
  }

  var normSection = clean(sectionText);
  var normTarget = clean(targetShopName);

  if (!normTarget || !normSection) return false;

  if (normSection === normTarget) return true;

  var cleanPhone = targetPhone ? targetPhone.toString().replace(/\D/g, '').slice(-10) : "";
  if (cleanPhone && cleanPhone.length === 10 && normSection.indexOf(cleanPhone) > -1) return true;

  if (normSection.indexOf(normTarget) > -1 || normTarget.indexOf(normSection) > -1) return true;

  var strippedSection = normSection.replace(/^(ms|m\/s|shree|shri|sri)/, '');
  var strippedTarget = normTarget.replace(/^(ms|m\/s|shree|shri|sri)/, '');
  if (strippedSection && strippedSection === strippedTarget) return true;
  if (strippedSection.length >= 5 && strippedTarget.length >= 5) {
    if (strippedSection.indexOf(strippedTarget) > -1 || strippedTarget.indexOf(strippedSection) > -1) return true;
  }
  // Common prefix match (handles minor spelling differences like COMMUTATION vs COMMUNICATION)
  if (strippedSection.length >= 10 && strippedTarget.length >= 10) {
    var prefixLen = 0;
    var minLen = Math.min(strippedSection.length, strippedTarget.length);
    while (prefixLen < minLen && strippedSection.charAt(prefixLen) === strippedTarget.charAt(prefixLen)) {
      prefixLen++;
    }
    if (prefixLen >= 10 && prefixLen >= Math.floor(minLen * 0.65)) return true;
  }

  var genericWords = ['mobile', 'shopee', 'shop', 'services', 'agency', 'agencies', 'enterprises', 'telecom', 'point', 'world', 'pvt', 'ltd', 'and', 'the', 'co', 'communication', 'communications', 'commutation', 'shree', 'shri', 'sri', 'new'];
  var targetWords = targetShopName.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(function(w) {
    return w.length >= 3 && genericWords.indexOf(w) === -1;
  });

  if (targetWords.length > 0) {
    var primaryWord = targetWords[0];
    if (primaryWord.length >= 4 && normSection.indexOf(primaryWord) > -1) {
      if (targetWords.length === 1) return true;
      var otherMatches = targetWords.slice(1).some(function(tw) {
        return normSection.indexOf(tw) > -1 || (tw.length >= 5 && normSection.indexOf(tw.substring(0, 5)) > -1);
      });
      if (otherMatches) return true;
      if (normSection.length <= primaryWord.length + 15) return true;
    }
  }

  return false;
}

function extractLedgerTransactionsFromSheet(ledgerSheet, targetShopName, targetPhone) {
  var isTargetSection = false;
  var matchedSectionCount = 0;
  var ledgerData = ledgerSheet.getDataRange().getValues();
  var dealerTransactions = [];
  var lastSeenDate = "";
  var drIdx = 6, crIdx = 7, vchTypeIdx = 4, vchNoIdx = 5, partIdx = 2;

  for (var j = 0; j < ledgerData.length; j++) {
    var row = ledgerData[j];
    if (!row || row.length < 2) continue;

    var colA = row[0] ? row[0].toString().trim() : "";
    var isHeaderRow = isMatchingLedgerSection(row, targetShopName, targetPhone);
    var hasAnyLedgerMarker = false;
    for (var c = 0; c < Math.min(4, row.length); c++) {
      var cStr = String(row[c] || "").toLowerCase();
      if (cStr.indexOf("ledger:") > -1 || cStr.indexOf("ledger :") > -1 || cStr.indexOf("ledger name:") > -1 || cStr.indexOf("party name:") > -1 || cStr.indexOf("account:") > -1 || cStr.indexOf("party:") > -1) {
        hasAnyLedgerMarker = true;
        break;
      }
    }

    if (hasAnyLedgerMarker) {
      if (isHeaderRow) {
        isTargetSection = true;
        matchedSectionCount++;
        lastSeenDate = "";
        drIdx = 6; crIdx = 7; vchTypeIdx = 4; vchNoIdx = 5; partIdx = 2;
      } else {
        isTargetSection = false;
      }
      continue;
    }

    if (isTargetSection) {
      var hasDateHeader = false;
      for (var c = 0; c < row.length; c++) {
        var headerVal = row[c] ? row[c].toString().toLowerCase().replace(/\./g, '').trim() : "";
        if (headerVal === "date") hasDateHeader = true;
        else if (headerVal === "particulars" || headerVal === "details") partIdx = c;
        else if (headerVal === "vch type" || headerVal === "voucher type") vchTypeIdx = c;
        else if (headerVal === "vch no" || headerVal === "voucher no") vchNoIdx = c;
        else if (headerVal === "debit" || headerVal === "dr" || headerVal === "debit amount") drIdx = c;
        else if (headerVal === "credit" || headerVal === "cr" || headerVal === "credit amount") crIdx = c;
      }
      if (hasDateHeader) continue;

      var isDateColANumberOnly = colA !== "" && !isNaN(colA.replace(/,/g, '')) && colA.indexOf('-') === -1;
      if (isDateColANumberOnly) continue;

      var debitVal = parseFloat(row[drIdx] ? row[drIdx].toString().replace(/,/g, '') : "0") || 0;
      var creditVal = parseFloat(row[crIdx] ? row[crIdx].toString().replace(/,/g, '') : "0") || 0;
      var vchType = row[vchTypeIdx] ? row[vchTypeIdx].toString().replace(/\n/g, ' ').trim() : "";
      var vchNo = row[vchNoIdx] ? row[vchNoIdx].toString().trim() : "";

      var particulars = row[partIdx] ? row[partIdx].toString().replace(/\n/g, ' ').trim() : "";
      if (particulars.toLowerCase() === "cr" || particulars.toLowerCase() === "dr") {
        particulars = row[partIdx + 1] ? row[partIdx + 1].toString().replace(/\n/g, ' ').trim() : "";
      }
      if (particulars === "") particulars = "Transaction";

      var lowerP = particulars.toLowerCase();
      var isOpeningBalance = (lowerP.indexOf("opening balance") > -1);
      var isClosingBalance = (lowerP.indexOf("closing balance") > -1);
      var hasAmount = (debitVal > 0 || creditVal > 0);

      if (isClosingBalance) continue;
      if (!isOpeningBalance && !hasAmount) continue;

      var dateStr = "";
      if (row[0] instanceof Date) {
        dateStr = Utilities.formatDate(row[0], Session.getScriptTimeZone(), "dd-MM-yyyy");
        lastSeenDate = dateStr;
      } else if (colA !== "") {
        dateStr = colA;
        lastSeenDate = dateStr;
      } else {
        dateStr = isOpeningBalance ? "Opening" : lastSeenDate;
      }

      dealerTransactions.push({
        date: dateStr,
        particulars: particulars,
        vchType: vchType,
        vchNo: vchNo,
        debit: debitVal,
        credit: creditVal
      });
    }
  }

  return { transactions: dealerTransactions, matchedSectionCount: matchedSectionCount };
}

function getLedger(phone, optionalShopName) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var dealersSheet = ss.getSheetByName("Dealers") || ss.getSheetByName("dealers") || ss.getSheetByName("DEALERS");
    var ledgerSheet = ss.getSheetByName("Ledger") || ss.getSheetByName("ledger") || ss.getSheetByName("LEDGER");
    var mainBackendSpreadsheetId = "1nFxdcul3UiAgOoEaF2y-ejqSaMhFwDDGTnbp8BMvmvI";

    var targetPhone = phone ? phone.toString().replace(/\D/g, '').slice(-10) : "";
    var targetShopName = optionalShopName ? optionalShopName.toString().trim() : "";

    function resolveDealerNameFromSheet(dSheet) {
      if (!dSheet || !targetPhone) return "";
      var dealersData = dSheet.getDataRange().getValues();
      for (var i = 1; i < dealersData.length; i++) {
        var dealerPhoneRaw = dealersData[i][0];
        if (dealerPhoneRaw) {
          var cleanDealerPhone = dealerPhoneRaw.toString().replace(/\D/g, '').slice(-10);
          if (cleanDealerPhone === targetPhone) {
            return dealersData[i][1] ? dealersData[i][1].toString().trim() : "";
          }
        }
      }
      return "";
    }

    var resolvedName = resolveDealerNameFromSheet(dealersSheet);
    if (resolvedName) targetShopName = resolvedName;

    var mbSs = null;
    function getMainBackendSs() {
      if (mbSs) return mbSs;
      try {
        mbSs = SpreadsheetApp.openById(mainBackendSpreadsheetId);
      } catch(mbErr) { mbSs = null; }
      return mbSs;
    }

    if (!targetShopName) {
      var fallbackSsForDealer = getMainBackendSs();
      if (fallbackSsForDealer) {
        var mbDealers = fallbackSsForDealer.getSheetByName("Dealers") || fallbackSsForDealer.getSheetByName("dealers");
        var fbName = resolveDealerNameFromSheet(mbDealers);
        if (fbName) targetShopName = fbName;
      }
    }

    if (!targetShopName || targetShopName === "") {
      return { success: false, message: "Dealer registered nahi hai." };
    }

    var result = { transactions: [], matchedSectionCount: 0 };
    if (ledgerSheet && ledgerSheet.getLastRow() > 1) {
      result = extractLedgerTransactionsFromSheet(ledgerSheet, targetShopName, targetPhone);
    }

    // Fallback: if active Ledger sheet is missing, empty, #REF!/stale, or had 0 transactions, check main Tally backend
    if (result.transactions.length === 0) {
      var fallbackSs = getMainBackendSs();
      if (fallbackSs) {
        var mbLedger = fallbackSs.getSheetByName("Ledger") || fallbackSs.getSheetByName("ledger") || fallbackSs.getSheetByName("LEDGER");
        if (mbLedger && mbLedger.getLastRow() > 1) {
          var fbResult = extractLedgerTransactionsFromSheet(mbLedger, targetShopName, targetPhone);
          if (fbResult.transactions.length > 0 || fbResult.matchedSectionCount > result.matchedSectionCount) {
            result = fbResult;
          }
        }
      }
    }

    if (!ledgerSheet && result.transactions.length === 0 && result.matchedSectionCount === 0) {
      return { success: false, message: "'Ledger' sheet nahi mila." };
    }

    if (result.transactions.length === 0) {
      if (result.matchedSectionCount === 0) {
        return { success: false, message: "Ledger sheet me '" + targetShopName + "' naam ka ledger section nahi mila." };
      }
      return { success: false, message: "Ledger found but no transactions are recorded yet." };
    }
    return { success: true, data: result.transactions };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function getDealerTargetStats(phone) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var dealersSheet = ss.getSheetByName("Dealers");
    if (!dealersSheet) return { success: false, message: "Dealers sheet not found" };

    var targetPhoneClean = phone ? phone.toString().replace(/\D/g, '').slice(-10) : "";
    if (!targetPhoneClean) return { success: false, message: "Invalid phone number." };

    var dData = dealersSheet.getDataRange().getValues();
    var targetShopName = "";
    var mTarget = 0;
    var qTarget = 0;

    for (var i = 1; i < dData.length; i++) {
      var rawP = dData[i][0];
      if (rawP && rawP.toString().replace(/\D/g, '').slice(-10) === targetPhoneClean) {
        targetShopName = dData[i][1] ? dData[i][1].toString().trim() : "";
        mTarget = Number(dData[i][5]) || 0;
        if (mTarget < 15000) mTarget = 15000;
        qTarget = Number(dData[i][6]) || 0;
        if (qTarget < 45000) qTarget = mTarget * 3;
        break;
      }
    }

    if (!targetShopName) {
      return { success: false, message: "Dealer not found" };
    }

    // Current Date bounds
    var now = new Date();
    var curYear = now.getFullYear();
    var curMonth = now.getMonth(); // 0-11
    var startOfMonth = new Date(curYear, curMonth, 1, 0, 0, 0);

    // Current Quarter (Financial Year Quarter: Q1=Apr-Jun, Q2=Jul-Sep, Q3=Oct-Dec, Q4=Jan-Mar)
    var qStartMonth;
    if (curMonth >= 3 && curMonth <= 5) qStartMonth = 3; // Apr
    else if (curMonth >= 6 && curMonth <= 8) qStartMonth = 6; // Jul
    else if (curMonth >= 9 && curMonth <= 11) qStartMonth = 9; // Oct
    else qStartMonth = 0; // Jan

    var qStartYear = curYear;
    var startOfQuarter = new Date(qStartYear, qStartMonth, 1, 0, 0, 0);

    var curMonthSales = 0;
    var curQuarterSales = 0;

    // 1. Calculate from Ledger debits
    var ledgerSheet = ss.getSheetByName("Ledger");
    if (ledgerSheet) {
      var lData = ledgerSheet.getDataRange().getValues();
      var cleanTargetShop = targetShopName.toLowerCase().replace(/[^a-z0-9]/g, '');
      var inTargetSection = false;
      var drIdx = 6;

      for (var j = 0; j < lData.length; j++) {
        var row = lData[j];
        var colA = row[0] ? row[0].toString().trim() : "";
        var colB = row[1] ? row[1].toString().trim() : "";

        if (isMatchingLedgerSection(row, targetShopName, targetPhoneClean)) {
          inTargetSection = true;
          drIdx = 6;
          continue;
        } else {
          var hasMarker = false;
          for (var c = 0; c < Math.min(4, row.length); c++) {
            if (String(row[c] || "").toLowerCase().indexOf("ledger:") > -1) { hasMarker = true; break; }
          }
          if (hasMarker) {
            inTargetSection = false;
            continue;
          }
        }

        if (inTargetSection) {
          if (colA.toLowerCase() === "date" || colA.toLowerCase().indexOf("date") === 0) {
            for (var c = 0; c < row.length; c++) {
              var h = row[c] ? row[c].toString().toLowerCase().replace(/\./g, '').trim() : "";
              if (h === "debit") drIdx = c;
            }
            continue;
          }

          var debitVal = parseFloat(row[drIdx] ? row[drIdx].toString().replace(/,/g, '') : "0") || 0;
          if (debitVal > 0) {
            // 🚫 Exclude smartphone transactions from target calculation
            var rowText = row.join(" ").toLowerCase();
            if (rowText.includes("smartphone") || rowText.includes("motorola") || rowText.includes("moto ")) {
              continue;
            }
            var txDate = null;
            if (row[0] instanceof Date) {
              txDate = row[0];
            } else if (colA.includes('-')) {
              var p = colA.split('-');
              if (p.length === 3) {
                if (p[0].length === 4) txDate = new Date(colA);
                else txDate = new Date(p[2] + '-' + p[1] + '-' + p[0]);
              }
            }

            if (txDate) {
              if (txDate >= startOfMonth) {
                curMonthSales += debitVal;
              }
              if (txDate >= startOfQuarter) {
                curQuarterSales += debitVal;
              }
            }
          }
        }
      }
    }

    // 2. Also check Orders sheet for any recent orders from this dealer placed this month/quarter
    var ordersSheet = ss.getSheetByName("Orders") || ss.getSheetByName("orders");
    if (ordersSheet) {
      var oData = ordersSheet.getDataRange().getValues();
      if (oData.length > 1) {
        var oHeaders = oData[0].map(function(h) { return h ? h.toString().toLowerCase().replace(/[\s_-]/g, '') : ""; });
        var phIdx = oHeaders.indexOf("phone");
        if (phIdx === -1) phIdx = oHeaders.indexOf("mobile");
        var amtIdx = oHeaders.indexOf("totalvalue");
        if (amtIdx === -1) amtIdx = oHeaders.indexOf("finalamount");
        if (amtIdx === -1) amtIdx = oHeaders.indexOf("amount");
        var dateIdx = oHeaders.indexOf("date");
        var statusIdx = oHeaders.indexOf("status");

        var appOrdersMonth = 0;
        var appOrdersQuarter = 0;

        for (var k = 1; k < oData.length; k++) {
          var oRow = oData[k];
          var oStatus = statusIdx > -1 && oRow[statusIdx] ? oRow[statusIdx].toString().toLowerCase() : "";
          if (oStatus === "cancelled" || oStatus === "rejected") continue;

          var oPhone = phIdx > -1 && oRow[phIdx] ? oRow[phIdx].toString().replace(/\D/g, '').slice(-10) : "";
          if (oPhone === targetPhoneClean) {
            // 🚫 Exclude smartphone orders from target calculation
            var oItems = oHeaders.indexOf("items") > -1 ? oRow[oHeaders.indexOf("items")].toString().toLowerCase() : "";
            if (oItems.includes("smartphone") || oItems.includes("motorola") || oItems.includes("moto ")) {
              continue;
            }
            var oAmt = parseFloat(amtIdx > -1 && oRow[amtIdx] ? oRow[amtIdx].toString().replace(/,/g, '') : "0") || 0;
            if (oAmt > 0) {
              var ordDate = null;
              if (dateIdx > -1 && oRow[dateIdx] instanceof Date) {
                ordDate = oRow[dateIdx];
              } else if (dateIdx > -1 && oRow[dateIdx]) {
                var ds = oRow[dateIdx].toString();
                if (ds.includes('-')) {
                  var sp = ds.split('-');
                  if (sp.length === 3) {
                    if (sp[0].length === 4) ordDate = new Date(ds);
                    else ordDate = new Date(sp[2] + '-' + sp[1] + '-' + sp[0]);
                  }
                }
              }

              if (ordDate) {
                if (ordDate >= startOfMonth) appOrdersMonth += oAmt;
                if (ordDate >= startOfQuarter) appOrdersQuarter += oAmt;
              }
            }
          }
        }

        // Take max of Ledger vs App orders
        if (appOrdersMonth > curMonthSales) curMonthSales = appOrdersMonth;
        if (appOrdersQuarter > curQuarterSales) curQuarterSales = appOrdersQuarter;
      }
    }

    var monthlyAchieved = Math.round(curMonthSales);
    var quarterlyAchieved = Math.round(curQuarterSales);

    var monthlyPercent = mTarget > 0 ? Math.min(200, Math.round((monthlyAchieved / mTarget) * 100)) : 0;
    var quarterlyPercent = qTarget > 0 ? Math.min(200, Math.round((quarterlyAchieved / qTarget) * 100)) : 0;

    var monthlyUnlocked = mTarget > 0 && monthlyAchieved >= mTarget;
    var quarterlyUnlocked = qTarget > 0 && quarterlyAchieved >= qTarget;
    var targetDiscountPercent = 0;

    return {
      success: true,
      phone: targetPhoneClean,
      shopName: targetShopName,
      monthlyTarget: mTarget,
      quarterlyTarget: qTarget,
      monthlyAchieved: monthlyAchieved,
      quarterlyAchieved: quarterlyAchieved,
      monthlyPercent: monthlyPercent,
      quarterlyPercent: quarterlyPercent,
      monthlyUnlocked: monthlyUnlocked,
      quarterlyUnlocked: quarterlyUnlocked,
      targetDiscountPercent: targetDiscountPercent,
      remainingForMonthly: Math.max(0, mTarget - monthlyAchieved),
      remainingForQuarterly: Math.max(0, qTarget - quarterlyAchieved)
    };
  } catch(e) {
    return { success: false, message: e.toString() };
  }
}
