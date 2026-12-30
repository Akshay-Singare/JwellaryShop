import { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { api } from '../../api';
import WhatsAppIcon from '../../components/WhatsAppIcon';
import GirviReceiptPaper from './components/GirviReceiptPaper';
import {
  DEFAULT_SHOP,
  buildGirviWhatsAppMessage,
  formatWhatsAppPhone,
  getWebsiteUrl,
  resolveShopInfo,
} from './girviUtils';

export default function GirviReceiptModal({ record, initialKind = 'pledge', onClose, notify }) {
  const [kind, setKind] = useState(
    initialKind === 'release' || record.status === 'CLOSED' ? 'release' : 'pledge'
  );
  const [shop, setShop] = useState(DEFAULT_SHOP);
  const [ownerName, setOwnerName] = useState('');
  const [clientPhotoUrl, setClientPhotoUrl] = useState('');
  const [itemPhotoUrl, setItemPhotoUrl] = useState('');
  const [busy, setBusy] = useState('');
  const [readyShareFile, setReadyShareFile] = useState(null);
  const cardRef = useRef(null);

  useEffect(() => {
    if (!record?.clientId || !record?.clientHasPhoto) return undefined;
    let cancelled = false;
    let localUrl = '';
    api
      .fetchGirviClientPhotoBlob(record.clientId)
      .then((blob) => {
        if (cancelled || !blob) return;
        localUrl = URL.createObjectURL(blob);
        setClientPhotoUrl(localUrl);
      })
      .catch(() => {
        if (!cancelled) setClientPhotoUrl('');
      });
    return () => {
      cancelled = true;
      if (localUrl) URL.revokeObjectURL(localUrl);
      setClientPhotoUrl('');
    };
  }, [record?.clientId, record?.clientHasPhoto]);

  useEffect(() => {
    if (!record?.id || !record?.hasItemPhoto) return undefined;
    let cancelled = false;
    let localUrl = '';
    api
      .fetchGirviItemPhotoBlob(record.id)
      .then((blob) => {
        if (cancelled || !blob) return;
        localUrl = URL.createObjectURL(blob);
        setItemPhotoUrl(localUrl);
      })
      .catch(() => {
        if (!cancelled) setItemPhotoUrl('');
      });
    return () => {
      cancelled = true;
      if (localUrl) URL.revokeObjectURL(localUrl);
      setItemPhotoUrl('');
    };
  }, [record?.id, record?.hasItemPhoto]);

  useEffect(() => {
    api
      .getSettings()
      .then((res) => {
        if (res) setShop(resolveShopInfo(res));
      })
      .catch(() => {
        // Fallback to default shop info
      });

    api
      .me()
      .then((user) => {
        if (user?.fullName) setOwnerName(user.fullName);
      })
      .catch(() => {
        // Ignore owner fetch failure
      });
  }, []);

  const isRelease = kind === 'release';
  const fileName = `${record.receiptNo}-${isRelease ? 'Release' : 'Pledge'}.pdf`;
  const websiteUrl = getWebsiteUrl();

  async function waitForImages(container) {
    const imgs = Array.from(container.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
          setTimeout(resolve, 2500);
        });
      })
    );
  }

  async function renderCanvas() {
    const element = cardRef.current;
    if (!element) throw new Error('Receipt preview is not ready.');
    await waitForImages(element);

    // Clone card at full desktop A4 width (720px) with overflow visible so html2canvas
    // captures EVERY section (logo + all Girvi data + terms + signatures + footer)
    // regardless of scroll position or phone screen width.
    return html2canvas(element, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      scrollX: 0,
      scrollY: 0,
      windowWidth: 900,
      onclone(clonedDoc) {
        const clonedCard = clonedDoc.querySelector('.girvi-receipt-card');
        if (!clonedCard) return;

        // Unclip all ancestor containers in the clone so nothing gets cut off at the top header
        let parent = clonedCard.parentElement;
        while (parent) {
          parent.style.overflow = 'visible';
          parent.style.maxHeight = 'none';
          parent.style.height = 'auto';
          parent.style.display = 'block';
          parent.style.position = 'static';
          parent.style.transform = 'none';
          parent = parent.parentElement;
        }

        clonedCard.style.width = '720px';
        clonedCard.style.maxWidth = 'none';
        clonedCard.style.height = 'auto';
        clonedCard.style.maxHeight = 'none';
        clonedCard.style.overflow = 'visible';
        clonedCard.style.boxShadow = 'none';
        clonedCard.style.margin = '0';
        clonedCard.style.borderRadius = '8px';

        // Force 2-column receipt layout even when generated from a narrow mobile phone
        clonedCard.querySelectorAll('.girvi-receipt-grid').forEach((grid) => {
          grid.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
        });
      },
    });
  }

  async function generatePdfBlob() {
    const canvas = await renderCanvas();
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4',
    });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 24;
    const usableW = pageW - margin * 2;
    const usableH = pageH - margin * 2;

    let renderW = usableW;
    let renderH = (canvas.height * renderW) / canvas.width;
    if (renderH > usableH) {
      renderH = usableH;
      renderW = (canvas.width * renderH) / canvas.height;
    }
    const offsetX = (pageW - renderW) / 2;
    pdf.addImage(imgData, 'JPEG', offsetX, margin, renderW, renderH, undefined, 'FAST');
    return pdf.output('blob');
  }

  async function handleDownloadPdf() {
    setBusy('download');
    try {
      const blob = await generatePdfBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify?.(`Downloaded ${fileName}`, 'success');
    } catch (err) {
      notify?.(err.message || 'Failed to generate PDF.', 'error');
    } finally {
      setBusy('');
    }
  }

  async function handleShareWhatsApp() {
    const waPhone = formatWhatsAppPhone(record.mobileNumber);
    const message = buildGirviWhatsAppMessage(record, kind, shop);

    if (readyShareFile && navigator.share) {
      setBusy('whatsapp');
      try {
        await navigator.share({
          title: `${shop.name} Girvi Receipt`,
          text: message,
          files: [readyShareFile],
        });
        setReadyShareFile(null);
        notify?.('Receipt PDF shared on WhatsApp!', 'success');
      } catch (err) {
        if (err?.name !== 'AbortError') notify?.(err.message || 'Share failed.', 'error');
      } finally {
        setBusy('');
      }
      return;
    }

    setBusy('whatsapp');
    const probeFile =
      typeof File === 'function' ? new File(['%PDF-1.4'], 'probe.pdf', { type: 'application/pdf' }) : null;
    const canSharePdf =
      probeFile !== null &&
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [probeFile] });

    const waPopup = !canSharePdf ? window.open('about:blank', '_blank') : null;

    try {
      const waUrl = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;

      if (canSharePdf) {
        const blob = await generatePdfBlob();
        const file = new File([blob], fileName, { type: 'application/pdf' });
        try {
          await navigator.share({
            title: `${shop.name} Girvi Receipt`,
            text: message,
            files: [file],
          });
          setReadyShareFile(null);
          notify?.('Receipt PDF shared on WhatsApp!', 'success');
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
          setReadyShareFile(file);
          notify?.('PDF ready! Tap "Send PDF Now" to share.', 'info');
          return;
        }
      }

      let copied = false;
      if (typeof ClipboardItem === 'function' && navigator.clipboard?.write) {
        try {
          const canvas = await renderCanvas();
          const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
          if (pngBlob) {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
            copied = true;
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
          ? 'WhatsApp opened & receipt image copied — press Ctrl+V to paste it!'
          : 'WhatsApp opened with message. Use Download PDF to attach it.',
        'success'
      );
    } catch (err) {
      if (waPopup && !waPopup.closed) waPopup.close();
      notify?.(err.message || 'Failed to share receipt.', 'error');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Girvi Receipt PDF">
      <div className="girvi-modal girvi-modal-receipt">
        <div className="modal-header">
          <div>
            <h2>{isRelease ? 'Release / Settlement Receipt PDF' : 'Girvi Pledge Receipt PDF'}</h2>
            <p className="muted">Receipt {record.receiptNo} · {record.clientName}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="girvi-receipt-controls">
          <div className="girvi-filter-row">
            <button
              type="button"
              className={`girvi-pill ${kind === 'pledge' ? 'active' : ''}`}
              onClick={() => {
                setKind('pledge');
                setReadyShareFile(null);
              }}
            >
              Pledge Receipt (गिरवी)
            </button>
            <button
              type="button"
              className={`girvi-pill ${kind === 'release' ? 'active' : ''}`}
              onClick={() => {
                setKind('release');
                setReadyShareFile(null);
              }}
            >
              Release Receipt (सोडवणूक)
            </button>
          </div>

          <div className="action-row">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleDownloadPdf}
              disabled={Boolean(busy)}
            >
              {busy === 'download' ? 'Creating...' : 'Download PDF'}
            </button>
            <button
              type="button"
              className="btn btn-whatsapp btn-sm btn-with-icon"
              onClick={handleShareWhatsApp}
              disabled={Boolean(busy)}
            >
              <WhatsAppIcon size={14} />
              <span>
                {busy === 'whatsapp'
                  ? 'Preparing...'
                  : readyShareFile
                  ? 'Send PDF Now'
                  : 'Share on WhatsApp'}
              </span>
            </button>
          </div>
        </div>

        <div className="girvi-receipt-scroll">
          <GirviReceiptPaper
            ref={cardRef}
            record={record}
            shop={shop}
            ownerName={ownerName}
            clientPhotoUrl={clientPhotoUrl}
            itemPhotoUrl={itemPhotoUrl}
            websiteUrl={websiteUrl}
            isRelease={isRelease}
          />
        </div>
      </div>
    </div>
  );
}
