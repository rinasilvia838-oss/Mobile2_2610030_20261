
export const API_BASE_URL =process.env.EXPO_PUBLIC_API_URL ??
  "https://laravel261003020261-production.up.railway.app/api";
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

export const API_ENDPOINTS = {
  LOGIN: `${API_BASE_URL}/login`,
  REGISTER: `${API_BASE_URL}/register`,
  PROFILE: `${API_BASE_URL}/profile`,
  UPDATE_PROFILE: `${API_BASE_URL}/profile`,
  UPDATE_PASSWORD: `${API_BASE_URL}/profile/password`,
  UPDATE_PHOTO: `${API_BASE_URL}/profile/photo`,

  LOGOUT: `${API_BASE_URL}/logout`,
};

export function getStorageImageUrl(path?: string | null): string | null {
  const trimmed = path?.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return trimmed;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    if (API_ORIGIN.startsWith("https://") && trimmed.startsWith("http://")) {
      try {
        const parsed = new URL(trimmed);
        const originUrl = new URL(API_ORIGIN);
        if (parsed.host === originUrl.host) {
          parsed.protocol = "https:";
          return parsed.toString();
        }
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }

  let normalized = trimmed.replace(/^\/+/, "");
  if (normalized.startsWith("public/")) {
    normalized = normalized.slice("public/".length);
  }
  if (normalized.startsWith("storage/")) {
    return `${API_ORIGIN}/${normalized}`;
  }

  return `${API_ORIGIN}/storage/${normalized}`;
}
