export const appEnv = {
  firebase: {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  },
  teacherUid: import.meta.env.VITE_TEACHER_UID || '',
  cloudinary: {
    cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '',
    apiKey: import.meta.env.VITE_CLOUDINARY_API_KEY || '',
    uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'toko_sd_ist_images',
  },
  mediaServerUrl: (import.meta.env.VITE_MEDIA_SERVER_URL || '').replace(/\/+$/, ''),
};

export function isFirebaseConfigured(): boolean {
  const { apiKey, authDomain, projectId, appId } = appEnv.firebase;
  return Boolean(apiKey && authDomain && projectId && appId);
}

export function isCloudinaryPublicConfigured(): boolean {
  return Boolean(
    appEnv.cloudinary.cloudName &&
      appEnv.cloudinary.apiKey &&
      appEnv.cloudinary.uploadPreset,
  );
}

export function getMediaApiBaseUrl(): string {
  return appEnv.mediaServerUrl;
}
