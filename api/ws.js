// The room server as a Vercel function. See ADR-017.
import http from 'node:http';
import { attach } from '../server/attach.js';

const server = http.createServer((req, res) => { res.writeHead(426, { 'content-type': 'text/plain' }).end('This address is for the game.'); });
attach(server);
export default server;
