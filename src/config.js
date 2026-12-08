const configuredApiBaseUrl = process.env.REACT_APP_API_BASE_URL;
const isProduction = process.env.NODE_ENV === "production";
const hostname =
  typeof window === "undefined" ? "localhost" : window.location.hostname;
const defaultApiBaseUrl = isProduction
  ? typeof window === "undefined"
    ? ""
    : window.location.origin
  : `http://${hostname}:5000`;

export const API_BASE_URL = (
  configuredApiBaseUrl || defaultApiBaseUrl
).replace(/\/+$/, "");
