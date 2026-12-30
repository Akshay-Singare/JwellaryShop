const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;
const RECEIPT_NO_RE = /^[A-Za-z0-9\-/]{3,40}$/;
const AADHAAR_RE = /^\d{12}$/;
const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;

/**
 * Strips non-digits and clamps to 10 digits for Indian mobile number fields.
 */
export function sanitizePhoneInput(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 10);
}

/**
 * Strips non-digits and clamps to 12 digits for full Aadhaar numbers.
 */
export function sanitizeAadhaarInput(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 12);
}

/**
 * Validates all Girvi pledge form fields before sending to the backend.
 * Returns a map of fieldName -> errorMessage (empty object if valid).
 */
export function validateGirviForm(form) {
  const errors = {};

  const clientName = form.clientName.trim();
  if (clientName.length < 2) {
    errors.clientName = 'Client name must be at least 2 characters.';
  } else if (clientName.length > 120) {
    errors.clientName = 'Client name must be at most 120 characters.';
  }

  const mobile = form.mobileNumber.trim();
  if (mobile && !INDIAN_MOBILE_RE.test(mobile)) {
    errors.mobileNumber = 'Enter a valid 10-digit mobile number (starts with 6-9).';
  }

  const gPhone = form.guarantorPhone.trim();
  if (gPhone && !INDIAN_MOBILE_RE.test(gPhone)) {
    errors.guarantorPhone = 'Enter a valid 10-digit phone number (starts with 6-9).';
  }

  const receipt = form.receiptNo.trim();
  if (receipt && !RECEIPT_NO_RE.test(receipt)) {
    errors.receiptNo = 'Use 3-40 chars: letters, numbers, "-" or "/" only.';
  }

  const idNo = form.idProofNumber.trim();
  if (idNo) {
    if (form.idProofType === 'Aadhaar Card') {
      const compact = idNo.replace(/[\s-]+/g, '');
      if (!AADHAAR_RE.test(compact)) {
        errors.idProofNumber = 'Enter a valid 12-digit Aadhaar number.';
      }
    } else if (form.idProofType === 'PAN Card') {
      if (!PAN_RE.test(idNo.toUpperCase())) {
        errors.idProofNumber = 'PAN must match format ABCDE1234F.';
      }
    } else if (idNo.length < 3) {
      errors.idProofNumber = 'ID proof number must be at least 3 characters.';
    }
  }

  const itemName = form.itemName.trim();
  if (itemName.length < 2) {
    errors.itemName = 'Item name must be at least 2 characters.';
  } else if (itemName.length > 200) {
    errors.itemName = 'Item name must be at most 200 characters.';
  }

  const hasGross = form.grossWeightGrams !== '' && form.grossWeightGrams !== null;
  const hasNet = form.netWeightGrams !== '' && form.netWeightGrams !== null;
  const gross = Number(form.grossWeightGrams);
  const net = Number(form.netWeightGrams);

  if (hasGross && (!Number.isFinite(gross) || gross < 0 || gross > 10000)) {
    errors.grossWeightGrams = 'Gross weight must be between 0 and 10,000 g.';
  }
  if (hasNet && (!Number.isFinite(net) || net < 0 || net > 10000)) {
    errors.netWeightGrams = 'Net weight must be between 0 and 10,000 g.';
  }
  if (hasGross && hasNet && Number.isFinite(gross) && Number.isFinite(net) && net > gross) {
    errors.netWeightGrams = 'Net weight cannot be greater than gross weight.';
  }

  if (form.estimatedValue !== '' && form.estimatedValue !== null) {
    const est = Number(form.estimatedValue);
    if (!Number.isFinite(est) || est < 0) {
      errors.estimatedValue = 'Estimated value cannot be negative.';
    }
  }

  const principal = Number(form.principalAmount);
  if (form.principalAmount === '' || !Number.isFinite(principal) || principal <= 0) {
    errors.principalAmount = 'Enter a principal amount greater than ₹0.';
  }

  const rate = Number(form.interestRateMonthly);
  if (form.interestRateMonthly === '' || !Number.isFinite(rate) || rate < 0 || rate > 25) {
    errors.interestRateMonthly = 'Monthly interest rate must be between 0% and 25%.';
  }

  if (!form.pledgeDate) {
    errors.pledgeDate = 'Pledge date is required.';
  } else if (form.dueDate && form.dueDate < form.pledgeDate) {
    errors.dueDate = 'Due date cannot be before pledge date.';
  }

  return errors;
}

export function validateGirviClientForm(form) {
  const errors = {};
  const fullName = String(form.fullName || '').trim();
  if (fullName.length < 2) {
    errors.fullName = 'Client name must be at least 2 characters.';
  } else if (fullName.length > 120) {
    errors.fullName = 'Client name must be at most 120 characters.';
  }

  const mobile = String(form.mobileNumber || '').trim();
  if (mobile && !INDIAN_MOBILE_RE.test(mobile)) {
    errors.mobileNumber = 'Enter a valid 10-digit mobile number (starts with 6-9).';
  }

  const gPhone = String(form.guarantorPhone || '').trim();
  if (gPhone && !INDIAN_MOBILE_RE.test(gPhone)) {
    errors.guarantorPhone = 'Enter a valid 10-digit phone number (starts with 6-9).';
  }

  const idNo = String(form.idProofNumber || '').trim();
  if (idNo) {
    if (form.idProofType === 'Aadhaar Card') {
      if (!AADHAAR_RE.test(idNo.replace(/[\s-]+/g, ''))) {
        errors.idProofNumber = 'Enter a valid 12-digit Aadhaar number.';
      }
    } else if (form.idProofType === 'PAN Card') {
      if (!PAN_RE.test(idNo.toUpperCase())) {
        errors.idProofNumber = 'PAN must match format ABCDE1234F.';
      }
    } else if (idNo.length < 3) {
      errors.idProofNumber = 'ID proof number must be at least 3 characters.';
    }
  }

  return errors;
}

export function validatePaymentForm({ payDate, payAmount, pledgeDate, payType, remainingPrincipal }) {
  const errors = {};
  if (!payDate) {
    errors.payDate = 'Payment date is required.';
  } else if (pledgeDate && payDate < pledgeDate) {
    errors.payDate = 'Payment date cannot be before pledge date.';
  }
  const amount = Number(payAmount);
  if (payAmount === '' || !Number.isFinite(amount) || amount <= 0) {
    errors.payAmount = 'Payment amount must be greater than ₹0.';
  } else if (
    payType === 'PRINCIPAL' &&
    remainingPrincipal !== undefined &&
    amount > Number(remainingPrincipal)
  ) {
    errors.payAmount = `Part principal cannot exceed remaining principal (₹${Number(remainingPrincipal)}). Use "Return Gold & Close" to settle fully.`;
  }
  return errors;
}

export function validateCloseForm({
  releaseDate,
  pledgeDate,
  settlementInterest,
  settlementDiscount,
  finalPaymentAmount,
}) {
  const errors = {};
  if (!releaseDate) {
    errors.releaseDate = 'Release date is required.';
  } else if (pledgeDate && releaseDate < pledgeDate) {
    errors.releaseDate = 'Release date cannot be before pledge date.';
  }
  if (Number(settlementInterest) < 0 || !Number.isFinite(Number(settlementInterest))) {
    errors.settlementInterest = 'Interest cannot be negative.';
  }
  if (Number(settlementDiscount) < 0 || !Number.isFinite(Number(settlementDiscount))) {
    errors.settlementDiscount = 'Discount cannot be negative.';
  }
  if (
    finalPaymentAmount === '' ||
    !Number.isFinite(Number(finalPaymentAmount)) ||
    Number(finalPaymentAmount) < 0
  ) {
    errors.finalPaymentAmount = 'Final payment cannot be negative.';
  }
  return errors;
}
