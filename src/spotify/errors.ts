export type ErrorCode = 'signin' | 'network' | 'limited' | 'forbidden' | 'nodevice' | 'server';

/** An error with a message for the screen. It never contains a token. */
export class SpotifyError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = 'SpotifyError';
    this.code = code;
  }
}
