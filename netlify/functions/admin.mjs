import { createGoogleSheetsStore, createHandlersFromStore } from './_shared.mjs';

let handlers;

export default async (request) => {
  try {
    if (!handlers) handlers = createHandlersFromStore(await createGoogleSheetsStore(process.env));
    return await handlers.admin(request);
  } catch (error) {
    console.error('Admin function error:', error);
    return Response.json(
      { message: 'The admin service is temporarily unavailable. Check the Netlify function logs and configuration.' },
      { status: 503, headers: { 'cache-control': 'no-store' } }
    );
  }
};