import { NextRequest, NextResponse } from 'next/server';

interface GmailListResponse {
  messages?: Array<{ id: string }>;
}

interface GmailMessageDetail {
  id: string;
  snippet?: string;
  payload?: {
    headers?: Array<{ name: string; value: string }>;
  };
}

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
    const listRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5',
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (!listRes.ok) {
      const errText = await listRes.text();
      return NextResponse.json(
        { error: `Gmail API error (${listRes.status}): ${errText}` },
        { status: listRes.status }
      );
    }

    const listData = (await listRes.json()) as GmailListResponse;
    const items = listData.messages ?? [];

    const detailed = await Promise.all(
      items.map(async (m) => {
        const msgRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!msgRes.ok) return null;
        const msgData = (await msgRes.json()) as GmailMessageDetail;
        const headers = msgData.payload?.headers ?? [];
        const getHeader = (name: string) =>
          headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
        return {
          id: msgData.id,
          subject: getHeader('Subject') || '(Tanpa Subjek)',
          from: getHeader('From') || 'Tidak diketahui',
          date: getHeader('Date') || '',
          snippet: msgData.snippet || '',
        };
      })
    );

    return NextResponse.json({ messages: detailed.filter(Boolean) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal membaca pesan Gmail.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const token = getBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Token OAuth Google Workspace diperlukan.' }, { status: 401 });
  }

  try {
    const { to, subject, body } = (await req.json()) as {
      to?: string;
      subject?: string;
      body?: string;
    };

    if (!to || !subject || !body) {
      return NextResponse.json(
        { error: 'Alamat tujuan, subjek, dan isi pesan wajib diisi.' },
        { status: 400 }
      );
    }

    const rawMime = [
      `To: ${to}`,
      `Subject: =?UTF-8?B?${Buffer.from(subject, 'utf-8').toString('base64')}?=`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      body,
    ].join('\r\n');

    const encodedMessage = Buffer.from(rawMime, 'utf-8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encodedMessage }),
    });

    if (!sendRes.ok) {
      const errText = await sendRes.text();
      return NextResponse.json(
        { error: `Gagal mengirim email (${sendRes.status}): ${errText}` },
        { status: sendRes.status }
      );
    }

    const sent = await sendRes.json();
    return NextResponse.json({ ok: true, id: sent.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal mengirim email via Gmail.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
