const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'mj_admin_token';

function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage restriction errors; cookie auth still applies
  }
}

function getAuthHeaders(extra = {}) {
  const token = getStoredToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
}

function createNetworkError() {
  const target = API_BASE_URL || `${window.location.origin} (API proxy)`;
  const err = new Error(
    `Unable to reach the backend at ${target}. Make sure the server is running and CORS allows ${window.location.origin}.`
  );
  err.status = 0;
  err.isNetworkError = true;
  return err;
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

function buildUrl(path, params) {
  const query = new URLSearchParams();
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      const str = typeof value === 'string' ? value.trim() : String(value);
      if (str !== '' && str !== 'false') {
        query.set(key, str);
      } else if (typeof value === 'boolean' && value === true) {
        query.set(key, 'true');
      }
    });
  }
  const qs = query.toString();
  return `${API_BASE_URL}${path}${qs ? `?${qs}` : ''}`;
}

async function request(path, options = {}, params = null) {
  const url = buildUrl(path, params);
  const config = {
    credentials: 'include',
    ...options,
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    }),
  };

  if (config.body !== undefined && typeof config.body !== 'string') {
    config.body = JSON.stringify(config.body);
  }

  let response;
  try {
    response = await fetch(url, config);
  } catch {
    throw createNetworkError();
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/api/public/')) {
      setStoredToken('');
      if (!path.startsWith('/api/auth/')) {
        unauthorizedHandler?.();
      }
    }
    const isProxyDown =
      !data && (response.status === 502 || response.status === 503 || response.status === 504);
    const err = new Error(
      data?.message ||
        (isProxyDown
          ? createNetworkError().message
          : `Request failed (${response.status})`)
    );
    err.status = response.status;
    err.fieldErrors = data?.fieldErrors || null;
    err.payload = data;
    err.isNetworkError = isProxyDown;
    throw err;
  }

  return data;
}

export const api = {
  hasStoredToken() {
    return Boolean(getStoredToken());
  },

  getPublicShop() {
    return request('/api/public/shop');
  },

  getPublicRates() {
    return request('/api/public/rates');
  },

  getPublicPhotos() {
    return request('/api/public/photos');
  },

  getPublicPhotoFileUrl(id) {
    return buildUrl(`/api/public/photos/${id}/file`);
  },

  async login(payload) {
    const data = await request('/api/auth/login', { method: 'POST', body: payload });
    if (data?.token) setStoredToken(data.token);
    return data;
  },

  async logout() {
    try {
      return await request('/api/auth/logout', { method: 'POST' });
    } finally {
      setStoredToken('');
    }
  },

  me() {
    return request('/api/auth/me');
  },

  async updateProfile(payload) {
    const data = await request('/api/auth/profile', { method: 'PUT', body: payload });
    if (data?.token) setStoredToken(data.token);
    return data;
  },

  getSettings() {
    return request('/api/settings');
  },

  updateSettings(payload) {
    return request('/api/settings', { method: 'PUT', body: payload });
  },

  getDashboard() {
    return request('/api/dashboard');
  },

  getCustomersPage({ search = '', includeInactive = false, page = 0, size = 10 } = {}) {
    return request('/api/customers/page', {}, { search, includeInactive, page, size });
  },

  createCustomer(payload) {
    return request('/api/customers', { method: 'POST', body: payload });
  },

  updateCustomer(id, payload) {
    return request(`/api/customers/${id}`, { method: 'PUT', body: payload });
  },

  deleteCustomer(id) {
    return request(`/api/customers/${id}`, { method: 'DELETE' });
  },

  getMetalRates() {
    return request('/api/metal-rates');
  },

  updateMetalRates(payload) {
    return request('/api/metal-rates', { method: 'PUT', body: payload });
  },

  async uploadCustomerReport(customerId, pdfBlob, reportNo, fileName = 'report.pdf') {
    const formData = new FormData();
    formData.append('file', pdfBlob, fileName);
    if (reportNo) formData.append('reportNo', reportNo);

    const url = buildUrl(`/api/customers/${customerId}/report`);
    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: formData,
      });
    } catch {
      throw createNetworkError();
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
        setStoredToken('');
        unauthorizedHandler?.();
      }
      const err = new Error(data?.message || `Failed to save report PDF (${response.status})`);
      err.status = response.status;
      throw err;
    }
    return data;
  },

  getCustomerReportUrl(customerId) {
    return buildUrl(`/api/customers/${customerId}/report`);
  },

  createPavtiShareLink(customerId) {
    return request(`/api/customers/${customerId}/report/share-link`, { method: 'POST' });
  },

  getWhatsAppStatus() {
    return request('/api/whatsapp/status');
  },

  async sendPavtiViaWhatsApp(customerId, pdfBlob, { phone = '', caption = '', fileName = 'MJ-Pavti.pdf' } = {}) {
    const formData = new FormData();
    formData.append('file', pdfBlob, fileName);
    if (phone) formData.append('phone', phone);
    if (caption) formData.append('caption', caption);

    const url = buildUrl(`/api/customers/${customerId}/report/send-whatsapp`);
    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: formData,
      });
    } catch {
      throw createNetworkError();
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
        setStoredToken('');
        unauthorizedHandler?.();
      }
      const err = new Error(data?.message || `Failed to send Pavti on WhatsApp (${response.status})`);
      err.status = response.status;
      throw err;
    }
    return data;
  },

  getPhotos() {
    return request('/api/photos');
  },

  async uploadPhoto(file, { title = '', description = '', category = '' } = {}) {
    const formData = new FormData();
    formData.append('file', file);
    if (title.trim()) formData.append('title', title.trim());
    if (description.trim()) formData.append('description', description.trim());
    if (category.trim()) formData.append('category', category.trim());

    const url = buildUrl('/api/photos');
    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: formData,
      });
    } catch {
      throw createNetworkError();
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
        setStoredToken('');
        unauthorizedHandler?.();
      }
      const err = new Error(data?.message || `Failed to upload photo (${response.status})`);
      err.status = response.status;
      throw err;
    }
    return data;
  },

  deletePhoto(id) {
    return request(`/api/photos/${id}`, { method: 'DELETE' });
  },

  async updatePhoto(id, { file = null, title, description, category } = {}) {
    const formData = new FormData();
    if (file) formData.append('file', file);
    if (title !== undefined) formData.append('title', title);
    if (description !== undefined) formData.append('description', description);
    if (category !== undefined) formData.append('category', category);

    const url = buildUrl(`/api/photos/${id}`);
    let response;
    try {
      response = await fetch(url, {
        method: 'PUT',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: formData,
      });
    } catch {
      throw createNetworkError();
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
        setStoredToken('');
        unauthorizedHandler?.();
      }
      const err = new Error(data?.message || `Failed to update photo (${response.status})`);
      err.status = response.status;
      throw err;
    }
    return data;
  },

  getPhotoFileUrl(id) {
    return buildUrl(`/api/photos/${id}/file`);
  },
};
