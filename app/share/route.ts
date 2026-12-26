// Only reached if the service worker isn't running. The shared text is not read or stored.
export const POST = () => new Response(null, { status: 303, headers: { Location: "/" } });
export const GET = POST;
