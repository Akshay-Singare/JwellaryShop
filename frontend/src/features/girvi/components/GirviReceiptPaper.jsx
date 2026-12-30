import { forwardRef } from 'react';
import BrandLogo from '../../../components/BrandLogo';
import { formatCurrency, formatDate } from '../../../utils/format';
import { DEFAULT_SHOP, formatWeight, metalLabel, todayIsoDate } from '../girviUtils';
import { formatBillingMonth } from '../pendingInterestUtils';

const GirviReceiptPaper = forwardRef(function GirviReceiptPaper(
  { record, shop, ownerName, clientPhotoUrl = '', itemPhotoUrl = '', websiteUrl, isRelease },
  ref
) {
  const payments = record.payments || [];
  const originalPrincipal = Number(record.principalAmount || 0) + Number(record.principalPaid || 0);

  return (
    <article className="girvi-receipt-card" ref={ref}>
      <div className="mj-top-accent" />

      <div className="mj-report-header">
        <div className="mj-brand-lockup">
          <BrandLogo className="mj-emblem" />
          <div>
            <div className="mj-brand-title" style={{ letterSpacing: '0.03em' }}>
              {shop.name || DEFAULT_SHOP.name}
            </div>
            <div className="mj-brand-tagline">{shop.tagline || DEFAULT_SHOP.tagline}</div>
          </div>
        </div>
        <div className="mj-report-meta">
          <div className="mj-doc-badge-row">
            <span className="mj-doc-badge">{isRelease ? 'RELEASE PAVTI' : 'GIRVI PAVTI'}</span>
          </div>
          <div>
            <span>No:</span> <strong>{record.receiptNo}</strong>
          </div>
          <div>
            <span>Date:</span>{' '}
            <strong>{formatDate(isRelease ? record.releaseDate || todayIsoDate() : record.pledgeDate)}</strong>
          </div>
          {record.packetNo && (
            <div>
              <span>Packet:</span> <strong>{record.packetNo}</strong>
            </div>
          )}
        </div>
      </div>

      <div className="girvi-receipt-body">
        <div className="girvi-receipt-contact-strip">
          <span>📍 {shop.address || DEFAULT_SHOP.address}</span>
          <span>📞 {shop.phone || DEFAULT_SHOP.phone}</span>
        </div>

        <div className="girvi-receipt-grid">
          <div className="girvi-receipt-box">
            <div className="girvi-receipt-client-head">
              <h4 style={{ margin: 0 }}>Client Details (ग्राहक)</h4>
              {clientPhotoUrl && (
                <img
                  src={clientPhotoUrl}
                  alt={record.clientName || 'Client'}
                  className="girvi-receipt-photo"
                />
              )}
            </div>
            <div className="girvi-receipt-kv"><span>Name</span><strong>{record.clientName}</strong></div>
            <div className="girvi-receipt-kv"><span>Mobile</span><strong>{record.mobileNumber || '—'}</strong></div>
            {record.address && (
              <div className="girvi-receipt-kv"><span>Address</span><strong>{record.address}</strong></div>
            )}
            {record.idProofNumber && (
              <div className="girvi-receipt-kv">
                <span>{record.idProofType || 'ID Proof'}</span>
                <strong>{record.idProofNumber}</strong>
              </div>
            )}
            {record.guarantorName && (
              <div className="girvi-receipt-kv">
                <span>Guarantor</span>
                <strong>{record.guarantorName}{record.guarantorPhone ? ` (${record.guarantorPhone})` : ''}</strong>
              </div>
            )}
          </div>

          <div className="girvi-receipt-box">
            <div className="girvi-receipt-client-head">
              <h4 style={{ margin: 0 }}>Ornament Details (तारण दागिना)</h4>
              {itemPhotoUrl && (
                <img
                  src={itemPhotoUrl}
                  alt={record.itemName || 'Pledged ornament'}
                  className="girvi-receipt-photo"
                />
              )}
            </div>
            <div className="girvi-receipt-kv"><span>Item</span><strong>{record.itemName}</strong></div>
            <div className="girvi-receipt-kv"><span>Metal</span><strong>{metalLabel(record.metalType)}</strong></div>
            <div className="girvi-receipt-kv"><span>Purity</span><strong>{record.purity || '—'}</strong></div>
            <div className="girvi-receipt-kv"><span>Gross Wt</span><strong>{formatWeight(record.grossWeightGrams)}</strong></div>
            <div className="girvi-receipt-kv"><span>Net Wt</span><strong>{formatWeight(record.netWeightGrams)}</strong></div>
            {record.estimatedValue != null && (
              <div className="girvi-receipt-kv"><span>Est. Value</span><strong>{formatCurrency(record.estimatedValue)}</strong></div>
            )}
          </div>
        </div>

        <div className="girvi-receipt-box">
          <h4>Loan &amp; Interest Summary (रक्कम व व्याज तपशील)</h4>
          <div className="girvi-receipt-grid">
            <div>
              <div className="girvi-receipt-kv"><span>Pledge Date</span><strong>{formatDate(record.pledgeDate)}</strong></div>
              {record.dueDate && (
                <div className="girvi-receipt-kv"><span>Due Date</span><strong>{formatDate(record.dueDate)}</strong></div>
              )}
              <div className="girvi-receipt-kv"><span>Given Via</span><strong>{record.paymentMode}</strong></div>
              <div className="girvi-receipt-kv">
                <span>Interest Rate</span>
                <strong>{Number(record.interestRateMonthly || 0)}% / month</strong>
              </div>
            </div>
            <div>
              <div className="girvi-receipt-kv">
                <span>Original Principal</span>
                <strong>{formatCurrency(originalPrincipal)}</strong>
              </div>
              <div className="girvi-receipt-kv">
                <span>Interest Paid</span>
                <strong>{formatCurrency(record.interestPaid || 0)}</strong>
              </div>
              <div className="girvi-receipt-kv">
                <span>Principal Paid</span>
                <strong>{formatCurrency(record.principalPaid || 0)}</strong>
              </div>
              {isRelease && record.settlementInterest != null && (
                <div className="girvi-receipt-kv">
                  <span>Final Interest</span>
                  <strong>{formatCurrency(record.settlementInterest)}</strong>
                </div>
              )}
              {isRelease && Number(record.settlementDiscount || 0) > 0 && (
                <div className="girvi-receipt-kv">
                  <span>Discount</span>
                  <strong>-{formatCurrency(record.settlementDiscount)}</strong>
                </div>
              )}
            </div>
          </div>
        </div>

        {payments.length > 0 && (
          <div className="girvi-receipt-box">
            <h4>Payment History (जमा तपशील)</h4>
            {payments.map((p) => (
              <div key={p.id} className="girvi-receipt-kv">
                <span>
                  {formatDate(p.paymentDate)} · {p.paymentType.replace('_', ' ')} ({p.paymentMode})
                  {p.billingMonth ? ` · For ${formatBillingMonth(p.billingMonth)}` : ''}
                  {p.note ? ` — ${p.note}` : ''}
                </span>
                <strong>{formatCurrency(p.amount)}</strong>
              </div>
            ))}
          </div>
        )}

        <div className="girvi-receipt-total-bar">
          <div>
            <div className="girvi-receipt-total-label">
              {isRelease ? 'Total Received / Settled' : 'Amount Given Against Ornament'}
            </div>
            <strong>
              {formatCurrency(isRelease ? record.totalPaid || 0 : record.principalAmount)}
            </strong>
          </div>
          <div className="girvi-receipt-total-right">
            {isRelease ? (
              <>Status: <strong className="girvi-closed-text">CLOSED &amp; RETURNED</strong></>
            ) : (
              <>Remaining Principal: <strong>{formatCurrency(record.remainingPrincipal)}</strong></>
            )}
          </div>
        </div>

        {record.notes && (
          <div className="girvi-receipt-terms">
            <strong>Condition / Note:</strong> {record.notes}
          </div>
        )}

        <div className="girvi-receipt-terms">
          {isRelease
            ? 'मी प्रमाणित करतो/करते की वर नमूद केलेले माझे तारण दागिने मला सुखरूप व योग्य स्थितीत परत मिळाले आहेत आणि कोणतीही तक्रार शिल्लक नाही.'
            : 'वरील दागिना स्वेच्छेने तारण ठेवला असून मुद्दल व ठरलेल्या दरानुसार व्याज भरल्यानंतर दागिना परत घेता येईल. सोडवणुकीसाठी ही पावती सोबत आणावी.'}
        </div>

        <div className="girvi-signature-row">
          <div className="girvi-sign-line">Client Signature (ग्राहकाची सही)</div>
          <div className="girvi-sign-line">For {shop.name || DEFAULT_SHOP.name}</div>
        </div>
      </div>

      <footer className="girvi-receipt-footer">
        <div className="girvi-receipt-footer-left">
          <div className="girvi-receipt-footer-brand">{shop.name || DEFAULT_SHOP.name}</div>
          <div>📍 {shop.address || DEFAULT_SHOP.address}</div>
          {shop.gstin && <div>GSTIN: {shop.gstin}</div>}
        </div>
        <div className="girvi-receipt-footer-right">
          {ownerName && (
            <div>
              <strong>Proprietor / Owner:</strong> {ownerName}
            </div>
          )}
          <div>
            <strong>📞 Contact:</strong> {shop.phone || DEFAULT_SHOP.phone}
          </div>
          <div className="girvi-receipt-footer-web">{websiteUrl}</div>
        </div>
      </footer>
    </article>
  );
});

export default GirviReceiptPaper;
