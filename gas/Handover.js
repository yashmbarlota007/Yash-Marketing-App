function ensureHandoverSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("HandoverLogs");
  if (!sheet) {
    sheet = ss.insertSheet("HandoverLogs");
    sheet.appendRow([
      "Handover ID",
      "Created At",
      "Dealer Phone",
      "Shop Name",
      "Handover Type",
      "Amount",
      "Details",
      "Collector Name",
      "OTP",
      "Status",
      "Verified At",
      "Proof Photo URL",
      "OTP Message"
    ]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function buildHandoverOtpMessage_(shopName, handoverType, amount, details, collectorName, otp, isConfirmed) {
  var typeUpper = String(handoverType || "Cash").trim().toUpperCase();
  var amtNum = Number(amount) || 0;
  var amtStr = amtNum > 0 ? ("₹" + amtNum.toLocaleString("en-IN")) : "";
  var who = collectorName ? (" (Collector: " + collectorName + ")") : "";
  var prefix = isConfirmed ? "✅ CONFIRMED: " : "";

  if (typeUpper === "CASH") {
    return prefix + "Aapne Yash Marketing ko " + (amtStr || "₹0") + " CASH diya" + who + (isConfirmed ? "." : ". Confirm karne ke liye OTP: " + otp);
  }
  if (typeUpper === "CHEQUE") {
    var chqInfo = details ? (" (" + details + ")") : "";
    return prefix + "Aapne Yash Marketing ko " + (amtStr || "₹0") + " CHEQUE" + chqInfo + " diya" + who + (isConfirmed ? "." : ". Confirm karne ke liye OTP: " + otp);
  }
  // REPLACEMENT
  var repDesc = details ? details : "Replacement Items";
  var valPart = amtStr ? (" (Approx Value: " + amtStr + ")") : "";
  return prefix + "Aapne Yash Marketing ko REPLACEMENT (" + repDesc + ")" + valPart + " handover kiya" + who + (isConfirmed ? "." : ". Confirm karne ke liye OTP: " + otp);
}

function sendHandoverTelegram_(msg, imageBlob) {
  try {
    sendTelegramAlert(msg, imageBlob);
    return true;
  } catch (e1) {
    try {
      sendReplacementTelegramAlert(msg, imageBlob);
      return true;
    } catch (e2) {
      Logger.log("Handover Telegram failed: " + e1.toString() + " / " + e2.toString());
      return false;
    }
  }
}

function createHandoverOtp(payload) {
  try {
    var phone = payload && payload.phone ? payload.phone.toString().replace(/\D/g, '').slice(-10) : "";
    var shopName = payload && payload.shopName ? payload.shopName.toString().trim() : "Dealer";
    var handoverType = payload && payload.handoverType ? payload.handoverType.toString().trim() : "Cash";
    var collectorName = payload && payload.collectorName ? payload.collectorName.toString().trim() : "";
    var amount = Number(payload && payload.amount) || 0;
    var details = payload && payload.details ? payload.details.toString().trim() : "";

    if (!phone) return { success: false, message: "Valid dealer phone number is required." };
    if (!collectorName) return { success: false, message: "Delivery boy / Sales person name is required." };
    if ((handoverType === "Cash" || handoverType === "Cheque") && amount <= 0) {
      return { success: false, message: "Please enter a valid handover amount greater than ₹0." };
    }
    if (handoverType === "Replacement" && !details) {
      return { success: false, message: "Please enter replacement product/quantity details." };
    }

    var proofUrl = "";
    var photoBlob = null;
    if (payload.photo && payload.photo.base64) {
      try {
        var decoded = Utilities.base64Decode(payload.photo.base64);
        photoBlob = Utilities.newBlob(decoded, payload.photo.mimeType || "image/jpeg", payload.photo.filename || ("Handover_" + Date.now() + ".jpg"));
        var folderIter = DriveApp.getFoldersByName("HandoverProofs");
        var folder = folderIter.hasNext() ? folderIter.next() : DriveApp.createFolder("HandoverProofs");
        var file = folder.createFile(photoBlob);
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        proofUrl = file.getUrl();
      } catch (pErr) {
        Logger.log("Handover photo upload error: " + pErr.toString());
      }
    }

    var tz = Session.getScriptTimeZone();
    var now = new Date();
    var dateCode = Utilities.formatDate(now, tz, "MMyy");
    var rand4 = Math.floor(1000 + Math.random() * 9000).toString();
    var handoverId = "HND-YM-" + dateCode + "-" + rand4;
    var otp = Math.floor(1000 + Math.random() * 9000).toString();
    var otpMessage = buildHandoverOtpMessage_(shopName, handoverType, amount, details, collectorName, otp, false);

    var sheet = ensureHandoverSheet_();
    sheet.appendRow([
      handoverId,
      now,
      phone,
      shopName,
      handoverType,
      amount,
      details,
      collectorName,
      otp,
      "OTP Pending",
      "",
      proofUrl,
      otpMessage
    ]);
    SpreadsheetApp.flush();

    var pushTitle = "🔐 Yash Marketing Handover OTP: " + otp;
    var pushSent = sendDealerTargetedPushNotification(phone, pushTitle, otpMessage);

    var tgMsg = "🟡 *HANDOVER OTP GENERATED (PENDING VERIFY)*\n\n" +
      "*Receipt ID:* " + handoverId + "\n" +
      "*Dealer:* " + shopName + " (" + phone + ")\n" +
      "*Type:* " + handoverType + "\n" +
      (amount > 0 ? "*Amount:* ₹" + amount.toLocaleString("en-IN") + "\n" : "") +
      (details ? "*Details:* " + details + "\n" : "") +
      "*Collected By:* " + collectorName + "\n" +
      "*OTP:* `" + otp + "`";
    if (proofUrl) tgMsg += "\n*Proof Photo:* " + proofUrl;
    sendHandoverTelegram_(tgMsg, photoBlob);

    return {
      success: true,
      handoverId: handoverId,
      otp: otp,
      otpMessage: otpMessage,
      pushSent: pushSent,
      handoverType: handoverType,
      amount: amount,
      details: details,
      collectorName: collectorName,
      proofUrl: proofUrl,
      status: "OTP Pending",
      createdAt: Utilities.formatDate(now, tz, "dd-MM-yyyy hh:mm a")
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function verifyHandoverOtp(payload) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var handoverId = payload && payload.handoverId ? payload.handoverId.toString().trim() : "";
    var phone = payload && payload.phone ? payload.phone.toString().replace(/\D/g, '').slice(-10) : "";
    var inputOtp = payload && payload.otp ? payload.otp.toString().trim() : "";

    if (!handoverId || !inputOtp) {
      return { success: false, message: "Handover ID and OTP are required." };
    }

    var sheet = ensureHandoverSheet_();
    var data = sheet.getDataRange().getValues();
    for (var i = data.length - 1; i >= 1; i--) {
      if (String(data[i][0] || "").trim() === handoverId) {
        var rowPhone = String(data[i][2] || "").replace(/\D/g, '').slice(-10);
        if (phone && rowPhone && rowPhone !== phone) {
          return { success: false, message: "Dealer mismatch for this handover." };
        }
        var savedOtp = String(data[i][8] || "").trim();
        var curStatus = String(data[i][9] || "").trim();
        if (curStatus === "VERIFIED & LOCKED") {
          return { success: true, alreadyVerified: true, status: curStatus, handoverId: handoverId };
        }
        if (savedOtp !== inputOtp) {
          return { success: false, message: "Galat OTP! Dealer ke message me aaya 4-digit OTP enter karein." };
        }

        var now = new Date();
        var tz = Session.getScriptTimeZone();
        var shopName = String(data[i][3] || "Dealer");
        var handoverType = String(data[i][4] || "Cash");
        var amount = Number(data[i][5]) || 0;
        var details = String(data[i][6] || "");
        var collectorName = String(data[i][7] || "");
        var proofUrl = String(data[i][11] || "");
        var confirmedMsg = buildHandoverOtpMessage_(shopName, handoverType, amount, details, collectorName, savedOtp, true);

        sheet.getRange(i + 1, 10).setValue("VERIFIED & LOCKED");
        sheet.getRange(i + 1, 11).setValue(now);
        sheet.getRange(i + 1, 13).setValue(confirmedMsg);
        SpreadsheetApp.flush();

        var verifiedAtStr = Utilities.formatDate(now, tz, "dd-MM-yyyy hh:mm a");
        sendDealerTargetedPushNotification(rowPhone, "✅ Handover Verified (" + handoverId + ")", confirmedMsg);

        var tgConfirm = "🔐 *VERIFIED HANDOVER RECEIPT (OTP LOCKED)* ✅\n\n" +
          "*Receipt ID:* " + handoverId + "\n" +
          "*Dealer:* " + shopName + " (" + rowPhone + ")\n" +
          "*Type:* " + handoverType + "\n" +
          (amount > 0 ? "*Confirmed Amount:* ₹" + amount.toLocaleString("en-IN") + "\n" : "") +
          (details ? "*Details:* " + details + "\n" : "") +
          "*Collected By:* " + collectorName + "\n" +
          "*OTP Verified:* `" + savedOtp + "`\n" +
          "*Time:* " + verifiedAtStr + "\n" +
          (proofUrl ? "*Proof:* " + proofUrl + "\n" : "") +
          "\n📌 _Audit Locked: Dealer & Collector dono ne exact handover confirm kar diya hai._";
        sendHandoverTelegram_(tgConfirm, null);

        return {
          success: true,
          handoverId: handoverId,
          status: "VERIFIED & LOCKED",
          verifiedAt: verifiedAtStr,
          otpMessage: confirmedMsg
        };
      }
    }
    return { success: false, message: "Handover record not found." };
  } catch (e) {
    return { success: false, message: e.toString() };
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function getHandoverLogs(phone) {
  try {
    var cleanPhone = phone ? phone.toString().replace(/\D/g, '').slice(-10) : "";
    if (!cleanPhone) return { success: true, data: [] };

    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("HandoverLogs");
    if (!sheet) return { success: true, data: [] };

    var data = sheet.getDataRange().getValues();
    var tz = Session.getScriptTimeZone();
    var list = [];
    for (var i = data.length - 1; i >= 1; i--) {
      var rowPhone = String(data[i][2] || "").replace(/\D/g, '').slice(-10);
      if (rowPhone === cleanPhone) {
        var cAt = data[i][1];
        var vAt = data[i][10];
        list.push({
          handoverId: String(data[i][0] || ""),
          createdAt: (cAt instanceof Date) ? Utilities.formatDate(cAt, tz, "dd-MM-yyyy hh:mm a") : String(cAt || ""),
          handoverType: String(data[i][4] || "Cash"),
          amount: Number(data[i][5]) || 0,
          details: String(data[i][6] || ""),
          collectorName: String(data[i][7] || ""),
          otp: String(data[i][8] || ""),
          status: String(data[i][9] || "OTP Pending"),
          verifiedAt: (vAt instanceof Date) ? Utilities.formatDate(vAt, tz, "dd-MM-yyyy hh:mm a") : String(vAt || ""),
          photoUrl: String(data[i][11] || ""),
          otpMessage: String(data[i][12] || "")
        });
      }
    }
    return { success: true, data: list };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}
