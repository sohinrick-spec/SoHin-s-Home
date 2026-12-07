import { NextRequest, NextResponse } from 'next/server';
import { BASE_EXPENSE_CATEGORIES } from '@/lib/constants';
import { parseExpenseText } from '@/lib/utils';
import type { ExpenseCategory } from '@/types/home';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      text?: string;
      hour?: number;
      customCategories?: ExpenseCategory[];
    };

    const text = (body.text || '').trim();
    if (!text) {
      return NextResponse.json({ parsed: null, error: '請輸入記帳內容' }, { status: 400 });
    }

    const categories: ExpenseCategory[] = [
      ...BASE_EXPENSE_CATEGORIES,
      ...(Array.isArray(body.customCategories) ? body.customCategories : []),
    ];

    const hour = typeof body.hour === 'number' ? body.hour : new Date().getHours();
    const parsed = parseExpenseText(text, categories, hour);

    if (!parsed) {
      return NextResponse.json({ parsed: null, error: '無法辨識金額，例如：150 晚餐' }, { status: 200 });
    }

    return NextResponse.json({
      parsed,
      confidence: parsed.note === parsed.cat.label ? 0.72 : 0.94,
    });
  } catch {
    return NextResponse.json({ parsed: null, error: '解析失敗' }, { status: 400 });
  }
}
