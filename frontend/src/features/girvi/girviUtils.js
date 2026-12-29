import { formatCurrency, formatDate } from '../../utils/format';

export const METAL_OPTIONS = [
  { value: 'GOLD', label: 'Gold (सोने)' },
  { value: 'SILVER', label: 'Silver (चांदी)' },
];

export const PURITY_OPTIONS = {
  GOLD: ['24K', '22K (916)', '18K (750)', '14K', 'Other'],
  SILVER: ['999 Fine', '925 Sterling', '800', '700', 'Other'],
};

export const PAYMENT_MODES = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'BANK', label: 'Bank Transfer' },
];

export const PAYMENT_TYPES = [
  { value: 'INTEREST', label: 'Interest Only (व्याज)' },
  { value: 'PRINCIPAL', label: 'Part Principal (मुद्दल)' },
];

export const INTEREST_MODES = [
  { value: 'DAILY', label: 'Exact Daily (दररोज)' },
  { value: 'MONTHLY_CEIL', label: 'Monthly Rounded Up (महिन्यानुसार)' },
  { value: 'MIN_ONE_MONTH', label: 'Minimum 1 Month (किमान १ महिना)' },
];

export const ID_PROOF_TYPES = ['Aadhaar Card', 'PAN Card', 'Voter ID', 'Driving Licence', 'Other'];

export const STATUS_LABELS = {
  ACTIVE: 'Active',
  PARTIAL: 'Partial Paid',
  CLOSED: 'Returned / Closed',
};

export function todayIsoDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatWeight(grams) {
  if (grams === null || grams === undefined || grams === '') return '—';
  const num = Number(grams);
  if (!Number.isFinite(num)) return '—';
  return `${num.toFixed(3)} g`;
}

export function daysBetween(startIso, endIso) {
  if (!startIso || !endIso) return 0;
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.max(Math.round((end.getTime() - start.getTime()) / 86400000), 0);
}

export function calculateInterest(principal, monthlyRatePercent, days, mode = 'DAILY') {
  const p = Number(principal) || 0;
  const r = Number(monthlyRatePercent) || 0;
  const d = Math.max(Number(days) || 0, 0);
  if (p <= 0 || r <= 0) return 0;

  let effectiveMonths;
  if (mode === 'MONTHLY_CEIL') {
    effectiveMonths = Math.max(Math.ceil(d / 30), 1);
  } else if (mode === 'MIN_ONE_MONTH') {
    effectiveMonths = Math.max(d, 30) / 30;
  } else {
    effectiveMonths = d / 30;
  }

  return Math.round(((p * r) / 100) * effectiveMonths * 100) / 100;
}

export function interestModeLabel(mode) {
  return INTEREST_MODES.find((m) => m.value === mode)?.label || mode || 'Exact Daily';
}

export function metalLabel(metal) {
  return metal === 'SILVER' ? 'Silver (चांदी)' : 'Gold (सोने)';
}

export function formatWhatsAppPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

export function getWebsiteUrl() {
  const envUrl = (import.meta.env.VITE_WEBSITE_URL || '').trim().replace(/\/+$/, '');
  const isLocal = (u) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(u);
  if (envUrl && !isLocal(envUrl)) return envUrl;
  return 'https://jwellary-shop-six.vercel.app';
}

export const DEFAULT_SHOP = {
  name: 'श्री महाविष्णु ज्वेलर्स',
  tagline: 'Fine Gold · Silver',
  address: 'अपना कॉर्नर, हनुमान मंदिराजवळ, खंडोबा बाजार, परभणी - 431401',
  phone: '7888255432, 8830473483',
  gstin: '',
};

const OLD_ENGLISH_ADDRESS_RE = /apna\s+corner.*parbhani/i;

export function resolveShopInfo(settings) {
  if (!settings) return DEFAULT_SHOP;
  const rawAddress = String(settings.address || '').trim();
  const address =
    !rawAddress || OLD_ENGLISH_ADDRESS_RE.test(rawAddress)
      ? DEFAULT_SHOP.address
      : rawAddress;

  const rawPhone = String(settings.phone || '').trim();
  const phone = !rawPhone
    ? DEFAULT_SHOP.phone
    : rawPhone.includes('8830473483')
    ? rawPhone
    : `${rawPhone}, 8830473483`;

  return {
    name: settings.shopName || DEFAULT_SHOP.name,
    tagline: settings.tagline || DEFAULT_SHOP.tagline,
    address,
    phone,
    gstin: settings.gstin || '',
  };
}

export function buildGirviWhatsAppMessage(record, receiptKind, shop) {
  const name = record?.clientName || 'ग्राहक';
  const website = getWebsiteUrl();
  const phone = shop?.phone || '7888255432, 8830473483';
  const isRelease = receiptKind === 'release';

  if (isRelease) {
    return [
      `नमस्कार *${name}* जी,`,
      `*श्री महाविष्णु ज्वेलर्स* मध्ये आपले स्वागत व मनापासून धन्यवाद!`,
      ``,
      `आपली गिरवी पावती क्र. *${record.receiptNo}* (${record.itemName}) पूर्णपणे सोडवण्यात आली असून आपले दागिने सुखरूप परत देण्यात आले आहेत.`,
      `सोडवणूक तारीख: ${formatDate(record.releaseDate || todayIsoDate())}`,
      `एकूण भरलेली रक्कम: *${formatCurrency(record.totalPaid || 0)}*`,
      ``,
      `आपली *सोडवणूक पावती PDF* या मेसेजसोबत जोडली आहे.`,
      ``,
      `नवीन डिझाईन्स आणि आजचे सोने-चांदीचे दर पाहण्यासाठी भेट द्या:`,
      website,
      ``,
      `सस्नेह,`,
      `*श्री महाविष्णु ज्वेलर्स*`,
      `📞 ${phone}`,
    ].join('\n');
  }

  return [
    `नमस्कार *${name}* जी,`,
    `*श्री महाविष्णु ज्वेलर्स* मध्ये आपले स्वागत व विश्वासाबद्दल धन्यवाद!`,
    ``,
    `आपली *गिरवी (तारण) पावती* नोंदवण्यात आली आहे:`,
    `• पावती क्र.: *${record.receiptNo}*`,
    `• दागिना: ${record.itemName} (${record.metalType === 'SILVER' ? 'चांदी' : 'सोने'}${record.netWeightGrams ? ` · ${formatWeight(record.netWeightGrams)}` : ''})`,
    `• दिलेली रक्कम: *${formatCurrency(record.principalAmount)}*`,
    `• मासिक व्याज दर: *${Number(record.interestRateMonthly || 0)}%*`,
    `• तारीख: ${formatDate(record.pledgeDate)}`,
    ``,
    `आपली डिजिटल *गिरवी पावती PDF* या मेसेजसोबत जोडली आहे.`,
    ``,
    `नवीन डिझाईन्स आणि आजचे सोने-चांदीचे दर पाहण्यासाठी भेट द्या:`,
    website,
    ``,
    `सस्नेह,`,
    `*श्री महाविष्णु ज्वेलर्स*`,
    `📞 ${phone}`,
  ].join('\n');
}
