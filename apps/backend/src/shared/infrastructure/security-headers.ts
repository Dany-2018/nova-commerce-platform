interface HeaderResponse {
  setHeader(name: string, value: string): unknown;
}

export function permissionsPolicy(_request: unknown, response: HeaderResponse, next: () => void): void {
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), usb=()');
  next();
}

export function checkoutNoStore(_request: unknown, response: HeaderResponse, next: () => void): void {
  response.setHeader('Cache-Control', 'no-store');
  next();
}
