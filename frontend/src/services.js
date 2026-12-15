import * as real from './api';
import * as fake from './mock-api';
export const MOCK = import.meta.env.VITE_MOCK !== 'false';
export const { api, put, refresh, clearToken } = MOCK ? fake : real;
