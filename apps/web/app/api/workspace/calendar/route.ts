import { NextRequest, NextResponse } from 'next/server';

function getBearerToken(req: NextRequest): string | null {
  const auth = req.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

export async function GET(req: NextRequest) {
  const token = getBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Token OAuth Google Workspace diperlukan.' }, { status: 401 });
  }

  try {
    const now = new Date().toISOString();
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(now)}&maxResults=8&singleEvents=true&orderBy=startTime`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Calendar API error (${res.status}): ${errText}` },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json({ events: data.items ?? [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat jadwal Google Calendar.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const token = getBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Token OAuth Google Workspace diperlukan.' }, { status: 401 });
  }

  try {
    const { summary, description, location, startIso, endIso } = (await req.json()) as {
      summary?: string;
      description?: string;
      location?: string;
      startIso?: string;
      endIso?: string;
    };

    if (!summary || !startIso || !endIso) {
      return NextResponse.json(
        { error: 'Judul agenda, waktu mulai, dan waktu selesai wajib diisi.' },
        { status: 400 }
      );
    }

    const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary,
        description: description || '',
        location: location || '',
        start: { dateTime: startIso, timeZone: 'Asia/Jakarta' },
        end: { dateTime: endIso, timeZone: 'Asia/Jakarta' },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Gagal membuat jadwal (${res.status}): ${errText}` },
        { status: res.status }
      );
    }

    const created = await res.json();
    return NextResponse.json({ ok: true, event: created });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal membuat agenda Google Calendar.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
