import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');

function readText(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx|css|html)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Tahap 13 — Daftar Periksa Konfigurasi Pra-Terbit', () => {
  it('firebase.json siap untuk deploy Hosting SPA & Firestore rules/indexes', () => {
    const config = JSON.parse(readText('firebase.json')) as {
      firestore?: { rules?: string; indexes?: string };
      hosting?: {
        public?: string;
        rewrites?: Array<{ source: string; destination: string }>;
        headers?: Array<{ source: string }>;
      };
    };

    expect(config.firestore?.rules).toBe('firestore.rules');
    expect(config.firestore?.indexes).toBe('firestore.indexes.json');
    expect(config.hosting?.public).toBe('dist');
    expect(config.hosting?.rewrites).toEqual(
      expect.arrayContaining([{ source: '**', destination: '/index.html' }]),
    );
    expect(config.hosting?.headers?.some((h) => h.source === '/index.html')).toBe(true);
    expect(config.hosting?.headers?.some((h) => h.source === '/assets/**')).toBe(true);
  });

  it('firestore.indexes.json dan .firebaserc.example berisi JSON valid', () => {
    const indexes = JSON.parse(readText('firestore.indexes.json')) as {
      indexes?: unknown[];
      fieldOverrides?: unknown[];
    };
    expect(Array.isArray(indexes.indexes)).toBe(true);
    expect(Array.isArray(indexes.fieldOverrides)).toBe(true);

    const rcExample = JSON.parse(readText('.firebaserc.example')) as {
      projects?: { default?: string };
    };
    expect(typeof rcExample.projects?.default).toBe('string');
  });

  it('firestore.rules memiliki default deny, isTeacher, 12 koleksi, dan selaras dengan skema aplikasi', () => {
    const rules = readText('firestore.rules');

    expect(rules).toContain('allow read, write: if false;');
    expect(rules).toContain('function isTeacher()');
    expect(rules).toMatch(/request\.auth\.uid\s+in\s+\[[^\]]+\]/);

    const collections = [
      'products',
      'categories',
      'banners',
      'publicSettings',
      'mediaAssets',
      'inventory',
      'purchases',
      'receipts',
      'sales',
      'movements',
      'reversals',
      'sizeGuideDrafts',
    ];
    for (const col of collections) {
      expect(rules).toContain(`match /${col}/`);
    }

    // Penyelarasan skema aplikasi aktual (Tahap 4–12)
    expect(rules).toContain("'category'");
    expect(rules).toContain("'whatsappNumber'");
    expect(rules).toContain("'processedActionIds'");
    expect(rules).toContain("'cancel_paid_unpicked'");
    expect(rules).toContain("'sale_picked'");
    expect(rules).toContain("'completed'");
    expect(rules).toContain('isValidOptionalTimestampOrIsoString');
  });

  it('tidak ada rahasia CLOUDINARY_API_SECRET di kode frontend src/ atau .env.example', () => {
    const srcFiles = collectSourceFiles(path.join(ROOT, 'src'));
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toContain('CLOUDINARY_API_SECRET');
    }

    const frontendEnvExample = readText('.env.example');
    const activeEnvLines = frontendEnvExample
      .split(/\r?\n/)
      .filter((line) => line.trim() && !line.trim().startsWith('#'));
    for (const line of activeEnvLines) {
      expect(line).not.toContain('CLOUDINARY_API_SECRET');
    }
    expect(frontendEnvExample).toContain('VITE_CLOUDINARY_UPLOAD_PRESET=toko_sd_ist_images');
  });
});
