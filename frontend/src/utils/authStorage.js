const TOKEN_KEY = 'mj_admin_token';

/**
 * Single source of truth for persisting the Admin JWT in browser localStorage.
 */
export const authStorage = {
  getToken() {
    try {
      return window.localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  },

  setToken(token) {
    try {
      if (token) {
        window.localStorage.setItem(TOKEN_KEY, token);
      } else {
        window.localStorage.removeItem(TOKEN_KEY);
      }
    } catch {
      // Ignore storage restriction errors; HttpOnly cookie auth still applies
    }
  },

  clearToken() {
    try {
      window.localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore storage restriction errors
    }
  },

  hasToken() {
    return Boolean(this.getToken());
  },
};
