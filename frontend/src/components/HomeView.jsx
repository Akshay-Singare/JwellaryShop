import { useEffect, useState } from 'react';
import { api } from '../api';
import { formatCurrency, formatDateTime } from '../utils/format';
import { fromPaise, toPaise } from '../utils/pricing';
import WhatsAppIcon from './WhatsAppIcon';

const CATEGORIES = ['All', 'Gold', 'Silver', 'Platinum', 'Diamond', 'Other'];
const CURRENT_YEAR = new Date().getFullYear();

const FALLBACK_SHOP = {
  shopName: 'MJ JEWELLERS',
  tagline: 'Fine Gold · Silver · Platinum',
  address: 'Apna Corner, Near Hanuman Mandir, Khandoba Bazar, Parbhani - 431401',
  phone: '7888255432',
  email: '',
  gstin: '',
};

function normalizeWhatsAppPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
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

  const waPhone = normalizeWhatsAppPhone(shop.phone);
  const shopInitials = (shop.shopName || 'MJ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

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
                  <em>Gold 18K</em>
                  <strong>{formatCurrency(rates.gold18kPerGram)}/g</strong>
                </span>
                <span className="ticker-sep" />
                <span className="ticker-item">
                  <em>Silver</em>
                  <strong>{formatCurrency(rates.silverPerGram)}/g</strong>
                </span>
                <span className="ticker-sep" />
                <span className="ticker-item">
                  <em>Platinum</em>
                  <strong>{formatCurrency(rates.platinumPerGram)}/g</strong>
                </span>
              </div>
            ) : (
              <span className="ticker-loading">Fetching live Gold, Silver &amp; Platinum rates...</span>
            )}
          </div>
        </div>
      </div>

      {/* Luxury Sticky Navbar (Login only — no Register) */}
      <header className="home-nav">
        <div className="home-nav-inner">
          <a href="#top" className="home-brand">
            <div className="mj-emblem">{shopInitials || 'MJ'}</div>
            <div>
              <div className="home-brand-name">{shop.shopName || 'MJ JEWELLERS'}</div>
              <div className="home-brand-sub">
                {shop.tagline || 'Fine Gold · Silver · Platinum'}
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
      </header>

      {/* Editorial Hero with Featured Live Rates Panel */}
      <section className="home-hero" id="top">
        <div className="home-container home-hero-grid">
          <div className="home-hero-copy">
            <span className="home-eyebrow">Parbhani · Maharashtra</span>
            <h1>Elegance Forged in Pure Gold, Silver &amp; Platinum</h1>
            <p className="home-hero-sub">
              Discover handcrafted jewellery designs and check transparent live market rates before
              visiting our showroom.
            </p>
            <div className="home-hero-actions">
              <a href="#collection" className="btn btn-gold">
                Explore Collection
              </a>
              {shop.phone && (
                <a href={`tel:${shop.phone}`} className="btn home-btn-ghost">
                  Call {shop.phone}
                </a>
              )}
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
                  <div className="hero-rate-row hero-rate-gold">
                    <div>
                      <strong>Gold 18K</strong>
                      <small>750 Purity · per gram</small>
                    </div>
                    <span className="hero-rate-val gold-accent">
                      {formatCurrency(rates.gold18kPerGram)}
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
                  <div className="hero-rate-row hero-rate-plat">
                    <div>
                      <strong>Platinum</strong>
                      <small>per gram</small>
                    </div>
                    <span className="hero-rate-val plat-accent">
                      {formatCurrency(rates.platinumPerGram)}
                    </span>
                  </div>
                </div>
                <p className="hero-rates-foot">
                  Base live INR/g spot rates (excl. import duty, making charges &amp; 3% GST).
                  {rates.updatedAt ? ` Updated ${formatDateTime(rates.updatedAt)}.` : ''}
                </p>
              </>
            ) : (
              <p className="hero-rates-foot">Live rates are loading. Please check back in a moment.</p>
            )}
          </aside>
        </div>
      </section>

      {/* Clean Minimal Pillars Strip */}
      <section className="home-pillars">
        <div className="home-container home-pillars-grid">
          <div className="pillar-item">
            <strong>Live Market Rates</strong>
            <span>Real-time Gold, Silver &amp; Platinum prices in INR/g</span>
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
        <div className="home-container home-footer-inner">
          <div>
            <h3>{shop.shopName || 'MJ JEWELLERS'}</h3>
            <p>{shop.tagline || 'Fine Gold · Silver · Platinum'}</p>
            {shop.address && <p className="home-footer-detail">{shop.address}</p>}
          </div>
          <div className="home-footer-right">
            {shop.phone && (
              <p>
                <strong>Phone:</strong> <a href={`tel:${shop.phone}`}>{shop.phone}</a>
              </p>
            )}
            {shop.email && (
              <p>
                <strong>Website / Email:</strong> {shop.email}
              </p>
            )}
            {shop.gstin && (
              <p>
                <strong>GSTIN:</strong> {shop.gstin}
              </p>
            )}
          </div>
        </div>
        <div className="home-footer-bottom">
          © {CURRENT_YEAR} {shop.shopName || 'MJ JEWELLERS'}. All rights reserved.
        </div>
      </footer>

      {/* Mobile Sticky Quick-Action Bar */}
      <nav className="home-mobile-dock" aria-label="Quick showroom actions">
        {shop.phone && (
          <a href={`tel:${shop.phone}`} className="dock-btn dock-call">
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
