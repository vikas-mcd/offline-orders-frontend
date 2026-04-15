import api from "./api";

export interface FileUploadResponse {
  path: string;
  url?: string;
  fileName?: string;
  size?: number;
  mimeType?: string;
}

type UploadPayload = Partial<FileUploadResponse> & {
  data?: Partial<FileUploadResponse>;
  result?: Partial<FileUploadResponse>;
  file?: Partial<FileUploadResponse>;
};

const getApiBaseUrl = () =>
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ??
  "http://localhost:3000";

export const toAbsoluteFileUrl = (value?: string | null): string => {
  if (!value) {
    return "";
  }

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  const baseUrl = getApiBaseUrl().replace(/\/$/, "");
  const normalizedPath = value.startsWith("/") ? value : `/${value}`;
  return `${baseUrl}${normalizedPath}`;
};

/**
 * Upload a file to the server
 * @param file - The file to upload
 * @param folder - The destination folder on the server
 * @returns Promise with upload response containing file path
 */
export async function uploadFile(
  file: File,
  folder: string
): Promise<FileUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await api.post<FileUploadResponse>(
      "/upload/file",
      formData,
      {
        params: {
          folder,
        },
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 30000, // Increase timeout for file uploads
      }
    );

    const responseData = response.data as UploadPayload;
    const uploaded = (responseData?.data ??
      responseData?.result ??
      responseData?.file ??
      responseData) as Partial<FileUploadResponse>;

    const resolvedPath = uploaded.path ?? "";
    if (!resolvedPath) {
      throw new Error("Upload succeeded but file path was not returned by API");
    }

    return {
      ...uploaded,
      path: resolvedPath,
      url: toAbsoluteFileUrl(resolvedPath),
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "File upload failed";
    throw new Error(errorMessage);
  }
}

/**
 * Upload multiple files to the server
 * @param files - Array of files to upload
 * @param folder - The destination folder on the server
 * @returns Promise with array of upload responses
 */
export async function uploadFiles(
  files: File[],
  folder: string
): Promise<FileUploadResponse[]> {
  const uploadPromises = files.map((file) => uploadFile(file, folder));
  return Promise.all(uploadPromises);
}

/**
 * Validate file before upload
 * @param file - The file to validate
 * @param options - Validation options
 * @returns Object with isValid and error message if invalid
 */
export interface FileValidationOptions {
  maxSize?: number; // in bytes
  allowedTypes?: string[]; // MIME types
}

export function validateFile(
  file: File,
  options?: FileValidationOptions
): { isValid: boolean; error?: string } {
  if (!file) {
    return { isValid: false, error: "No file selected" };
  }

  // Check file size
  if (options?.maxSize && file.size > options.maxSize) {
    const maxSizeMB = (options.maxSize / 1024 / 1024).toFixed(2);
    return {
      isValid: false,
      error: `File size exceeds ${maxSizeMB}MB limit`,
    };
  }

  // Check file type
  if (options?.allowedTypes && !options.allowedTypes.includes(file.type)) {
    return {
      isValid: false,
      error: `File type not allowed. Allowed types: ${options.allowedTypes.join(", ")}`,
    };
  }

  return { isValid: true };
}
