import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		globals: true,
		environment: 'node',
		// Unicode and colour detection read TERM; pin it so results do not depend on the shell.
		env: { TERM: 'xterm-256color' },
		setupFiles: ['./src/__tests__/setup.ts'],
		coverage: {
			provider: 'v8',
			reporter: ['text', 'json', 'html'],
			exclude: ['node_modules/', 'src/__tests__/', 'dist/', '**/*.config.ts', '**/*.d.ts']
		}
	}
});
