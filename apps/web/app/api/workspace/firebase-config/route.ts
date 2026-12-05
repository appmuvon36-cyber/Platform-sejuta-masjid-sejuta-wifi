import { NextResponse } from 'next/server';

// Firebase web config is read from server environment variables so that no
// project credentials are committed to the repository. All four values are
// required; if any is missing the Workspace integration reports unconfigured.
export async function GET() {
  const apiKey = process.env.FIREBASE_WEB_API_KEY;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const appId = process.env.FIREBASE_APP_ID;
  const authDomain = process.env.FIREBASE_AUTH_DOMAIN;

  if (!apiKey || !projectId || !appId || !authDomain) {
    return NextResponse.json({ configured: false, config: null });
  }

  return NextResponse.json({
    configured: true,
    config: {
      apiKey,
      projectId,
      appId,
      authDomain,
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || undefined,
      messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || undefined,
    },
  });
}
