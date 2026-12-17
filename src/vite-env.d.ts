/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_USE_FAKE_DATA?: 'true' | 'false';
  readonly VITE_AUTH_MODE?: 'bearer' | 'cookie';
  readonly VITE_ENABLE_GALLERY?: 'true' | 'false';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
