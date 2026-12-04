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

    const { query } = (await req.json()) as { query?: string };
    if (!query || !query.trim()) {
      return NextResponse.json({ error: 'Kata kunci pencarian wajib diisi.' }, { status: 400 });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Berikan ringkasan informatif dalam Bahasa Indonesia untuk pertanyaan seputar program internet komunitas masjid / infrastruktur digital Indonesia berikut: "${query.trim()}". Sertakan poin ringkas yang akurat dan mudah dipahami.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
      // @ts-expect-error custom request headers supported by SDK transport
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const candidate = response.candidates?.[0];
    const groundingChunks = candidate?.groundingMetadata?.groundingChunks ?? [];
    const sources = groundingChunks
      .map((chunk) => ({
        title: chunk.web?.title || 'Sumber Web',
        uri: chunk.web?.uri || '',
      }))
      .filter((s) => Boolean(s.uri));

    return NextResponse.json({
      text: response.text || 'Tidak ada ringkasan ditemukan.',
      sources,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memproses pencarian Google Search.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
