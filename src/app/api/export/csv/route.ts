import { NextRequest, NextResponse } from 'next/server';

type ExportPayload = {
  filename?: string;
  headers: string[];
  rows: (string | number | boolean | null | undefined)[][];
};

function escapeCsvCell(val: string | number | boolean | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ExportPayload;
    if (!Array.isArray(body.headers) || !Array.isArray(body.rows)) {
      return NextResponse.json({ error: 'Invalid CSV payload' }, { status: 400 });
    }

    const lines = [
      body.headers.map(escapeCsvCell).join(','),
      ...body.rows.map((row) => row.map(escapeCsvCell).join(',')),
    ];

    // UTF-8 BOM so Microsoft Excel & Apple Numbers open Traditional Chinese cleanly
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const safeName = (body.filename || 'sohins-home-export.csv').replace(/[^a-zA-Z0-9._-]/g, '_');

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeName}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to generate CSV' }, { status: 500 });
  }
}
