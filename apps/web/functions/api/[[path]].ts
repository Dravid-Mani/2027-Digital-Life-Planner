interface Env {
  API_UPSTREAM_URL?: string;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const upstreamBase = context.env.API_UPSTREAM_URL;
  if (!upstreamBase) {
    return new Response(
      JSON.stringify({
        statusCode: 500,
        error: 'ProxyConfigurationError',
        message: 'API_UPSTREAM_URL is not configured',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const incomingUrl = new URL(context.request.url);
  const targetUrl = new URL(incomingUrl.pathname + incomingUrl.search, upstreamBase);

  const headers = new Headers(context.request.headers);
  headers.set('x-forwarded-host', incomingUrl.host);
  headers.set('x-forwarded-proto', incomingUrl.protocol.replace(':', ''));

  const response = await fetch(targetUrl.toString(), {
    method: context.request.method,
    headers,
    body: ['GET', 'HEAD'].includes(context.request.method)
      ? undefined
      : context.request.body,
    redirect: 'manual',
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
};
