import { MatchRoom } from './MatchRoom.ts';

export { MatchRoom };

interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  MATCH_ROOM: { getByName: (name: string) => { fetch: (req: Request) => Promise<Response> } };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, mode: 'cloudflare-do' });
    }

    const match = url.pathname.match(/^\/ws\/room\/([A-Za-z0-9_-]+)/);
    if (match) {
      const code = match[1].toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      if (code.length < 3) {
        return new Response('Invalid room code', { status: 400 });
      }
      const stub = env.MATCH_ROOM.getByName(code);
      return stub.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
