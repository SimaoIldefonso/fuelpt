import axios, { AxiosError } from 'axios';
import { useAuthStore } from '../store/authStore';

export const api = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000',
  timeout: 30000,
});

api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (config.url?.includes('/coach')) {
      config.timeout = 60000;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().clearToken();
    }

    const config = error.config as any;
    if (!config) return Promise.reject(error);

    config.retryCount = config.retryCount ?? 0;
    const shouldRetry =
      (!error.response || error.response.status >= 500) && config.retryCount < 3;

    if (shouldRetry) {
      config.retryCount += 1;
      await new Promise((resolve) => setTimeout(resolve, 1000 * config.retryCount));
      return api(config);
    }

    if (error.code === 'ECONNABORTED') {
      error.message = 'A ligação excedeu o tempo limite. Por favor, tente novamente.';
    } else if (!error.response) {
      error.message = 'Erro de rede. Verifique a sua ligação à internet.';
    }

    return Promise.reject(error);
  },
);
