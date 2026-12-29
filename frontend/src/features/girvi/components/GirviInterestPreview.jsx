import { formatCurrency } from '../../../utils/format';

export default function GirviInterestPreview({ preview }) {
  if (!preview) return null;

  return (
    <div className="girvi-interest-preview girvi-col-span-all" aria-live="polite">
      <div className="girvi-interest-preview-head">
        <strong>Interest Calculation Preview (व्याज अंदाज)</strong>
      </div>

      <div className="girvi-interest-stats">
        <div className="girvi-interest-stat">
          <span>Per Month ({preview.rate}%)</span>
          <strong>{formatCurrency(preview.monthlyInterest)}</strong>
        </div>
        <div className="girvi-interest-stat">
          <span>Per Day (approx.)</span>
          <strong>{formatCurrency(preview.dailyInterest)}</strong>
        </div>
        {preview.hasValidDue ? (
          <>
            <div className="girvi-interest-stat">
              <span>Interest ({preview.days} days)</span>
              <strong>{formatCurrency(preview.calculatedInterest)}</strong>
            </div>
            <div className="girvi-interest-stat girvi-interest-stat-total">
              <span>Total Return (Principal + Interest)</span>
              <strong>{formatCurrency(preview.totalPayable)}</strong>
            </div>
          </>
        ) : (
          <div className="girvi-interest-hint">
            Select Expected Return Date to see total interest &amp; return amount.
          </div>
        )}
      </div>
    </div>
  );
}
