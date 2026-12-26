// How two homes find each other. The first entry shows each browser its own address on the internet, which is enough for most networks.
// Mobile networks and strict routers also need a relay (a "TURN server"), which passes the game on when a direct route is blocked.
// Put its details in RELAY. They are readable by anybody who opens the page, so use a relay account made only for this game.
//   { urls: ['turn:relay.example.com:3478', 'turns:relay.example.com:443?transport=tcp'], username: '...', credential: '...' }
const RELAY = [];
export const ROUTES = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...RELAY];
