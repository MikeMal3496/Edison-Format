import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import path from 'node:path';

// One id per build: baked into the app and published as version.json, so an open app can tell
// when a newer version is live and refresh itself.
const BUILD_ID = process.env.GITHUB_SHA || `local-${Date.now()}`;

function versionFile(): Plugin {
  return {
    name: 'edison-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: BUILD_ID }) });
    },
  };
}

/**
 * The Lab (`vite build --mode lab`, published at <site>/lab/): the same engine and cards with an experimental
 * look (src/lab). It is its own app when added to a Home Screen, and it has no service worker, so it can never
 * take over or cache over the real app next to it.
 */
function labBuild(): Plugin {
  let outDir = '';
  return {
    name: 'edison-lab',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    transformIndexHtml(html) {
      return html.replace('<title>Edison Format Simulator</title>', '<title>Edison Lab</title>').replace('content="Edison" />', 'content="Edison Lab" />');
    },
    closeBundle() {
      const manifest = path.join(outDir, 'manifest.webmanifest');
      if (fs.existsSync(manifest)) {
        const m = JSON.parse(fs.readFileSync(manifest, 'utf8'));
        fs.writeFileSync(manifest, JSON.stringify({ ...m, name: 'Edison Lab', short_name: 'Edison Lab', description: 'Edison Format Simulator: experimental look.' }, null, 2));
      }
      fs.rmSync(path.join(outDir, 'sw.js'), { force: true });
    },
  };
}

/**
 * The card pictures (public/cards, about 1,400 cards in three sizes) are served once, by the app at the site root.
 * The Lab uses the app's copies and the single-file build uses YGOPRODeck's, so drop the copy Vite makes there.
 */
function noCardCopies(): Plugin {
  let outDir = '';
  return {
    name: 'edison-no-card-copies',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      fs.rmSync(path.join(outDir, 'cards'), { recursive: true, force: true });
    },
  };
}

/**
 * The Lab's painted backdrops (src/lab/art) belong to the Lab only. The other builds drop src/lab's code, but
 * Vite still copies the image files it saw there into the output, unreferenced. Remove them, so the normal app
 * never ships them.
 */
function noLabArt(): Plugin {
  return {
    name: 'edison-no-lab-art',
    apply: 'build',
    generateBundle(_, bundle) {
      for (const [file, out] of Object.entries(bundle)) {
        if (out.type !== 'asset') continue;
        const from = [...(out.originalFileNames ?? []), out.originalFileName ?? ''];
        if (from.some((f) => f.replace(/\\/g, '/').includes('src/lab/art/'))) delete bundle[file];
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  // __LAB__ is a build-time constant: the normal build drops every `if (__LAB__)` branch and never loads src/lab
  // __CARD_IMG_BASE__: where the card pictures are (public/cards, filled by `npm run card-images`); the Lab lives one
  // folder down and shares the app's copies; the single-file build has none and uses YGOPRODeck's (src/ui/cards/images.ts)
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
    __LAB__: JSON.stringify(mode === 'lab'),
    __CARD_IMG_BASE__: JSON.stringify(mode === 'single' ? '' : mode === 'lab' ? '../cards/' : './cards/'),
  },
  plugins: mode === 'single' ? [noLabArt(), noCardCopies(), viteSingleFile()] : mode === 'lab' ? [versionFile(), labBuild(), noCardCopies()] : [versionFile(), noLabArt()],
  build: {
    outDir: mode === 'single' ? 'dist-single' : mode === 'lab' ? 'dist/lab' : 'dist',
    target: 'es2020',
    chunkSizeWarningLimit: 4000,
  },
}));
