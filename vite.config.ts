import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { configDefaults } from 'vitest/config';

function readPackageVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as {
      version?: string;
    };
    return pkg.version?.trim() || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

// `base: './'` gera caminhos relativos para os assets. Assim o mesmo build
// funciona em https://usuario.github.io/ e em https://usuario.github.io/repo/.
// VITE_BASE_PATH permite sobrescrever o base quando necessário.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE_PATH?.trim() || './';

  return {
    base,
    define: {
      __APP_VERSION__: JSON.stringify(readPackageVersion()),
    },
    plugins: [react()],
    build: {
      target: 'es2022',
      sourcemap: false,
      // O bundle inicial inclui o cliente Supabase, o player do Vimeo e os ícones.
      // O tamanho (~185 kB gzip) é aceitável para um app de página única.
      chunkSizeWarningLimit: 800,
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
      exclude: [...configDefaults.exclude],
    },
  };
});
