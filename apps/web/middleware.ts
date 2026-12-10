import { buildContentSecurityPolicy } from '@/lib/security/csp';
import { canonicalRedirect, siteOrigin } from '@/lib/security/siteOrigin';
import { NextResponse, type NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  if (request.method === 'GET' || request.method === 'HEAD') {
    const target = canonicalRedirect(
      request.headers.get('host'),
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
      siteOrigin(),
    );
    if (target) return NextResponse.redirect(target, 308);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = buildContentSecurityPolicy(nonce, process.env.NODE_ENV === 'development');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', policy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico|images/|.*\\.(?:png|webp|jpg|jpeg|svg|ico)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
