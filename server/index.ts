import dotenv from 'dotenv';
import path from 'node:path';
import { createMediaServerApp } from './app.ts';
import { isCloudinaryServerConfigured, loadServerConfig } from './config.ts';

dotenv.config({ path: path.resolve(process.cwd(), 'server/.env') });
dotenv.config();

const config = loadServerConfig(process.env);
const app = createMediaServerApp({ config });

app.listen(config.port, () => {
  console.log(`[Media Server] Berjalan di http://localhost:${config.port}`);
  console.log(
    `[Media Server] Preset: ${config.cloudinary.uploadPreset} | Cloudinary siap: ${isCloudinaryServerConfigured(config.cloudinary)} | UID guru: ${config.allowedTeacherUids.length}`,
  );
});
