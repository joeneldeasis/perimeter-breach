/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEFAULT_COLYSEUS_URL?: string;
  readonly VITE_APP_BUILD_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}