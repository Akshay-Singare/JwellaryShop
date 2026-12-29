import { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { api } from '../api';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';
import {
  amountInWordsINR,
  calcSavingsExact,
  calcTotalPriceExact,
  fromPaise,
  getRateLabel,
  getRatePerGram,
  isFinalGreaterThanTotal,
  paiseToFixedString,
  sumPaise,
  toPaise,
} from '../utils/pricing';
import WhatsAppIcon from './WhatsAppIcon';

const ITEM_CATEGORIES = ['Gold', 'Silver', 'Diamond', 'Other'];
const GOLD_PURITIES = [
  { id: '24K', label: '24K Gold' },
  { id: '22K', label: '22K Gold' },
  { id: '18K', label: '18K Gold' },
  { id: 'OTHER', label: 'Other' },
];
const DEFAULT_REPORT_NOTE = '';

const DEFAULT_SHOP = {
  name: 'MJ JEWELLERS',
  tagline: 'Fine Gold · Silver',
  address: 'Apna Corner, Near Hanuman Mandir, Khandoba Bazar, Parbhani - 431401',
  phone: '7888255432, 8830473483',
  email: '',
  gstin: '',
};

function createEmptyItem() {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    category: 'Gold',
    purity: '22K',
    customKarat: '',
    weightGrams: '',
    totalPrice: '',
    finalAmount: '',
  };
}

function createInitialItems(customer) {
  if (
    customer &&
    (customer.reportItemName ||
      customer.reportTotalPrice != null ||
      customer.reportFinalAmount != null ||
      customer.reportWeightGrams != null)
  ) {
    return [
      {
        id: `saved-${customer.id || Date.now()}`,
        name: customer.reportItemName || '',
        category: customer.reportCategory || 'Gold',
        purity: '22K',
        customKarat: '',
        weightGrams: customer.reportWeightGrams ?? '',
        totalPrice: customer.reportTotalPrice ?? '',
        finalAmount: customer.reportFinalAmount ?? '',
      },
    ];
  }
  return [createEmptyItem()];
}

function makeReportNo() {
  const d = new Date();
  const y = String(d.getFullYear()).slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const suffix = String(d.getTime()).slice(-4);
  return `MJ-${y}${m}${day}-${suffix}`;
}

function formatWhatsAppPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

function PinIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.37 1.9.72 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.35 1.85.6 2.81.72A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

export default function ReportModal({ customer, onClose, onReportSaved, notify }) {
  const reportRef = useRef(null);

  const [shop, setShop] = useState(DEFAULT_SHOP);
  const [customerName, setCustomerName] = useState(customer?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(customer?.mobileNumber || '');
  const [reportDate, setReportDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reportNo] = useState(makeReportNo);
  const [note, setNote] = useState(customer?.reportNote || DEFAULT_REPORT_NOTE);
  const [items, setItems] = useState(() => createInitialItems(customer));

  const [ratesLoading, setRatesLoading] = useState(true);
  const [ratesMeta, setRatesMeta] = useState(null);
  const [ratesEdited, setRatesEdited] = useState(false);
  const [rates, setRates] = useState({
    gold24k: '',
    gold22k: '',
    gold18k: '',
    silverPerGram: '',
  });

  const [busyAction, setBusyAction] = useState('');
  const [savedPath, setSavedPath] = useState(customer?.reportPdfPath || '');
  const [saveError, setSaveError] = useState('');
  const [whatsAppLink, setWhatsAppLink] = useState('');
  const [whatsAppConfigured, setWhatsAppConfigured] = useState(false);
  const [readyShareFile, setReadyShareFile] = useState(null);
  const [imageCopied, setImageCopied] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getWhatsAppStatus()
      .then((res) => {
        if (active) setWhatsAppConfigured(Boolean(res?.configured));
      })
      .catch(() => {
        if (active) setWhatsAppConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function updateShop(field, value) {
    setShop((prev) => ({ ...prev, [field]: value }));
  }

  useEffect(() => {
    let active = true;
    api
      .getSettings()
      .then((res) => {
        if (!active || !res) return;
        setShop({
          name: res.shopName || DEFAULT_SHOP.name,
          tagline: res.tagline || '',
          address: res.address || '',
          phone: res.phone || '',
          email: res.email || '',
          gstin: res.gstin || '',
        });
      })
      .catch(() => {
        // Keep DEFAULT_SHOP fallback if offline
      });
    return () => {
      active = false;
    };
  }, []);

  function applyRates(res) {
    setRatesMeta(res);
    setRatesEdited(false);
    if (res?.available) {
      setRates({
        gold24k: res.gold24kPerGram ?? '',
        gold22k: res.gold22kPerGram ?? '',
        gold18k: res.gold18kPerGram ?? '',
        silverPerGram: res.silverPerGram ?? '',
      });
    }
  }

  useEffect(() => {
    let active = true;
    api
      .getMetalRates()
      .then((res) => {
        if (!active) return;
        applyRates(res);
      })
      .catch(() => {
        if (!active) return;
        setRatesMeta({
          available: false,
          note: 'Unable to fetch live rates right now. You can enter rates manually.',
        });
      })
      .finally(() => {
        if (active) setRatesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function refreshRates() {
    setRatesLoading(true);
    try {
      const res = await api.getMetalRates();
      applyRates(res);
      notify?.('Showroom rates reloaded.', 'success');
    } catch {
      setRatesMeta({
        available: false,
        note: 'Unable to reload saved rates right now. You can enter rates manually.',
      });
    } finally {
      setRatesLoading(false);
    }
  }

  function updateItem(id, field, value) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, [field]: value };
        if (
          field === 'weightGrams' ||
          field === 'category' ||
          field === 'purity' ||
          field === 'customKarat'
        ) {
          const rate = getRatePerGram(next.category, next.purity, rates, next.customKarat);
          const calc = calcTotalPriceExact(next.weightGrams, rate);
          if (calc !== null) {
            next.totalPrice = calc;
          }
        }
        return next;
      })
    );
  }

  function recalcItemFromRate(id) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const rate = getRatePerGram(item.category, item.purity, rates, item.customKarat);
        const calc = calcTotalPriceExact(item.weightGrams, rate);
        return calc !== null ? { ...item, totalPrice: calc } : item;
      })
    );
  }

  function addItem() {
    setItems((prev) => [...prev, createEmptyItem()]);
  }

  function removeItem(id) {
    setItems((prev) => (prev.length === 1 ? prev : prev.filter((item) => item.id !== id)));
  }

  function updateRate(field, value) {
    setRatesEdited(true);
    const nextRates = { ...rates, [field]: value };
    setRates(nextRates);
    setItems((prev) =>
      prev.map((item) => {
        const rate = getRatePerGram(item.category, item.purity, nextRates, item.customKarat);
        const calc = calcTotalPriceExact(item.weightGrams, rate);
        return calc !== null ? { ...item, totalPrice: calc } : item;
      })
    );
  }

  const totalPricePaise = sumPaise(items.map((item) => item.totalPrice));
  const finalAmountPaise = sumPaise(items.map((item) => item.finalAmount));
  const totalPriceSum = fromPaise(totalPricePaise);
  const finalAmountSum = fromPaise(finalAmountPaise);
  const hasInvalidItemPrice = items.some((item) =>
    isFinalGreaterThanTotal(item.totalPrice, item.finalAmount)
  );
  const totalsSavings = calcSavingsExact(
    paiseToFixedString(totalPricePaise),
    paiseToFixedString(finalAmountPaise)
  );
  const totalSavings = totalsSavings.savedAmount;
  const savingsPct = totalsSavings.savingsPct;

  const silverRatePaise = toPaise(rates.silverPerGram);
  const silverPerKg = silverRatePaise !== null && silverRatePaise > 0n ? fromPaise(silverRatePaise * 1000n) : null;

  const hasShopContact = Boolean(
    shop.address.trim() || shop.phone.trim() || shop.email.trim() || shop.gstin.trim()
  );

  async function generatePavtiCanvas() {
    const element = reportRef.current;
    if (!element) throw new Error('Pavti preview is not ready.');

    return html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
    });
  }

  async function generatePdfBlob() {
    const canvas = await generatePavtiCanvas();
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const usableWidth = pageWidth - margin * 2;
    const usableHeight = pageHeight - margin * 2;

    let renderWidth = usableWidth;
    let renderHeight = (canvas.height * renderWidth) / canvas.width;
    if (renderHeight > usableHeight) {
      renderHeight = usableHeight;
      renderWidth = (canvas.width * renderHeight) / canvas.height;
    }
    const offsetX = (pageWidth - renderWidth) / 2;
    pdf.addImage(imgData, 'JPEG', offsetX, margin, renderWidth, renderHeight, undefined, 'FAST');

    return pdf.output('blob');
  }

  function triggerDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function savePdfToServer() {
    setSaveError('');
    const pdfBlob = await generatePdfBlob();
    const safeName = (customerName || 'customer').replace(/[^A-Za-z0-9_-]+/g, '_');
    const fileName = `MJ-Pavti-${reportNo}-${safeName}.pdf`;

    if (!customer?.id) {
      return { pdfBlob, fileName, updated: null };
    }

    const updated = await api.uploadCustomerReport(customer.id, pdfBlob, reportNo, fileName);
    if (updated?.reportPdfPath) {
      setSavedPath(updated.reportPdfPath);
    }
    onReportSaved?.(updated);
    return { pdfBlob, fileName, updated };
  }

  function getWebsiteUrl() {
    const fallbackUrl = 'https://jwellary-shop-2uooffyje-projects-a003.vercel.app';
    const envUrl = (import.meta.env.VITE_WEBSITE_URL || '').trim().replace(/\/+$/, '');
    const isLocalUrl = (u) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(u);

    if (envUrl) {
      const normalized = envUrl.startsWith('http') ? envUrl : `https://${envUrl}`;
      if (!isLocalUrl(normalized)) return normalized;
    }

    const raw = (shop.email || '').trim().replace(/\/+$/, '');
    if (raw && !raw.includes('@') && raw.includes('.')) {
      const normalized = raw.startsWith('http') ? raw : `https://${raw}`;
      if (!isLocalUrl(normalized)) return normalized;
    }

    if (typeof window !== 'undefined' && !isLocalUrl(window.location.origin)) {
      return window.location.origin;
    }

    return fallbackUrl;
  }

  function buildWhatsAppGreeting() {
    const marathiBrand = 'श्री महाविष्णु ज्वेलर्स';
    const marathiAddress = 'अपना कॉर्नर, हनुमान मंदिराजवळ, खंडोबा बाजार, परभणी - 431401';
    const displayAddress =
      shop.address && !/apna\s+corner.*parbhani/i.test(shop.address)
        ? shop.address.trim()
        : marathiAddress;
    const websiteUrl = getWebsiteUrl();
    const lines = [
      `✨ *${marathiBrand}* ✨`,
      ``,
      `नमस्कार *${customerName || 'ग्राहक'}*,`,
      `*${marathiBrand}* वर विश्वास दाखवून खरेदी केल्याबद्दल मनःपूर्वक धन्यवाद! 🙏`,
      `आपल्या शुभप्रसंगी हे दागिने आनंद व समृद्धी घेऊन येवोत, हीच सदिच्छा.`,
      ``,
      `📄 आपली डिजिटल पावती PDF (क्र.: *${reportNo}*) या संदेशासोबत जोडली आहे.`,
      ``,
      `✨ आमचे नवनवीन दागिने आणि आजचे थेट सोने-चांदीचे दर पहा:`,
      websiteUrl,
      ``,
      `आपले स्नेही,`,
      `*${marathiBrand}*`,
      `📍 ${displayAddress}`,
    ];
    if (shop.phone) {
      lines.push(`📞 ${shop.phone}`);
    }
    return lines.join('\n');
  }

  async function handleSavePdfOnly() {
    if (hasInvalidItemPrice) {
      const msg = 'Final price cannot be greater than total price.';
      setSaveError(msg);
      notify?.(msg, 'error');
      return;
    }
    setBusyAction('save');
    try {
      const { pdfBlob, fileName } = await savePdfToServer();
      triggerDownload(pdfBlob, fileName);
      notify?.('Pavti PDF saved and downloaded.', 'success');
    } catch (err) {
      setSaveError(err.message);
      notify?.(err.message, 'error');
    } finally {
      setBusyAction('');
    }
  }

  async function shareReadyFileNow() {
    if (!readyShareFile) return;
    const greeting = buildWhatsAppGreeting();
    try {
      await navigator.share({
        title: `${shop.name || 'MJ JEWELLERS'} Pavti`,
        text: greeting,
        files: [readyShareFile],
      });
      setReadyShareFile(null);
      notify?.('Pavti PDF shared with website link!', 'success');
    } catch (err) {
      if (err?.name !== 'AbortError') {
        notify?.('Your browser blocked direct PDF sharing — press Ctrl + V in WhatsApp or click Save PDF.', 'error');
      }
    }
  }

  async function handleWhatsAppShare() {
    if (hasInvalidItemPrice) {
      const msg = 'Final price cannot be greater than total price.';
      setSaveError(msg);
      notify?.(msg, 'error');
      return;
    }

    const effectivePhone = customerPhone || customer?.mobileNumber || '';
    const waPhone = formatWhatsAppPhone(effectivePhone);
    const safeName = (customerName || 'customer').replace(/[^A-Za-z0-9_-]+/g, '_');
    const fileName = `MJ-Pavti-${reportNo}-${safeName}.pdf`;

    // 1. If Meta WhatsApp Business Cloud API is configured, send PDF bytes directly in memory
    if (whatsAppConfigured && customer?.id) {
      if (!waPhone) {
        const msg = 'Enter a valid 10-digit customer phone number to send directly on WhatsApp.';
        setSaveError(msg);
        notify?.(msg, 'error');
        return;
      }
      setBusyAction('whatsapp');
      try {
        const pdfBlob = await generatePdfBlob();
        const caption = [
          `Namaste ${customerName || 'Valued Customer'},`,
          `Thank you for shopping with ${shop.name || 'MJ JEWELLERS'}!`,
          `Here is your Pavti PDF (No: ${reportNo}, Date: ${formatDate(reportDate)}).`,
          `Visit our website: ${getWebsiteUrl()}`,
        ].join('\n');
        await api.sendPavtiViaWhatsApp(customer.id, pdfBlob, {
          phone: waPhone,
          caption,
          fileName,
        });
        notify?.('Pavti PDF sent directly to customer on WhatsApp!', 'success');
      } catch (err) {
        setSaveError(err.message);
        notify?.(err.message, 'error');
      } finally {
        setBusyAction('');
      }
      return;
    }

    setBusyAction('whatsapp');
    setSaveError('');
    setImageCopied(false);

    // Check if this browser supports native PDF file sharing (works on mobile & supported desktop browsers)
    const probeFile =
      typeof File === 'function'
        ? new File(['%PDF-1.4'], 'probe.pdf', { type: 'application/pdf' })
        : null;
    const browserCanSharePdf =
      probeFile !== null &&
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [probeFile] });

    // Open WhatsApp tab synchronously if we will fall back to WhatsApp Web (avoids popup blocker)
    const waPopup = !browserCanSharePdf ? window.open('about:blank', '_blank') : null;

    try {
      const greeting = buildWhatsAppGreeting();
      const waUrl = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(greeting)}`
        : `https://wa.me/?text=${encodeURIComponent(greeting)}`;
      setWhatsAppLink(waUrl);

      // 2. Try native Web Share API with the ACTUAL generated PDF file + website link
      // (omitting separate `url` prevents WhatsApp from duplicating the website link)
      if (browserCanSharePdf) {
        const pdfBlob = await generatePdfBlob();
        const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });
        try {
          await navigator.share({
            title: `${shop.name || 'MJ JEWELLERS'} Pavti`,
            text: greeting,
            files: [pdfFile],
          });
          setReadyShareFile(null);
          notify?.('Pavti PDF shared with website link!', 'success');
          return;
        } catch (shareErr) {
          if (shareErr?.name === 'AbortError') return;
          // If browser expired the click gesture during rendering, keep the PDF ready for instant 1-click share
          setReadyShareFile(pdfFile);
          notify?.('Pavti PDF is ready! Click "Send PDF Now" to share it directly.', 'info');
          return;
        }
      }

      // 3. Fallback when browser lacks PDF Web Share API:
      // Copy the crisp Pavti PNG image to clipboard so Admin can press Ctrl + V in WhatsApp Web (no disk save!)
      let copied = false;
      if (typeof ClipboardItem === 'function' && navigator.clipboard?.write) {
        try {
          const canvas = await generatePavtiCanvas();
          const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
          if (pngBlob) {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
            copied = true;
            setImageCopied(true);
          }
        } catch {
          copied = false;
        }
      }

      if (waPopup && !waPopup.closed) {
        waPopup.location.href = waUrl;
      } else {
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      }

      notify?.(
        copied
          ? 'Pavti copied to clipboard & WhatsApp opened! Press Ctrl + V in the chat to paste the Pavti.'
          : 'WhatsApp opened with your website link. Click Save PDF to attach the file.',
        'success'
      );
    } catch (err) {
      if (waPopup && !waPopup.closed) waPopup.close();
      if (err?.name === 'AbortError') return;
      setSaveError(err.message);
      notify?.(err.message, 'error');
    } finally {
      setBusyAction('');
    }
  }

  const savedPdfUrl = customer?.id && savedPath ? api.getCustomerReportUrl(customer.id) : '';
  const shopInitials = (shop.name || 'MJ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create Customer Pavti">
      <div className="report-modal">
        <div className="modal-header">
          <div>
            <h2>Create Pavti — {customerName || 'Customer'}</h2>
            <p className="muted">Save or share the branded MJ Jewellers Pavti as a PDF on WhatsApp</p>
          </div>
          <div className="action-row action-row-wrap">
            <button
              type="button"
              className="btn btn-whatsapp btn-sm btn-with-icon"
              onClick={handleWhatsAppShare}
              disabled={Boolean(busyAction)}
            >
              <WhatsAppIcon size={15} />
              <span>{busyAction === 'whatsapp' ? 'Preparing...' : 'Share on WhatsApp'}</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleSavePdfOnly}
              disabled={Boolean(busyAction)}
            >
              {busyAction === 'save' ? 'Saving...' : 'Save PDF'}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        {(savedPath || saveError || whatsAppLink || readyShareFile) && (
          <div className="report-status-strip">
            {saveError && <span className="field-error">Error: {saveError}</span>}
            {readyShareFile && (
              <button
                type="button"
                className="btn btn-whatsapp btn-xs btn-with-icon"
                onClick={shareReadyFileNow}
              >
                <WhatsAppIcon size={13} />
                <span>Send PDF Now</span>
              </button>
            )}
            {savedPath && (
              <span className="saved-path-badge">
                Saved Pavti PDF: <code>{savedPath}</code>{' '}
                {savedPdfUrl && (
                  <a href={savedPdfUrl} target="_blank" rel="noreferrer" className="link-btn">
                    Open PDF
                  </a>
                )}
              </span>
            )}
            {whatsAppLink && (
              <span className="wa-attach-hint">
                {imageCopied
                  ? 'Pavti copied — press Ctrl + V in WhatsApp to attach it. '
                  : 'WhatsApp opened — '}
                <a href={whatsAppLink} target="_blank" rel="noreferrer" className="link-btn">
                  Re-open WhatsApp
                </a>
              </span>
            )}
          </div>
        )}

        <div className="report-modal-body">
          {/* Left: Editable Form */}
          <div className="report-editor">
            <div className="editor-section">
              <div className="section-head-inline">
                <h3>Shop Details (For This Pavti)</h3>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="shop-name">Shop Name</label>
                  <input
                    id="shop-name"
                    className="input"
                    value={shop.name}
                    onChange={(e) => updateShop('name', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="shop-phone">Shop Phone No.</label>
                  <input
                    id="shop-phone"
                    className="input"
                    placeholder="+91 98765 43210"
                    value={shop.phone}
                    onChange={(e) => updateShop('phone', e.target.value)}
                  />
                </div>
                <div className="field field-full">
                  <label htmlFor="shop-tagline">Tagline</label>
                  <input
                    id="shop-tagline"
                    className="input"
                    value={shop.tagline}
                    onChange={(e) => updateShop('tagline', e.target.value)}
                  />
                </div>
                <div className="field field-full">
                  <label htmlFor="shop-address">Shop Location / Address</label>
                  <textarea
                    id="shop-address"
                    rows="2"
                    className="input"
                    placeholder="Enter shop address, city, Maharashtra, pincode..."
                    value={shop.address}
                    onChange={(e) => updateShop('address', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="shop-email">Email / Website</label>
                  <input
                    id="shop-email"
                    className="input"
                    placeholder="Optional"
                    value={shop.email}
                    onChange={(e) => updateShop('email', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="shop-gstin">GSTIN / Reg. No.</label>
                  <input
                    id="shop-gstin"
                    className="input"
                    placeholder="Optional"
                    value={shop.gstin}
                    onChange={(e) => updateShop('gstin', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="editor-section">
              <h3>Customer Details</h3>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="rep-name">Customer Name</label>
                  <input
                    id="rep-name"
                    className="input"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="rep-phone">Phone No.</label>
                  <input
                    id="rep-phone"
                    className="input"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="rep-date">Pavti Date</label>
                  <input
                    id="rep-date"
                    type="date"
                    className="input"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="editor-section">
              <div className="section-head-inline">
                <h3>Today&apos;s Rates — Maharashtra (INR/g)</h3>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  onClick={refreshRates}
                  disabled={ratesLoading}
                >
                  {ratesLoading ? 'Loading...' : 'Reload Rates'}
                </button>
              </div>
              {ratesMeta?.note && <p className="rate-note">{ratesMeta.note}</p>}
              <div className="form-grid rates-input-grid">
                <div className="field">
                  <label htmlFor="rate-gold24">Gold 24K (₹/g)</label>
                  <input
                    id="rate-gold24"
                    type="number"
                    step="0.01"
                    className="input"
                    value={rates.gold24k}
                    onChange={(e) => updateRate('gold24k', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="rate-gold22">Gold 22K (₹/g)</label>
                  <input
                    id="rate-gold22"
                    type="number"
                    step="0.01"
                    className="input"
                    value={rates.gold22k}
                    onChange={(e) => updateRate('gold22k', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="rate-gold18">Gold 18K (₹/g)</label>
                  <input
                    id="rate-gold18"
                    type="number"
                    step="0.01"
                    className="input"
                    value={rates.gold18k}
                    onChange={(e) => updateRate('gold18k', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="rate-silver">Silver (₹/g)</label>
                  <input
                    id="rate-silver"
                    type="number"
                    step="0.01"
                    className="input"
                    value={rates.silverPerGram}
                    onChange={(e) => updateRate('silverPerGram', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="editor-section">
              <div className="section-head-inline">
                <h3>Items</h3>
                <button type="button" className="btn btn-outline btn-xs" onClick={addItem}>
                  + Add Item
                </button>
              </div>
              <div className="report-items-editor">
                {items.map((item, idx) => {
                  const activeRate = getRatePerGram(item.category, item.purity, rates, item.customKarat);
                  const activeLabel = getRateLabel(item.category, item.purity, item.customKarat);
                  const customKaratInvalid =
                    item.category === 'Gold' &&
                    item.purity === 'OTHER' &&
                    item.customKarat !== '' &&
                    (Number(item.customKarat) <= 0 ||
                      Number(item.customKarat) > 24 ||
                      Number.isNaN(Number(item.customKarat)));
                  const exactCalcTotal = calcTotalPriceExact(item.weightGrams, activeRate);
                  const hasWeight = Number(item.weightGrams) > 0;
                  const itemInvalid = isFinalGreaterThanTotal(item.totalPrice, item.finalAmount);
                  return (
                  <div className="item-editor-card" key={item.id}>
                    <div className="item-editor-top">
                      <strong>Item #{idx + 1}</strong>
                      {items.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-danger btn-xs"
                          onClick={() => removeItem(item.id)}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="form-grid">
                      <div className="field">
                        <label>Name of Thing</label>
                        <input
                          className="input"
                          placeholder="e.g. Gold Necklace"
                          value={item.name}
                          onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label>Category</label>
                        <select
                          className="input"
                          value={item.category}
                          onChange={(e) => updateItem(item.id, 'category', e.target.value)}
                        >
                          {ITEM_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      {item.category === 'Gold' && (
                        <>
                          <div className="field">
                            <label>Gold Purity</label>
                            <select
                              className="input"
                              value={item.purity || '22K'}
                              onChange={(e) => updateItem(item.id, 'purity', e.target.value)}
                            >
                              {GOLD_PURITIES.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          {item.purity === 'OTHER' && (
                            <div className="field">
                              <label>Custom Purity (K)</label>
                              <input
                                type="number"
                                step="0.1"
                                min="0.1"
                                max="24"
                                className="input"
                                placeholder="e.g. 15"
                                value={item.customKarat || ''}
                                onChange={(e) => updateItem(item.id, 'customKarat', e.target.value)}
                              />
                              {customKaratInvalid && (
                                <span className="field-error">Enter purity between 0.1 and 24 K.</span>
                              )}
                            </div>
                          )}
                        </>
                      )}
                      <div className="field">
                        <label>Weight (g)</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          className="input"
                          placeholder="Enter weight to auto-calc"
                          value={item.weightGrams}
                          onChange={(e) => updateItem(item.id, 'weightGrams', e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <div className="label-with-action">
                          <label>Total Price (₹)</label>
                          {exactCalcTotal !== null && (
                            <button
                              type="button"
                              className="link-btn tiny-link"
                              onClick={() => recalcItemFromRate(item.id)}
                            >
                              Auto-calc
                            </button>
                          )}
                        </div>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="input"
                          placeholder={
                            toPaise(activeRate) > 0n
                              ? 'Auto-calculated from weight'
                              : 'Enter total price manually'
                          }
                          value={item.totalPrice}
                          onChange={(e) => updateItem(item.id, 'totalPrice', e.target.value)}
                        />
                        {exactCalcTotal !== null ? (
                          <span className="calc-hint">
                            {activeLabel}: {formatCurrency(activeRate)}/g × {item.weightGrams} g ={' '}
                            {formatCurrency(exactCalcTotal)}
                          </span>
                        ) : (
                          hasWeight && (
                            <span className="calc-hint">
                              No rate available — enter total &amp; final price manually.
                            </span>
                          )
                        )}
                      </div>
                      <div className="field">
                        <label>Final Amount (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="input"
                          placeholder="Final Payable"
                          value={item.finalAmount}
                          onChange={(e) => updateItem(item.id, 'finalAmount', e.target.value)}
                        />
                        {itemInvalid && (
                          <span className="field-error">
                            Final price cannot be greater than total price.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>

            <div className="editor-section">
              <div className="field">
                <label htmlFor="rep-note">Pavti Message / Note</label>
                <textarea
                  id="rep-note"
                  rows="2"
                  className="input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Right: Luxury Showroom-Grade Report Preview */}
          <div className="report-preview-wrap">
            <p className="mobile-scroll-hint">Swipe left or right to preview the full Pavti PDF</p>
            <article className="mj-report-card" id="printable-report" ref={reportRef}>
              <div className="mj-top-accent" />

              <div className="mj-report-header">
                <div className="mj-brand-lockup">
                  <div className="mj-emblem">{shopInitials || 'MJ'}</div>
                  <div>
                    <div className="mj-brand-title">{shop.name || 'MJ JEWELLERS'}</div>
                    <div className="mj-brand-tagline">
                      {shop.tagline || 'Fine Gold · Silver'}
                    </div>
                  </div>
                </div>
                <div className="mj-report-meta">
                  <div className="mj-doc-badge-row">
                    <span className="mj-doc-badge">PAVTI</span>
                  </div>
                  <div>
                    <span>Pavti No:</span> <strong>{reportNo}</strong>
                  </div>
                  <div>
                    <span>Date:</span> <strong>{formatDate(reportDate)}</strong>
                  </div>
                </div>
              </div>

              {hasShopContact && (
                <div className="mj-shop-bar">
                  {shop.address.trim() && (
                    <span className="mj-shop-item">
                      <PinIcon />
                      <span>{shop.address.trim()}</span>
                    </span>
                  )}
                  {shop.phone.trim() && (
                    <span className="mj-shop-item">
                      <PhoneIcon />
                      <span>{shop.phone.trim()}</span>
                    </span>
                  )}
                  {shop.email.trim() && (
                    <span className="mj-shop-item">
                      <MailIcon />
                      <span>{shop.email.trim()}</span>
                    </span>
                  )}
                  {shop.gstin.trim() && (
                    <span className="mj-shop-gstin">{shop.gstin.trim()}</span>
                  )}
                </div>
              )}

              {/* Live Metal Rates Strip */}
              <div className="mj-rates-strip">
                <div className="mj-rates-title">
                  <span>Today&apos;s Live Rates — Maharashtra</span>
                  <span className="mj-rates-time">
                    {ratesLoading
                      ? 'Loading live rates...'
                      : ratesEdited
                      ? 'Custom showroom rate'
                      : ratesMeta?.updatedAt
                      ? `Updated: ${formatDateTime(ratesMeta.updatedAt)}`
                      : ''}
                  </span>
                </div>
                <div className="mj-rates-grid">
                  <div className="mj-rate-box mj-rate-gold">
                    <span>Gold 24K</span>
                    <strong>{rates.gold24k !== '' ? `${formatCurrency(rates.gold24k)}/g` : '—'}</strong>
                  </div>
                  <div className="mj-rate-box mj-rate-gold">
                    <span>Gold 22K</span>
                    <strong>{rates.gold22k !== '' ? `${formatCurrency(rates.gold22k)}/g` : '—'}</strong>
                  </div>
                  <div className="mj-rate-box mj-rate-gold">
                    <span>Gold 18K</span>
                    <strong>{rates.gold18k !== '' ? `${formatCurrency(rates.gold18k)}/g` : '—'}</strong>
                  </div>
                  <div className="mj-rate-box mj-rate-silver">
                    <span>Silver</span>
                    <strong>
                      {rates.silverPerGram !== '' ? `${formatCurrency(rates.silverPerGram)}/g` : '—'}
                    </strong>
                    {silverPerKg !== null && <small>{formatCurrency(silverPerKg)}/kg</small>}
                  </div>
                </div>
              </div>

              {/* Customer Info */}
              <div className="mj-customer-strip">
                <div>
                  <span className="mj-strip-label">Prepared For</span>
                  <strong className="mj-customer-name">{customerName || 'Valued Customer'}</strong>
                </div>
                <div>
                  <span className="mj-strip-label">Customer Phone</span>
                  <strong>{customerPhone || '—'}</strong>
                </div>
                <div>
                  <span className="mj-strip-label">Pavti Date</span>
                  <strong>{formatDate(reportDate)}</strong>
                </div>
              </div>

              {/* Items Table */}
              <div className="table-wrap">
                <table className="mj-items-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Item Name</th>
                      <th>Category</th>
                      <th>Weight</th>
                      <th className="num-col">Total Price</th>
                      <th className="num-col">Final Amount</th>
                      <th className="num-col">You Save</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => {
                      const rowCalc = calcSavingsExact(item.totalPrice, item.finalAmount);
                      const tp = rowCalc.totalAmount;
                      const fa = rowCalc.finalAmount;
                      const saved = rowCalc.savedAmount;
                      return (
                        <tr key={item.id}>
                          <td>{idx + 1}</td>
                          <td>
                            <strong>{item.name || '—'}</strong>
                          </td>
                          <td>
                            <span className="mj-cat-pill">{item.category}</span>
                          </td>
                          <td>{item.weightGrams ? `${item.weightGrams} g` : '—'}</td>
                          <td className="num-col">
                            {tp > 0 ? (
                              <span className={saved > 0 ? 'strike-price' : ''}>
                                {formatCurrency(tp)}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="num-col">
                            <strong>{fa > 0 ? formatCurrency(fa) : '—'}</strong>
                          </td>
                          <td className="num-col">
                            {saved > 0 ? (
                              <span className="save-pill">{formatCurrency(saved)}</span>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Clean Showroom Summary */}
              <div className="mj-summary-grid">
                <div className="mj-summary-left">
                  <div className="mj-words-box">
                    <span className="mj-strip-label">Amount In Words</span>
                    <strong className="mj-words-text">{amountInWordsINR(finalAmountPaise)}</strong>
                  </div>
                  {note.trim() && (
                    <div className="mj-note-clean">
                      <span className="mj-strip-label">Note</span>
                      <p>{note.trim()}</p>
                    </div>
                  )}
                </div>

                <div className="mj-totals-box-clean">
                  <div className="mj-totals-row">
                    <span>Total Price</span>
                    <strong className={totalSavings > 0 ? 'strike-price' : ''}>
                      {formatCurrency(totalPriceSum)}
                    </strong>
                  </div>

                  {totalSavings > 0 && (
                    <div className="mj-savings-banner">
                      <div>
                        <span className="mj-savings-eyebrow">YOU SAVE</span>
                        <strong className="mj-savings-amount">{formatCurrency(totalSavings)}</strong>
                      </div>
                      <span className="mj-savings-pct">{savingsPct}% OFF</span>
                    </div>
                  )}

                  <div className="mj-final-row">
                    <span>Final Payable</span>
                    <strong>{formatCurrency(finalAmountSum)}</strong>
                  </div>
                </div>
              </div>

              {/* Signature & Footer */}
              <div className="mj-report-footer-pro">
                <div className="mj-footer-thanks">
                  <strong>Thank you for shopping with {shop.name || 'MJ Jewellers'}.</strong>
                  <span className="muted">
                    *Live base spot rates shown exclude import duty, making charges &amp; 3% GST unless edited.
                  </span>
                  <span className="muted">
                    Subject to Parbhani jurisdiction. This is a computer-generated Pavti.
                  </span>
                  <span className="muted">
                    Website: <strong>{getWebsiteUrl()}</strong>
                  </span>
                </div>
                <div className="mj-signature">
                  <div className="mj-sig-line" />
                  <strong>For {shop.name || 'MJ JEWELLERS'}</strong>
                  <span>Authorized Signatory</span>
                </div>
              </div>

              <div className="mj-bottom-accent" />
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}
