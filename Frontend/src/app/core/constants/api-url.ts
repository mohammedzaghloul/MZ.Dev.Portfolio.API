import { environment } from '../../../environments/environment';

/**
 * Base URL of the ASP.NET Core API.
 * Sourced from the environment file so there is a single source of truth.
 */
export function getApiBaseUrl(): string {
  return environment.apiUrl;
}

export function getPortfolioApiBaseUrl(): string {
  return environment.apiUrl;
}

/**
 * Absolute origin of the site, used to build shareable links and QR codes.
 * In production `siteUrl` is empty, so the current browser origin is used.
 * On the server there is no origin to read, hence the empty fallback.
 */
export function getSiteUrl(): string {
  if (environment.siteUrl) {
    return environment.siteUrl;
  }

  return typeof window !== 'undefined' ? window.location.origin : '';
}
