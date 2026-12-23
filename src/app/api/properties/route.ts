import { NextResponse, type NextRequest } from 'next/server';
import { getPropertiesByRef } from '@/server/queries/properties';

/** Published listings by reference, for the shortlist page. Read only. */
export async function GET(request: NextRequest) {
  const refs = (request.nextUrl.searchParams.get('refs') ?? '')
    .split(',')
    .filter((ref) => /^[A-Z0-9]{2,8}-\d{1,8}$/.test(ref))
    .slice(0, 12);

  try {
    return NextResponse.json({ properties: await getPropertiesByRef([...new Set(refs)]) });
  } catch (error) {
    console.error('[shortlist] read failed', error);
    return NextResponse.json({ message: 'Listings are unavailable.' }, { status: 503 });
  }
}
