import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY belum dikonfigurasi pada server.' },
        { status: 500 }
      );
    }

    const { query, lat, lng } = (await req.json()) as {
      query?: string;
      lat?: number;
      lng?: number;
    };

    if (!query || !query.trim()) {
      return NextResponse.json({ error: 'Pertanyaan lokasi wajib diisi.' }, { status: 400 });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Temukan informasi tempat atau masjid yang relevan di Indonesia berdasarkan permintaan berikut dan jelaskan ringkas dalam Bahasa Indonesia: "${query.trim()}".`,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: {
          retrievalConfig: {
            latLng: {
              latitude: typeof lat === 'number' ? lat : -6.5971,
              longitude: typeof lng === 'number' ? lng : 106.806,
            },
          },
        },
      },
    });

    const candidate = response.candidates?.[0];
    const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
    const places = chunks
      .map((c) => {
        const maps = (c as { maps?: { title?: string; uri?: string; placeId?: string } }).maps;
        if (!maps?.uri && !maps?.title) return null;
        return {
          title: maps.title || 'Lokasi Google Maps',
          uri: maps.uri || 'https://maps.google.com',
          placeId: maps.placeId || '',
        };
      })
      .filter((p): p is { title: string; uri: string; placeId: string } => Boolean(p));

    return NextResponse.json({
      text: response.text || 'Hasil lokasi tidak ditemukan.',
      places,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memproses pencarian Google Maps.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
