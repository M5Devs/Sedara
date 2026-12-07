const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GIS_SRC = 'https://accounts.google.com/gsi/client';
const UPLOAD_ENDPOINT =
  'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink';

let gisLoader: Promise<void> | null = null;

export type DriveFile = {
  id: string;
  name: string;
  webViewLink?: string;
};

function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisLoader) return gisLoader;

  gisLoader = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);
    const script = existing ?? document.createElement('script');
    let settled = false;
    let poll = 0;
    let timeout = 0;

    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      window.clearInterval(poll);
      window.clearTimeout(timeout);
      callback();
    };

    const fail = () => finish(() => reject(new Error('Could not load Google Identity Services.')));

    // The script may already be present and loaded, in which case no `load`
    // event fires — polling covers that case and slow networks alike.
    poll = window.setInterval(() => {
      if (window.google?.accounts?.oauth2) finish(resolve);
    }, 100);
    timeout = window.setTimeout(fail, 15_000);

    script.addEventListener('load', () => finish(resolve), { once: true });
    script.addEventListener('error', fail, { once: true });

    if (!existing) {
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    } else if (window.google?.accounts?.oauth2) {
      finish(resolve);
    }
  }).catch((error) => {
    gisLoader = null;
    throw error;
  });

  return gisLoader;
}

function requestAccessToken(oauth2: GoogleOAuth2, clientId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('Google sign-in timed out.')), 120_000);

    const finish = (callback: () => void) => {
      window.clearTimeout(timeout);
      callback();
    };

    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.access_token) {
          finish(() => resolve(response.access_token as string));
          return;
        }
        finish(() => reject(new Error(response.error_description ?? 'Google sign-in was cancelled.')));
      },
      error_callback: (error) => {
        finish(() => reject(new Error(error.message ?? 'Google sign-in failed.')));
      }
    });

    tokenClient.requestAccessToken({ prompt: 'consent' });
  });
}

async function uploadFile(accessToken: string, blob: Blob, filename: string): Promise<DriveFile> {
  const boundary = `sedara-${crypto.randomUUID()}`;
  const mimeType = blob.type || 'application/octet-stream';
  const metadata = JSON.stringify({ name: filename, mimeType });

  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
    `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    blob,
    `\r\n--${boundary}--`
  ]);

  const response = await fetch(UPLOAD_ENDPOINT, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${accessToken}`,
      'content-type': `multipart/related; boundary=${boundary}`
    },
    body
  });

  if (!response.ok) {
    let message = `Google Drive upload failed (HTTP ${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: { message?: string } };
      if (payload.error?.message) message = payload.error.message;
    } catch {
      // keep the generic message
    }
    throw new Error(message);
  }

  return (await response.json()) as DriveFile;
}

/**
 * Saves a blob to the user's Drive using the `drive.file` scope, which only
 * grants access to files Sedara creates.
 */
export async function saveBlobToDrive(options: {
  clientId: string;
  blob: Blob;
  filename: string;
}): Promise<DriveFile> {
  if (!options.clientId) {
    throw new Error('Google Drive is not configured (PUBLIC_GOOGLE_CLIENT_ID is empty).');
  }

  await loadGis();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services is unavailable.');
  }

  const accessToken = await requestAccessToken(oauth2, options.clientId);
  return uploadFile(accessToken, options.blob, options.filename);
}

/** Downloads a media URL through the streaming proxy, then returns it as a Blob. */
export async function fetchMediaBlob(mediaUrl: string): Promise<Blob> {
  const response = await fetch(`/api/download?url=${encodeURIComponent(mediaUrl)}`);
  if (!response.ok) {
    let message = `Could not download that file (HTTP ${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      // keep the generic message
    }
    throw new Error(message);
  }

  return response.blob();
}
