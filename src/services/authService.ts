import { API_ENDPOINTS } from "@/config/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { File, UploadType } from "expo-file-system";
import { Platform } from "react-native";


const AUTH_TOKEN_KEY = "@novinaldiapp_token";
const AUTH_USER_KEY = "@novinaldiapp_user";

export interface UserData {
  id: number;
  name: string;
  email: string;
  no_hp: string | null;
  foto: string | null;
  foto_url?: string | null;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  token: string;
  user: UserData;
}

export interface AuthSession {
  token: string;
  user: UserData;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  no_hp: string;
  password: string;
  password_confirmation: string;
}

interface ProfileResponse {
  message: string;
  user: UserData;
}

interface PhotoUploadAsset {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
  file?: Blob;
}

function parseApiPayload<T>(ok: boolean, status: number, data: unknown): T {
  if (!ok) {
    if (typeof data === "object" && data !== null) {
      const payload = data as {
        errors?: Record<string, string[]>;
        message?: string;
      };
      const firstError = Object.values(payload.errors ?? {})[0]?.[0];
      if (firstError) {
        throw new Error(firstError);
      }
      if (payload.message) {
        throw new Error(payload.message);
      }
    }

    throw new Error(`Permintaan gagal dengan status HTTP ${status}.`);
  }

  return data as T;
}

async function handleApiResponse<T>(response: Response): Promise<T> {
  const data: unknown = await response.json().catch(() => null);
  return parseApiPayload<T>(response.ok, response.status, data);
}

function authHeaders(token: string): Record<string, string> {
  return {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export async function loginApi(payload: LoginPayload): Promise<AuthResponse> {
  try {
    const response = await fetch(API_ENDPOINTS.LOGIN, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    return await handleApiResponse<AuthResponse>(response);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "Tidak dapat terhubung ke server Laravel. Pastikan server berjalan (--host=0.0.0.0) dan IP Wi-Fi sudah sesuai.",
      );
    }
    throw error;
  }
}

export async function registerApi(
  payload: RegisterPayload,
): Promise<AuthResponse> {
  try {
    const response = await fetch(API_ENDPOINTS.REGISTER, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    return await handleApiResponse<AuthResponse>(response);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "Tidak dapat terhubung ke server Laravel. Periksa koneksi Wi-Fi dan alamat API_BASE_URL.",
      );
    }
    throw error;
  }
}

export async function logoutApi(token: string): Promise<void> {
  try {
    await fetch(API_ENDPOINTS.LOGOUT, {
      method: "POST",
      headers: {
        ...authHeaders(token),
        "Content-Type": "application/json",
      },
    });
  } catch {
    // Bersihkan sesi lokal meskipun server tidak dapat dihubungi.
  }
}

export async function saveAuthSession(
  user: UserData,
  token: string,
): Promise<void> {
  await AsyncStorage.multiSet([
    [AUTH_TOKEN_KEY, token],
    [AUTH_USER_KEY, JSON.stringify(user)],
  ]);
}

export async function getAuthSession(): Promise<AuthSession | null> {
  const values = await AsyncStorage.multiGet([AUTH_TOKEN_KEY, AUTH_USER_KEY]);
  const token = values[0]?.[1];
  const userJson = values[1]?.[1];

  if (!token || !userJson) {
    return null;
  }

  try {
    return { token, user: JSON.parse(userJson) as UserData };
  } catch {
    return null;
  }
}

export async function updateStoredUser(user: UserData): Promise<void> {
  await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

export async function clearAuthSession(): Promise<void> {
  await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, AUTH_USER_KEY]);
}

export async function fetchProfileApi(
  token: string,
): Promise<ProfileResponse> {
  const response = await fetch(API_ENDPOINTS.PROFILE, {
    method: "GET",
    headers: authHeaders(token),
  });

  return handleApiResponse<ProfileResponse>(response);
}

export async function updateProfileApi(
  token: string,
  payload: Pick<UserData, "name" | "email" | "no_hp">,
): Promise<ProfileResponse> {
  const response = await fetch(API_ENDPOINTS.UPDATE_PROFILE, {
    method: "PUT",
    headers: {
      ...authHeaders(token),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return handleApiResponse<ProfileResponse>(response);
}

export async function updatePasswordApi(
  token: string,
  payload: {
    current_password: string;
    password: string;
    password_confirmation: string;
  },
): Promise<{ message: string }> {
  const response = await fetch(API_ENDPOINTS.UPDATE_PASSWORD, {
    method: "PUT",
    headers: {
      ...authHeaders(token),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return handleApiResponse<{ message: string }>(response);
}

export async function uploadProfilePhotoApi(
  token: string,
  asset: PhotoUploadAsset,
): Promise<ProfileResponse> {
  type PhotoUploadResponse = ProfileResponse & {
    data?: UserData | { user?: UserData };
  };

  let data: PhotoUploadResponse;
  const mimeType = asset.mimeType || "image/jpeg";

  if (Platform.OS === "web") {
    const formData = new FormData();
    const fallbackExt =
      mimeType === "image/png"
        ? "png"
        : mimeType === "image/webp"
          ? "webp"
          : "jpg";
    const rawName = asset.fileName?.trim();
    const fileName =
      rawName && /\.[a-z0-9]+$/i.test(rawName)
        ? rawName
        : `profile_${Date.now()}.${fallbackExt}`;

    if (asset.file) {
      formData.append("foto", asset.file, fileName);
    } else {
      const blobResponse = await fetch(asset.uri);
      const blob = await blobResponse.blob();
      formData.append("foto", blob, fileName);
    }

    const response = await fetch(API_ENDPOINTS.UPDATE_PHOTO, {
      method: "POST",
      headers: authHeaders(token),
      body: formData,
    });

    data = await handleApiResponse<PhotoUploadResponse>(response);
  } else {
    const uploadResult = await new File(asset.uri).upload(
      API_ENDPOINTS.UPDATE_PHOTO,
      {
        httpMethod: "POST",
        uploadType: UploadType.MULTIPART,
        fieldName: "foto",
        mimeType,
        headers: authHeaders(token),
      },
    );

    let parsedBody: unknown = null;
    try {
      parsedBody = uploadResult.body ? JSON.parse(uploadResult.body) : null;
    } catch {
      parsedBody = null;
    }

    const isOk = uploadResult.status >= 200 && uploadResult.status < 300;
    data = parseApiPayload<PhotoUploadResponse>(
      isOk,
      uploadResult.status,
      parsedBody,
    );
  }

  const user =
    data.user ??
    (data.data && "user" in data.data ? data.data.user : data.data);

  if (!user) {
    throw new Error("Respons server tidak menyertakan data profil terbaru.");
  }

  return {
    message: data.message || "Foto profil berhasil diperbarui.",
    user,
  };
}
