import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: Request) {
  try {
    const { imageBase64, cellDate } = await req.json();

    if (!imageBase64 || !cellDate) {
      return NextResponse.json(
        { error: 'Missing imageBase64 or cellDate' },
        { status: 400 }
      );
    }

    const prompt = `Read the handwritten note in this image written inside a calendar box for ${cellDate}.
Return ONLY valid JSON with:
{
  "raw_text": "exact transcription of what is written",
  "task_title": "short summary (max 5 words)",
  "due_date": "YYYY-MM-DD",
  "due_time": "HH:MM"
}
Use 24-hour format for due_time. If no time is written, default to "09:00". If no specific date override is written, use "${cellDate}".`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [
        { inlineData: { mimeType: 'image/png', data: imageBase64 } },
        prompt,
      ],
      config: { responseMimeType: 'application/json' },
    });

    const rawText = response.text ?? '{}';
    console.log('Gemini raw response:', rawText);

    const parsed = JSON.parse(rawText);
    // If Gemini returned an array like [{...}], grab the first item
    const item = Array.isArray(parsed) ? parsed[0] : parsed;

    return NextResponse.json({
      raw_text: item.raw_text ?? '',
      task_title: item.task_title ?? item.title ?? 'Untitled',
      due_date: item.due_date ?? cellDate,
      due_time: item.due_time ?? '09:00',
    });
  } catch (error) {
    console.error('OCR Error:', error);
    return NextResponse.json(
      { error: 'Failed to process handwriting' },
      { status: 500 }
    );
  }
}