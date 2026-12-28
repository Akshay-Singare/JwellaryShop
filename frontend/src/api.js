const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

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
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  };

  if (config.body !== undefined && typeof config.body !== 'string') {
    config.body = JSON.stringify(config.body);
  }

  let response;
  try {
    response = await fetch(url, config);
  } catch {
    const err = new Error(
      'Unable to reach the Spring Boot backend at http://localhost:8080. Make sure the backend server and MySQL are running.'
    );
    err.status = 0;
    err.isNetworkError = true;
    throw err;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/api/auth/') && !path.startsWith('/api/public/')) {
      unauthorizedHandler?.();
    }
    const isProxyDown =
      !data && (response.status === 502 || response.status === 503 || response.status === 504);
    const err = new Error(
      data?.message ||
        (isProxyDown
          ? 'Unable to reach the Spring Boot backend at http://localhost:8080. Make sure the backend server and MySQL are running.'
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

  login(payload) {
    return request('/api/auth/login', { method: 'POST', body: payload });
  },

  logout() {
    return request('/api/auth/logout', { method: 'POST' });
  },

  me() {
    return request('/api/auth/me');
  },

  updateProfile(payload) {
    return request('/api/auth/profile', { method: 'PUT', body: payload });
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

  getMetalRates(refresh = false) {
    return request('/api/metal-rates', {}, { refresh });
  },

  async uploadCustomerReport(customerId, pdfBlob, reportNo, fileName = 'report.pdf') {
    const formData = new FormData();
    formData.append('file', pdfBlob, fileName);
    if (reportNo) formData.append('reportNo', reportNo);

    const url = buildUrl(`/api/customers/${customerId}/report`);
    let response;
    try {
      response = await fetch(url, { method: 'POST', credentials: 'include', body: formData });
    } catch {
      const err = new Error(
        'Unable to reach the Spring Boot backend at http://localhost:8080. Make sure the backend server and MySQL are running.'
      );
      err.status = 0;
      err.isNetworkError = true;
      throw err;
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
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
      response = await fetch(url, { method: 'POST', credentials: 'include', body: formData });
    } catch {
      const err = new Error(
        'Unable to reach the Spring Boot backend at http://localhost:8080. Make sure the backend server and MySQL are running.'
      );
      err.status = 0;
      err.isNetworkError = true;
      throw err;
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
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
      response = await fetch(url, { method: 'POST', credentials: 'include', body: formData });
    } catch {
      const err = new Error(
        'Unable to reach the Spring Boot backend at http://localhost:8080. Make sure the backend server and MySQL are running.'
      );
      err.status = 0;
      err.isNetworkError = true;
      throw err;
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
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
      response = await fetch(url, { method: 'PUT', credentials: 'include', body: formData });
    } catch {
      const err = new Error(
        'Unable to reach the Spring Boot backend at http://localhost:8080. Make sure the backend server and MySQL are running.'
      );
      err.status = 0;
      err.isNetworkError = true;
      throw err;
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      if (response.status === 401) {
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
