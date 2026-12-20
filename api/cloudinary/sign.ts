import type { IncomingMessage, ServerResponse } from 'node:http';
import { createMediaServerApp } from '../../server/app.ts';
import { loadServerConfig } from '../../server/config.ts';

const app = createMediaServerApp({ config: loadServerConfig(process.env) });

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  app(req as never, res as never);
}
