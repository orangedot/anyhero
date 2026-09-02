// Cloudflare Worker API for Kalimba Hero Community Board, Song Sharing & MIDI Proxy

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // --- API Route: Remote MIDI Server-Side Proxy (solves CORS restrictions completely) ---
    if (url.pathname === '/api/proxy-midi') {
      const targetUrl = url.searchParams.get('url');
      if (!targetUrl) {
        return new Response('Missing url parameter', { status: 400 });
      }

      try {
        const remoteRes = await fetch(targetUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KalimbaHero/1.0 (Public Domain Music Player)'
          }
        });

        if (!remoteRes.ok) {
          return new Response(`Remote server returned HTTP ${remoteRes.status}`, { status: remoteRes.status });
        }

        const arrayBuffer = await remoteRes.arrayBuffer();
        return new Response(arrayBuffer, {
          status: 200,
          headers: {
            'Content-Type': 'audio/midi',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'public, max-age=86400'
          }
        });
      } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { 
          status: 500,
          headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
        });
      }
    }

    // --- API Route: Community Player Board ---
    if (url.pathname === '/api/players') {
      if (request.method === 'GET') {
        const data = await env.KALIMBA_KV?.get('community_players', 'json');
        return new Response(JSON.stringify(data || []), {
          headers: { 
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        });
      } else if (request.method === 'POST') {
        try {
          const newPlayer = await request.json();
          let players = (await env.KALIMBA_KV?.get('community_players', 'json')) || [];
          players = [newPlayer, ...players.filter(p => p.id !== newPlayer.id && p.name !== newPlayer.name)].slice(0, 60);
          if (env.KALIMBA_KV) {
            await env.KALIMBA_KV.put('community_players', JSON.stringify(players));
          }
          return new Response(JSON.stringify({ success: true, players }), {
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
          });
        } catch (e) {
          return new Response(JSON.stringify({ error: e.message }), { status: 400 });
        }
      }
    }

    // --- API Route: Community Song Uploads ---
    if (url.pathname === '/api/songs') {
      if (request.method === 'GET') {
        const data = await env.KALIMBA_KV?.get('community_songs', 'json');
        return new Response(JSON.stringify(data || []), {
          headers: { 
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        });
      } else if (request.method === 'POST') {
        try {
          const newSong = await request.json();
          let songs = (await env.KALIMBA_KV?.get('community_songs', 'json')) || [];
          songs = [newSong, ...songs.filter(s => s.id !== newSong.id)].slice(0, 60);
          if (env.KALIMBA_KV) {
            await env.KALIMBA_KV.put('community_songs', JSON.stringify(songs));
          }
          return new Response(JSON.stringify({ success: true, songs }), {
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
          });
        } catch (e) {
          return new Response(JSON.stringify({ error: e.message }), { status: 400 });
        }
      }
    }

    // Static Asset fallback for Cloudflare Workers Assets
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
  }
};
