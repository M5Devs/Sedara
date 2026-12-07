// See https://svelte.dev/docs/kit/types#app
declare global {
  namespace App {
    interface Error {
      message: string;
    }
  }

  interface GoogleTokenResponse {
    access_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  }

  interface GoogleTokenClient {
    requestAccessToken(options?: { prompt?: '' | 'consent' | 'select_account' }): void;
  }

  interface GoogleOAuth2 {
    initTokenClient(config: {
      client_id: string;
      scope: string;
      callback: (response: GoogleTokenResponse) => void;
      error_callback?: (error: { type: string; message?: string }) => void;
    }): GoogleTokenClient;
  }

  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleOAuth2;
      };
    };
  }
}

export {};
