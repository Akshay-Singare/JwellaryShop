/**
 * Exact decimal/paise arithmetic helpers using BigInt so jewellery price,
 * weight, discount, and savings calculations never suffer from IEEE-754
 * floating-point rounding bugs (e.g. 0.1 + 0.2 or 1.005 rounding errors).
 */

function parseScaledBigInt(value, scale) {
  if (value === null || value === undefined || value === '') return null;
  const raw = String(value).trim();
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return null;

  const negative = raw.startsWith('-');
  const abs = negative ? raw.slice(1) : raw;
  const [intPart, fracPart = ''] = abs.split('.');
  const paddedFrac = (fracPart + '0'.repeat(scale + 1)).slice(0, scale + 1);
  const baseDigits = intPart + paddedFrac.slice(0, scale);
  const roundDigit = Number(paddedFrac[scale]);

  let result = BigInt(baseDigits || '0');
  if (roundDigit >= 5) {
    result += 1n; // HALF_UP rounding
  }
  return negative ? -result : result;
}

export function toPaise(value) {
  return parseScaledBigInt(value, 2);
}

export function fromPaise(paise) {
  return Number(paise) / 100;
}

export function paiseToFixedString(paise) {
  const negative = paise < 0n;
  const abs = negative ? -paise : paise;
  const rupees = abs / 100n;
  const remainder = String(abs % 100n).padStart(2, '0');
  return `${negative ? '-' : ''}${rupees}.${remainder}`;
}

/**
 * Calculates exact per-gram rate for a custom gold purity (karat > 0 and <= 24)
 * from the 24K rate using exact BigInt HALF_UP arithmetic:
 *   rate = gold24k * karat / 24
 */
export function calcCustomGoldRateExact(gold24kRate, karat) {
  const ratePaise = parseScaledBigInt(gold24kRate, 2);
  const karatScaled = parseScaledBigInt(karat, 3); // supports e.g. 14, 15, 16.5, 21.6
  if (
    ratePaise === null ||
    karatScaled === null ||
    ratePaise <= 0n ||
    karatScaled <= 0n ||
    karatScaled > 24000n
  ) {
    return null;
  }
  const denominator = 24000n;
  const numerator = ratePaise * karatScaled;
  const roundedPaise = (numerator + denominator / 2n) / denominator;
  return paiseToFixedString(roundedPaise);
}

export function getRatePerGram(category, purity, rates, customKarat = '') {
  if (!rates) return '';
  if (category === 'Gold') {
    if (purity === '24K') return rates.gold24k ?? '';
    if (purity === '18K') return rates.gold18k ?? '';
    if (purity === 'OTHER') {
      return calcCustomGoldRateExact(rates.gold24k, customKarat) ?? '';
    }
    return rates.gold22k ?? '';
  }
  if (category === 'Silver') return rates.silverPerGram ?? '';
  if (category === 'Platinum') return rates.platinumPerGram ?? '';
  return '';
}

export function getRateLabel(category, purity, customKarat = '') {
  if (category === 'Gold') {
    if (purity === 'OTHER') {
      const k = String(customKarat || '').trim();
      return k ? `Gold ${k}K` : 'Gold (Custom)';
    }
    return `Gold ${purity || '22K'}`;
  }
  if (category === 'Silver') return 'Silver';
  if (category === 'Platinum') return 'Platinum';
  return '';
}

/**
 * Exact HALF_UP calculation: weight (up to 3 decimals) * rate (up to 2 decimals)
 * Returns exact decimal string like "88794.09", or null if inputs are incomplete/zero.
 */
export function calcTotalPriceExact(weightValue, rateValue) {
  const weightMg = parseScaledBigInt(weightValue, 3);
  const ratePaise = parseScaledBigInt(rateValue, 2);
  if (weightMg === null || ratePaise === null || weightMg <= 0n || ratePaise <= 0n) {
    return null;
  }
  const numerator = weightMg * ratePaise;
  const roundedPaise = (numerator + 500n) / 1000n; // Exact HALF_UP
  return paiseToFixedString(roundedPaise);
}

export function isFinalGreaterThanTotal(totalPrice, finalAmount) {
  const totalPaise = toPaise(totalPrice);
  const finalPaise = toPaise(finalAmount);
  if (totalPaise === null || finalPaise === null) return false;
  return finalPaise > totalPaise;
}

export function calcSavingsExact(totalPrice, finalAmount) {
  const totalPaise = toPaise(totalPrice) ?? 0n;
  const finalPaise = toPaise(finalAmount) ?? 0n;
  const isInvalid =
    toPaise(totalPrice) !== null && toPaise(finalAmount) !== null && finalPaise > totalPaise;
  const savedPaise = !isInvalid && totalPaise > finalPaise ? totalPaise - finalPaise : 0n;

  let savingsPct = '0.0';
  if (totalPaise > 0n && savedPaise > 0n) {
    // Basis points (0.01% = 1bp), HALF_UP to 0.1%
    const tenths = (savedPaise * 1000n + totalPaise / 2n) / totalPaise;
    savingsPct = `${tenths / 10n}.${tenths % 10n}`;
  }

  return {
    totalPaise,
    finalPaise,
    savedPaise,
    totalAmount: fromPaise(totalPaise),
    finalAmount: fromPaise(finalPaise),
    savedAmount: fromPaise(savedPaise),
    savingsPct,
    isInvalid,
  };
}

export function sumPaise(values) {
  return values.reduce((acc, v) => acc + (toPaise(v) ?? 0n), 0n);
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitWords(n) {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t]}${o ? ` ${ONES[o]}` : ''}`;
}

function intToIndianWords(num) {
  if (num === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  const hundred = Math.floor(num / 100);
  const rest = num % 100;

  if (crore) parts.push(`${intToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitWords(thousand)} Thousand`);
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (rest) parts.push(twoDigitWords(rest));
  return parts.join(' ');
}

export function amountInWordsINR(paiseBigInt) {
  const totalPaise = paiseBigInt < 0n ? 0n : paiseBigInt;
  const rupees = Number(totalPaise / 100n);
  const paise = Number(totalPaise % 100n);
  if (rupees === 0 && paise === 0) return 'Rupees Zero Only';

  const parts = [];
  if (rupees > 0) parts.push(`Rupees ${intToIndianWords(rupees)}`);
  if (paise > 0) parts.push(`${twoDigitWords(paise)} Paise`);
  return `${parts.join(' and ')} Only`;
}
