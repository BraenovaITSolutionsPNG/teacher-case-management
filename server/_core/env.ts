/**
 * Where this deployment's configuration comes from, read once at import.
 */
export const ENV = {
  isProduction: process.env.NODE_ENV === "production",

  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",

  /**
   * Local disk fallback for object storage in development.
   */
  get useLocalStorage() {
    return !this.isProduction && !this.forgeApiUrl;
  },
};
