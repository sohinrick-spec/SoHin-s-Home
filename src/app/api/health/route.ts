import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    app: "SoHin's Home",
    version: '2.0.0',
    firebaseProject: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'home-app-data',
    timestamp: new Date().toISOString(),
  });
}
