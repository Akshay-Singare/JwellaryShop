import { authStorage } from './utils/authStorage';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function buildAuthHeaders(token, extra = {}) {
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
}

/**
 * Ignore 401 responses from stale requests started before the latest login.
 */
function handleUnauthorized(path, requestToken, message) {
  if (path.startsWith('/api/public/')) return;
  const currentToken = authStorage.getToken();
  const isSameSession = requestToken === currentToken;
  if (!isSameSession) return;

  console.warn(`[auth] 401 on ${path}: ${message || 'Unauthorized'}`);
  authStorage.clearToken();
  if (!path.startsWith('/api/auth/')) {
    unauthorizedHandler?.();
  }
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
  const requestToken = authStorage.getToken();
  const config = {
    credentials: 'include',
    ...options,
    headers: buildAuthHeaders(requestToken, {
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
    if (response.status === 401) {
      handleUnauthorized(path, requestToken, data?.message);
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
    return authStorage.hasToken();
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
    if (data?.token) authStorage.setToken(data.token);
    return data;
  },

  async logout() {
    try {
      return await request('/api/auth/logout', { method: 'POST' });
    } finally {
      authStorage.clearToken();
    }
  },

  me() {
    return request('/api/auth/me');
  },

  async updateProfile(payload) {
    const data = await request('/api/auth/profile', { method: 'PUT', body: payload });
    if (data?.token) authStorage.setToken(data.token);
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

    const path = `/api/customers/${customerId}/report`;
    const url = buildUrl(path);
    const requestToken = authStorage.getToken();
    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(requestToken),
        body: formData,
      });
    } catch {
      throw createNetworkError();
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized(path, requestToken, data?.message);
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

    const path = `/api/customers/${customerId}/report/send-whatsapp`;
    const url = buildUrl(path);
    const requestToken = authStorage.getToken();
    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(requestToken),
        body: formData,
      });
    } catch {
      throw createNetworkError();
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized(path, requestToken, data?.message);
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

    const path = '/api/photos';
    const url = buildUrl(path);
    const requestToken = authStorage.getToken();
    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(requestToken),
        body: formData,
      });
    } catch {
      throw createNetworkError();
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized(path, requestToken, data?.message);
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

    const path = `/api/photos/${id}`;
    const url = buildUrl(path);
    const requestToken = authStorage.getToken();
    let response;
    try {
      response = await fetch(url, {
        method: 'PUT',
        credentials: 'include',
        headers: buildAuthHeaders(requestToken),
        body: formData,
      });
    } catch {
      throw createNetworkError();
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized(path, requestToken, data?.message);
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

  getGirviSummary() {
    return request('/api/girvi/summary');
  },

  getGirviPage({ search = '', status = '', page = 0, size = 10 } = {}) {
    return request('/api/girvi', {}, { search, status, page, size });
  },

  getGirviById(id) {
    return request(`/api/girvi/${id}`);
  },

  createGirvi(payload) {
    return request('/api/girvi', { method: 'POST', body: payload });
  },

  updateGirvi(id, payload) {
    return request(`/api/girvi/${id}`, { method: 'PUT', body: payload });
  },

  addGirviPayment(girviId, payload) {
    return request(`/api/girvi/${girviId}/payments`, { method: 'POST', body: payload });
  },

  deleteGirviPayment(girviId, paymentId) {
    return request(`/api/girvi/${girviId}/payments/${paymentId}`, { method: 'DELETE' });
  },

  closeGirvi(girviId, payload) {
    return request(`/api/girvi/${girviId}/close`, { method: 'POST', body: payload });
  },

  async downloadGirviExport() {
    const path = '/api/girvi/export';
    const url = buildUrl(path);
    const requestToken = authStorage.getToken();
    let response;
    try {
      response = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: buildAuthHeaders(requestToken),
      });
    } catch {
      throw createNetworkError();
    }

    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized(path, requestToken, 'Unauthorized');
      }
      throw new Error(`Failed to export Girvi backup (${response.status})`);
    }
    return response.blob();
  },

  getPendingInterests(search = '') {
    return request('/api/girvi/pending-interest', {}, { search });
  },

  generatePendingInterests() {
    return request('/api/girvi/pending-interest/generate', { method: 'POST' });
  },

  addPendingInterestToPrincipal(id) {
    return request(`/api/girvi/pending-interest/${id}/add-to-principal`, { method: 'POST' });
  },

  markPendingInterestPaid(id) {
    return request(`/api/girvi/pending-interest/${id}/mark-paid`, { method: 'POST' });
  },

  getGirviClientsPage({ search = '', page = 0, size = 10 } = {}) {
    return request('/api/girvi/clients', {}, { search, page, size });
  },

  searchGirviClients(q = '') {
    return request('/api/girvi/clients/search', {}, { q });
  },

  getGirviClientById(id) {
    return request(`/api/girvi/clients/${id}`);
  },

  createGirviClient(payload) {
    return request('/api/girvi/clients', { method: 'POST', body: payload });
  },

  updateGirviClient(id, payload) {
    return request(`/api/girvi/clients/${id}`, { method: 'PUT', body: payload });
  },

  async uploadGirviClientPhoto(id, file) {
    const formData = new FormData();
    formData.append('file', file);

    const path = `/api/girvi/clients/${id}/photo`;
    const url = buildUrl(path);
    const requestToken = authStorage.getToken();
    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(requestToken),
        body: formData,
      });
    } catch {
      throw createNetworkError();
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized(path, requestToken, data?.message);
      }
      const err = new Error(data?.message || `Failed to upload client photo (${response.status})`);
      err.status = response.status;
      throw err;
    }
    return data;
  },

  deleteGirviClientPhoto(id) {
    return request(`/api/girvi/clients/${id}/photo`, { method: 'DELETE' });
  },

  async uploadGirviItemPhoto(id, file) {
    const formData = new FormData();
    formData.append('file', file);

    const path = `/api/girvi/${id}/item-photo`;
    const url = buildUrl(path);
    const requestToken = authStorage.getToken();
    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(requestToken),
        body: formData,
      });
    } catch {
      throw createNetworkError();
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized(path, requestToken, data?.message);
      }
      const err = new Error(data?.message || `Failed to upload ornament photo (${response.status})`);
      err.status = response.status;
      throw err;
    }
    return data;
  },

  deleteGirviItemPhoto(id) {
    return request(`/api/girvi/${id}/item-photo`, { method: 'DELETE' });
  },

  async fetchGirviItemPhotoBlob(id) {
    const path = `/api/girvi/${id}/item-photo`;
    const url = buildUrl(path);
    const requestToken = authStorage.getToken();
    let response;
    try {
      response = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: buildAuthHeaders(requestToken),
      });
    } catch {
      throw createNetworkError();
    }
    if (response.status === 404) return null;
    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized(path, requestToken, 'Unauthorized');
      }
      throw new Error(`Failed to load ornament photo (${response.status})`);
    }
    return response.blob();
  },

  async fetchGirviClientPhotoBlob(id) {
    const path = `/api/girvi/clients/${id}/photo`;
    const url = buildUrl(path);
    const requestToken = authStorage.getToken();
    let response;
    try {
      response = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: buildAuthHeaders(requestToken),
      });
    } catch {
      throw createNetworkError();
    }
    if (response.status === 404) return null;
    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized(path, requestToken, 'Unauthorized');
      }
      throw new Error(`Failed to load client photo (${response.status})`);
    }
    return response.blob();
  },
};
