import { NextRequest, NextResponse } from "next/server";

interface TranslateRequest {
  texts: string[];
  source?: string;
  target?: string;
}

async function translateOne(text: string, source: string, target: string): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return "";

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(trimmed)}&langpair=${encodeURIComponent(source)}|${encodeURIComponent(target)}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return "";
    const data = await res.json();
    const translated = data?.responseData?.translatedText;
    if (typeof translated === "string" && translated.trim() && !translated.toUpperCase().includes("MYMEMORY WARNING")) {
      return translated.trim();
    }
    return "";
  } catch {
    return "";
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as TranslateRequest;
    const texts = Array.isArray(body?.texts) ? body.texts : [];
    const source = body?.source || "en";
    const target = body?.target || "bn";

    const translations = await Promise.all(
      texts.map((text) => translateOne(typeof text === "string" ? text : "", source, target))
    );

    return NextResponse.json({ translations });
  } catch {
    return NextResponse.json({ error: "Invalid translation request" }, { status: 400 });
  }
}
