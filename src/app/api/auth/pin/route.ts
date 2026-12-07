import { createHash, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

function hashPin(memberId: string, pin: string): string {
  const salt = `sohin-home-pin-v2:${memberId}`;
  return createHash('sha256').update(`${salt}:${pin}`).digest('hex');
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action: 'hash' | 'verify';
      memberId: string;
      pin: string;
      pinHash?: string;
    };

    const { action, memberId, pin, pinHash } = body;
    if (!memberId || !pin || !/^\d{4,6}$/.test(pin)) {
      return NextResponse.json({ error: 'PIN 需為 4 至 6 位數字' }, { status: 400 });
    }

    const computed = hashPin(memberId, pin);

    if (action === 'hash') {
      return NextResponse.json({ pinHash: computed });
    }

    if (action === 'verify') {
      if (!pinHash || pinHash.length !== computed.length) {
        return NextResponse.json({ valid: false });
      }
      const valid = timingSafeEqual(Buffer.from(computed), Buffer.from(pinHash));
      return NextResponse.json({ valid });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'PIN 驗證處理失敗' }, { status: 500 });
  }
}
