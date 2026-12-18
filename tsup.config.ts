import { copyFileSync } from 'fs';
import { defineConfig } from 'tsup';

export default defineConfig({
	entry: ['src/index.ts'],
	format: ['esm'],
	dts: true,
	// The full-screen views (list browser, batch progress, stats) load in their own chunks.
	splitting: true,
	sourcemap: true,
	clean: true,
	shims: true,
	target: 'node18',
	// tui is bundled (it is a devDependency): its runtime is plain JS that also runs on Node 22,
	// while the package declares node >=24 and, from 0.5.3, installs the scriptc native compiler
	// (hundreds of MB) that only `tui build` needs. Its Apache-2.0 license ships as dist/tui.LICENSE.
	noExternal: ['tui'],
	onSuccess: async () => {
		copyFileSync('node_modules/tui/LICENSE', 'dist/tui.LICENSE');
	}
});
