import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

export async function GET() {
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) {
      return NextResponse.json({ configured: false, config: null });
    }
    const raw = fs.readFileSync(configPath, 'utf-8');
    const config = JSON.parse(raw);
    return NextResponse.json({
      configured: Boolean(config?.apiKey && config?.projectId),
      config,
    });
  } catch {
    return NextResponse.json({ configured: false, config: null });
  }
}
