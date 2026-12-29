import { lazy, Suspense, useEffect, useState } from 'react';
import { api } from '../api';
import { formatCurrency, formatDateTime } from '../utils/format';
import { fromPaise, toPaise } from '../utils/pricing';
import ArtisanFooterShowcase from '../features/artisan/ArtisanFooterShowcase';
import BrandLogo from './BrandLogo';
import WhatsAppIcon from './WhatsAppIcon';

const Hero3DScene = lazy(() => import('../features/hero3d/Hero3DScene'));

const CATEGORIES = ['All', 'Gold', 'Silver', 'Diamond', 'Other'];
const CURRENT_YEAR = new Date().getFullYear();

const FALLBACK_SHOP = {
  shopName: 'MJ JEWELLERS',
  tagline: 'शुद्ध सोने · चांदी',
  address: 'अपना कॉर्नर, हनुमान मंदिराजवळ, खंडोबा बाजार, परभणी - 431401',
  phone: '7888255432, 8830473483',
  email: '',
  gstin: '',
};

const MARATHI_ADDRESS = 'अपना कॉर्नर, हनुमान मंदिराजवळ, खंडोबा बाजार, परभणी - 431401';
const MARATHI_TAGLINE = 'शुद्ध सोने · चांदी';

function formatMarathiAddress(raw) {
  const addr = String(raw || '').trim();
  if (!addr) return MARATHI_ADDRESS;
  if (/apna\s+corner.*parbhani/i.test(addr)) return MARATHI_ADDRESS;
  return addr;
}

function formatMarathiTagline(raw) {
  const tag = String(raw || '').trim();
  if (!tag || /^fine\s+gold/i.test(tag)) return MARATHI_TAGLINE;
  return tag;
}

function parsePhoneNumbers(raw) {
  return String(raw || '')
    .split(/[,;/]+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function normalizeWhatsAppPhone(raw) {
  const first = parsePhoneNumbers(raw)[0] || '';
  const digits = first.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

export default function HomeView({ isAdminLoggedIn, onOpenLogin }) {
  const [shop, setShop] = useState(FALLBACK_SHOP);
  const [rates, setRates] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [photosLoading, setPhotosLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .getPublicShop()
      .then((res) => {
        if (active && res) setShop({ ...FALLBACK_SHOP, ...res });
      })
      .catch(() => {});

    api
      .getPublicRates()
      .then((res) => {
        if (active) setRates(res);
      })
      .catch(() => {});

    api
      .getPublicPhotos()
      .then((list) => {
        if (active) setPhotos(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setPhotos([]);
      })
      .finally(() => {
        if (active) setPhotosLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredPhotos =
    selectedCategory === 'All'
      ? photos
      : photos.filter(
          (p) => String(p.category || '').toLowerCase() === selectedCategory.toLowerCase()
        );

  const silverRatePaise = rates?.available ? toPaise(rates.silverPerGram) : null;
  const silverPerKg =
    silverRatePaise !== null && silverRatePaise > 0n ? fromPaise(silverRatePaise * 1000n) : null;

  const phoneNumbers = parsePhoneNumbers(shop.phone);
  const primaryPhone = phoneNumbers[0] || '';
  const waPhone = normalizeWhatsAppPhone(primaryPhone);

  function buildEnquiryUrl(photo) {
    const text = photo
      ? `Namaste ${shop.shopName}, I liked "${photo.title || 'this jewellery design'}"${
          photo.category ? ` (${photo.category})` : ''
        } on your website. Please share more details.`
      : `Namaste ${shop.shopName}, I would like to enquire about your jewellery collection.`;
    return waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  return (
    <div className="home-page">
      {/* Top Live Metal Rate Bar (above everything) */}
      <div className="live-ticker-bar" aria-label="Live metal rates">
        <div className="live-ticker-inner">
          <div className="live-ticker-label">
            <span className="live-pulse-dot" />
            <span className="ticker-label-full">LIVE RATES · MAHARASHTRA</span>
            <span className="ticker-label-short">LIVE</span>
          </div>
          <div className="live-ticker-scroll">
            {rates?.available ? (
              <div className="live-ticker-items">
                <span className="ticker-item">
                  <em>Gold 24K</em>
                  <strong>{formatCurrency(rates.gold24kPerGram)}/g</strong>
                </span>
                <span className="ticker-sep" />
                <span className="ticker-item">
                  <em>Gold 22K</em>
                  <strong>{formatCurrency(rates.gold22kPerGram)}/g</strong>
                </span>
                <span className="ticker-sep" />
                <span className="ticker-item">
                  <em>Silver</em>
                  <strong>{formatCurrency(rates.silverPerGram)}/g</strong>
                </span>
              </div>
            ) : (
              <span className="ticker-loading">
                Today&apos;s Gold &amp; Silver rates coming soon — call us for latest price
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Luxury Sticky Navbar (Login only — no Register) */}
      <header className="home-nav">
        <div className="home-nav-inner">
          <a href="#top" className="home-brand" aria-label="श्री महाविष्णु ज्वेलर्स">
            <BrandLogo className="mj-emblem" />
            <div className="home-brand-text">
              <div className="home-brand-name marathi-brand-name">श्री महाविष्णु ज्वेलर्स</div>
              <div className="home-brand-sub">
                {shop.tagline || 'Fine Gold · Silver'}
              </div>
            </div>
          </a>

          <nav className="home-nav-links" aria-label="Showroom navigation">
            <a href="#collection">Collection</a>
            <a href="#visit">Visit Us</a>
            <button type="button" className="btn btn-gold btn-sm" onClick={onOpenLogin}>
              {isAdminLoggedIn ? 'Open Dashboard' : 'Login'}
            </button>
          </nav>
        </div>
        <div className="nav-shimmer-line" aria-hidden="true" />
      </header>

      {/* Editorial Hero with Luxury Gold & Silver Ambience */}
      <section className="home-hero" id="top">
        <div className="hero-ambient" aria-hidden="true">
          <div className="hero-orb hero-orb-gold" />
          <div className="hero-orb hero-orb-silver" />

          {/* Slowly rotating royal gold filigree mandala behind rates card */}
          <svg
            className="hero-mandala"
            viewBox="0 0 400 400"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="200" cy="200" r="186" stroke="url(#mandalaGold)" strokeWidth="0.9" strokeDasharray="4 6" />
            <circle cx="200" cy="200" r="158" stroke="url(#mandalaSilver)" strokeWidth="0.7" opacity="0.7" />
            <circle cx="200" cy="200" r="126" stroke="url(#mandalaGold)" strokeWidth="1" opacity="0.6" />
            <polygon
              points="200,26 232,126 336,126 252,188 284,288 200,226 116,288 148,188 64,126 168,126"
              stroke="url(#mandalaGold)"
              strokeWidth="0.6"
              opacity="0.35"
            />
            <polygon
              points="200,374 232,274 336,274 252,212 284,112 200,174 116,112 148,212 64,274 168,274"
              stroke="url(#mandalaSilver)"
              strokeWidth="0.6"
              opacity="0.28"
            />
            <circle cx="200" cy="14" r="3" fill="#f7dfa0" />
            <circle cx="386" cy="200" r="2.5" fill="#e2e8f0" />
            <circle cx="200" cy="386" r="3" fill="#f7dfa0" />
            <circle cx="14" cy="200" r="2.5" fill="#e2e8f0" />
            <defs>
              <linearGradient id="mandalaGold" x1="0" y1="0" x2="400" y2="400" gradientUnits="userSpaceOnUse">
                <stop stopColor="#fff3c4" stopOpacity="0.9" />
                <stop offset="0.5" stopColor="#c9973b" stopOpacity="0.35" />
                <stop offset="1" stopColor="#f3d27d" stopOpacity="0.85" />
              </linearGradient>
              <linearGradient id="mandalaSilver" x1="400" y1="0" x2="0" y2="400" gradientUnits="userSpaceOnUse">
                <stop stopColor="#f8fafc" stopOpacity="0.85" />
                <stop offset="0.5" stopColor="#94a3b8" stopOpacity="0.2" />
                <stop offset="1" stopColor="#e2e8f0" stopOpacity="0.7" />
              </linearGradient>
            </defs>
          </svg>

          {/* Subtle rising gold & silver diamond sparkles */}
          <span className="hero-sparkle sp-gold sp-1" />
          <span className="hero-sparkle sp-silver sp-2" />
          <span className="hero-sparkle sp-gold sp-3" />
          <span className="hero-sparkle sp-silver sp-4" />
          <span className="hero-sparkle sp-gold sp-5" />
          <span className="hero-sparkle sp-silver sp-6" />
          <span className="hero-sparkle sp-gold sp-7" />
          <span className="hero-sparkle sp-silver sp-8" />

          {/* True 3D PBR flipping gold/silver coins & falling 999.9 bullion biscuits */}
          <Suspense fallback={null}>
            <Hero3DScene />
          </Suspense>
        </div>

        <div className="home-container home-hero-grid">
          <div className="home-hero-copy">
            <span className="home-eyebrow marathi-eyebrow">परभणी · महाराष्ट्र</span>
            <h1 className="marathi-hero-title">शुद्धतेचा विश्वास, परंपरेची झळाळी</h1>
            <p className="home-hero-sub marathi-hero-sub">
              सोने व चांदीचे देखणे, पारंपरिक आणि आधुनिक दागिने — शोरूमला भेट देण्यापूर्वी
              आजचे थेट बाजारभाव येथे पहा.
            </p>
            <div className="home-hero-actions">
              <a href="#collection" className="btn btn-gold">
                Explore Collection
              </a>
              {phoneNumbers.map((num) => (
                <a
                  key={num}
                  href={`tel:${num.replace(/\s+/g, '')}`}
                  className="btn home-btn-ghost"
                >
                  Call {num}
                </a>
              ))}
              <a
                href={buildEnquiryUrl(null)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-whatsapp btn-with-icon"
              >
                <WhatsAppIcon size={16} />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          <aside className="hero-rates-card" aria-label="Today's precious metal rates">
            <div className="hero-rates-head">
              <div>
                <span className="hero-rates-eyebrow">Today&apos;s Market Benchmark</span>
                <h2>Live Metal Rates</h2>
              </div>
              <span className="live-badge">
                <span className="live-pulse-dot" />
                LIVE
              </span>
            </div>

            {rates?.available ? (
              <>
                <div className="hero-rates-list">
                  <div className="hero-rate-row hero-rate-gold">
                    <div>
                      <strong>Gold 24K</strong>
                      <small>999 Purity · per gram</small>
                    </div>
                    <span className="hero-rate-val gold-accent">
                      {formatCurrency(rates.gold24kPerGram)}
                    </span>
                  </div>
                  <div className="hero-rate-row hero-rate-gold">
                    <div>
                      <strong>Gold 22K</strong>
                      <small>916 Standard · per gram</small>
                    </div>
                    <span className="hero-rate-val gold-accent">
                      {formatCurrency(rates.gold22kPerGram)}
                    </span>
                  </div>
                  <div className="hero-rate-row hero-rate-silver">
                    <div>
                      <strong>Silver</strong>
                      <small>
                        per gram{silverPerKg !== null ? ` · ${formatCurrency(silverPerKg)}/kg` : ''}
                      </small>
                    </div>
                    <span className="hero-rate-val silver-accent">
                      {formatCurrency(rates.silverPerGram)}
                    </span>
                  </div>
                </div>
                <p className="hero-rates-foot">
                  {rates.note || "Today's showroom rates (excl. making charges & 3% GST)."}
                  {rates.updatedAt ? ` Updated ${formatDateTime(rates.updatedAt)}.` : ''}
                </p>
              </>
            ) : (
              <p className="hero-rates-foot">
                Showroom rates are being updated. Please call or WhatsApp us for today&apos;s exact
                price.
              </p>
            )}
          </aside>
        </div>
      </section>

      {/* Clean Minimal Pillars Strip */}
      <section className="home-pillars">
        <div className="home-container home-pillars-grid">
          <div className="pillar-item">
            <strong>Live Market Rates</strong>
            <span>Real-time Gold &amp; Silver prices in INR/g</span>
          </div>
          <div className="pillar-item">
            <strong>Transparent Pricing</strong>
            <span>Clear weight, purity &amp; savings on every Pavti</span>
          </div>
          <div className="pillar-item">
            <strong>Curated Designs</strong>
            <span>Fresh jewellery pieces uploaded from our showroom</span>
          </div>
          <div className="pillar-item">
            <strong>Direct Support</strong>
            <span>Instant WhatsApp &amp; phone enquiry for any design</span>
          </div>
        </div>
      </section>

      {/* Jewellery Collection Gallery */}
      <section className="home-section" id="collection">
        <div className="home-container">
          <div className="home-section-head">
            <div>
              <span className="section-kicker">Showroom Gallery</span>
              <h2>Our Jewellery Collection</h2>
              <p className="muted">Tap any piece to view details or enquire directly on WhatsApp</p>
            </div>
            <div className="filter-pills">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`purity-pill ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {photosLoading ? (
            <div className="state-card">Loading collection...</div>
          ) : filteredPhotos.length ? (
            <div className="home-photo-grid">
              {filteredPhotos.map((photo) => (
                <article className="home-photo-card" key={photo.id}>
                  <button
                    type="button"
                    className="home-photo-thumb"
                    onClick={() => setLightboxPhoto(photo)}
                    aria-label={`View ${photo.title || 'Jewellery photo'}`}
                  >
                    <img
                      src={api.getPublicPhotoFileUrl(photo.id)}
                      alt={photo.title || 'Jewellery design'}
                      loading="lazy"
                    />
                  </button>
                  <div className="home-photo-body">
                    <div className="photo-card-top">
                      <strong className="photo-title">{photo.title || 'Exclusive Design'}</strong>
                      {photo.category && <span className="mj-cat-pill">{photo.category}</span>}
                    </div>
                    {photo.description && (
                      <p className="photo-description">{photo.description}</p>
                    )}
                    <a
                      href={buildEnquiryUrl(photo)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-whatsapp btn-xs btn-with-icon photo-enquire-btn"
                    >
                      <WhatsAppIcon size={13} />
                      <span>Enquire on WhatsApp</span>
                    </a>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="state-card">
              No {selectedCategory === 'All' ? '' : `${selectedCategory} `}jewellery designs added
              yet. Visit our showroom or contact us on WhatsApp!
            </div>
          )}
        </div>
      </section>

      {/* Showroom Contact Footer */}
      <footer className="home-footer" id="visit">
        <div className="nav-shimmer-line" aria-hidden="true" />
        <div className="home-container home-footer-inner home-footer-with-artisan">
          <div className="footer-artisan-col">
            <ArtisanFooterShowcase />
          </div>

          <div className="footer-brand-col">
            <div className="footer-brand-lockup">
              <BrandLogo className="footer-brand-logo" />
              <div>
                <span className="footer-kicker">आमचे शोरूम</span>
                <h3 className="marathi-brand-name footer-brand-title">
                  श्री महाविष्णु ज्वेलर्स
                </h3>
                <p className="footer-tagline">{formatMarathiTagline(shop.tagline)}</p>
              </div>
            </div>

            <div className="footer-address-line">
              <span className="footer-pin-badge" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </span>
              <span>{formatMarathiAddress(shop.address).replace('परभणी - 431401', 'परभणी\u00A0-\u00A0431401')}</span>
            </div>

            {(shop.gstin || shop.email) && (
              <div className="footer-meta-group">
                {shop.gstin && (
                  <span className="footer-meta-line">
                    <strong>GSTIN:</strong> {shop.gstin}
                  </span>
                )}
                {shop.email && (
                  <span className="footer-meta-line">
                    <strong>संपर्क:</strong> {shop.email}
                  </span>
                )}
              </div>
            )}

            <div className="footer-quick-links">
              <a href="#top">मुख्यपृष्ठ</a>
              <span aria-hidden="true">•</span>
              <a href="#collection">कलेक्शन</a>
              <span aria-hidden="true">•</span>
              <a href="#top">आजचे दर</a>
            </div>
          </div>

          <div className="footer-contact-col">
            <div className="footer-contact-head">
              <span className="footer-kicker">थेट संपर्क</span>
              <p className="footer-contact-sub">चौकशी व ऑर्डरसाठी कॉल किंवा मेसेज करा</p>
            </div>
            <div className="footer-phone-list">
              {phoneNumbers.map((num) => (
                <a
                  key={num}
                  href={`tel:${num.replace(/\s+/g, '')}`}
                  className="footer-phone-pill"
                >
                  <span className="footer-phone-icon" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                  </span>
                  <span>{num}</span>
                </a>
              ))}
            </div>
            <a
              href={buildEnquiryUrl(null)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-whatsapp btn-sm btn-with-icon footer-wa-btn"
            >
              <WhatsAppIcon size={15} />
              <span>व्हॉट्सॲपवर चौकशी करा</span>
            </a>
          </div>
        </div>

        <div className="home-footer-bottom">
          <div className="home-container home-footer-bottom-inner footer-copyright-marathi">
            <span>© {CURRENT_YEAR} श्री महाविष्णु ज्वेलर्स, परभणी. सर्व हक्क राखीव.</span>
            <span className="footer-bottom-trust">शुद्धता • विश्वास • पारंपारिक कारागिरी</span>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Quick-Action Bar */}
      <nav className="home-mobile-dock" aria-label="Quick showroom actions">
        {primaryPhone && (
          <a href={`tel:${primaryPhone.replace(/\s+/g, '')}`} className="dock-btn dock-call">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <span>Call</span>
          </a>
        )}
        <a href="#collection" className="dock-btn dock-collection">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polygon points="12 2 2 7 12 12 22 7 12 2" />
            <polyline points="2 17 12 22 22 17" />
            <polyline points="2 12 12 17 22 12" />
          </svg>
          <span>Collection</span>
        </a>
        <a
          href={buildEnquiryUrl(null)}
          target="_blank"
          rel="noreferrer"
          className="dock-btn dock-wa"
        >
          <WhatsAppIcon size={16} />
          <span>WhatsApp</span>
        </a>
      </nav>

      {lightboxPhoto && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>{lightboxPhoto.title || 'Exclusive Design'}</h2>
                {lightboxPhoto.category && <p className="muted">{lightboxPhoto.category}</p>}
              </div>
              <div className="action-row">
                <a
                  href={buildEnquiryUrl(lightboxPhoto)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-whatsapp btn-sm btn-with-icon"
                >
                  <WhatsAppIcon size={14} />
                  <span>Enquire on WhatsApp</span>
                </a>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setLightboxPhoto(null)}
                >
                  Close
                </button>
              </div>
            </div>
            <div className="lightbox-img-wrap">
              <img
                src={api.getPublicPhotoFileUrl(lightboxPhoto.id)}
                alt={lightboxPhoto.title || 'Jewellery design'}
              />
            </div>
            {lightboxPhoto.description && (
              <div className="lightbox-desc">{lightboxPhoto.description}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
