import { formatCurrency } from '../../utils/format';
import { DEFAULT_SHOP, formatWhatsAppPhone, getWebsiteUrl } from './girviUtils';

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_NAMES_MR = [
  'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
  'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर',
];

export function formatBillingMonth(billingMonth) {
  if (!billingMonth || !/^\d{4}-\d{2}$/.test(billingMonth)) return billingMonth || '—';
  const [year, monthStr] = billingMonth.split('-');
  const idx = Number(monthStr) - 1;
  return `${MONTH_NAMES_EN[idx] || monthStr} ${year}`;
}

export function formatBillingMonthMarathi(billingMonth) {
  if (!billingMonth || !/^\d{4}-\d{2}$/.test(billingMonth)) return billingMonth || '';
  const [year, monthStr] = billingMonth.split('-');
  const idx = Number(monthStr) - 1;
  return `${MONTH_NAMES_MR[idx] || monthStr} ${year}`;
}

/**
 * Returns the next upcoming YYYY-MM billing month (1st of next month),
 * skipping any months already covered by recorded interest payments.
 */
export function getNextUnpaidBillingMonth(payments = [], pledgeDate = '') {
  const paidMonths = new Set(
    (payments || [])
      .filter((p) => p.paymentType === 'INTEREST' && p.billingMonth)
      .map((p) => p.billingMonth)
  );

  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 2; // next month (1-indexed)
  if (month > 12) {
    year += 1;
    month = 1;
  }

  if (pledgeDate && /^\d{4}-\d{2}-\d{2}$/.test(pledgeDate)) {
    const [py, pm] = pledgeDate.split('-').map(Number);
    let firstDueY = py;
    let firstDueM = pm + 1;
    if (firstDueM > 12) {
      firstDueY += 1;
      firstDueM = 1;
    }
    if (firstDueY > year || (firstDueY === year && firstDueM > month)) {
      year = firstDueY;
      month = firstDueM;
    }
  }

  for (let i = 0; i < 36; i++) {
    const candidate = `${year}-${String(month).padStart(2, '0')}`;
    if (!paidMonths.has(candidate)) return candidate;
    month += 1;
    if (month > 12) {
      year += 1;
      month = 1;
    }
  }

  return `${year}-${String(month).padStart(2, '0')}`;
}

export function buildInterestReminderMessage(entry, shop = DEFAULT_SHOP) {
  const clientName = entry?.clientName || 'ग्राहक';
  const monthLabel = formatBillingMonthMarathi(entry?.billingMonth);
  const metalText = entry?.metalType === 'SILVER' ? 'चांदी' : 'सोने';
  const website = getWebsiteUrl();
  const phone = shop?.phone || DEFAULT_SHOP.phone;

  return [
    `नमस्कार *${clientName}* जी,`,
    `*${shop?.name || DEFAULT_SHOP.name}* कडून आपले विनम्र स्मरणपत्र!`,
    ``,
    `आपल्या गिरवी (तारण) खात्याचे *${monthLabel}* महिन्याचे व्याज प्रलंबित आहे:`,
    `• पावती क्र.: *${entry.receiptNo}*`,
    `• दागिना: *${entry.itemName}* (${metalText})`,
    `• मुद्दल रक्कम: ${formatCurrency(entry.currentPrincipalAmount ?? entry.principalSnapshot)}`,
    `• मासिक व्याज दर: ${Number(entry.interestRateMonthly || 0)}%`,
    `• प्रलंबित व्याज: *${formatCurrency(entry.interestAmount)}*`,
    ``,
    `कृपया सोयीप्रमाणे लवकरात लवकर हे व्याज जमा करावे ही नम्र विनंती. भरलेले असल्यास कृपया हा मेसेज दुर्लक्षित करावा.`,
    ``,
    `नवीन डिझाईन्स आणि आजचे सोने-चांदीचे दर पाहण्यासाठी भेट द्या:`,
    website,
    ``,
    `सस्नेह,`,
    `*${shop?.name || DEFAULT_SHOP.name}*`,
    `📞 ${phone}`,
  ].join('\n');
}

export function buildInterestReminderWhatsAppUrl(entry, shop = DEFAULT_SHOP) {
  const waPhone = formatWhatsAppPhone(entry?.mobileNumber);
  const message = buildInterestReminderMessage(entry, shop);
  return waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
}
