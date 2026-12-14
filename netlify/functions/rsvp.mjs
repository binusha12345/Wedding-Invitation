import { createGoogleSheetsStore, createHandlersFromStore } from './_shared.mjs';

let handlers;

export default async (request) => {
  try {
    if (!handlers) handlers = createHandlersFromStore(await createGoogleSheetsStore(process.env));
    return await handlers.rsvp(request);
  } catch (error) {
    console.error('RSVP function error:', error);
    return Response.json(
      { message: 'The RSVP service is temporarily unavailable. Please try again later.' },
      { status: 503, headers: { 'cache-control': 'no-store' } }
    );
  }
};