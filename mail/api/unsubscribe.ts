import type { VercelRequest, VercelResponse } from '../lib/vercel';
import { page } from '../lib/page.js';

/**
 * /api/unsubscribe
 *
 * The form used to email a receipt, with a "This wasn't me" link and a one-click unsubscribe
 * header that both point here. The receipts are gone, so there is nothing to stop: this only
 * keeps the links in old emails from breaking. It reads nothing and changes nothing.
 * Safe to delete from 2027-03-01.
 */
export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'POST') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).end();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(page({
    op: 'sys · unsubscribe',
    title: 'No more emails',
    body: 'carlton.dev no longer sends automatic emails, so you won’t get another one. If you got one you didn’t ask for, someone typed your address into my contact form. Please don’t open any link that was in it.',
    link: ['https://carlton.dev/', 'carlton.dev →'],
  }));
}
