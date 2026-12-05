// One scrambled JSON file per game day: /days/2026-12-04.json
import type { APIRoute, GetStaticPaths } from 'astro';
import { banksForDate, getContent, playableDates } from '../../lib/content.ts';
import { buildDayPayload } from '../../lib/day.ts';
import { encodeDay } from '../../lib/codec.ts';

export const getStaticPaths = (() => playableDates(getContent()).map((date) => ({ params: { date } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const content = getContent();
  const date = params.date!;
  const banks = banksForDate(content, date);
  if (!banks) return new Response('Not found', { status: 404 });
  const payload = buildDayPayload(date, banks, content.sponsors[date]);
  return new Response(JSON.stringify({ v: 1, d: encodeDay(date, payload) }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
