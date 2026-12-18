import { defaultTheme, type StyleInput, type Theme } from 'tui';

/** A #rrggbb colour, as tui styles take it. */
export type Hex = `#${string}`;

/** GitHub's dark palette (Primer), plus the GitHub Stars purple. */
export const GH = {
	canvas: '#0d1117',
	raised: '#161b22',
	overlay: '#21262d',
	border: '#30363d',
	fg: '#c9d1d9',
	bright: '#f0f6fc',
	muted: '#8b949e',
	blue: '#58a6ff',
	accent: '#1f6feb',
	green: '#3fb950',
	greenDark: '#238636',
	purple: '#a371f7',
	stars: '#4d21fc',
	starsLight: '#7c5cff',
	yellow: '#e3b341',
	gold: '#f2cc60',
	orange: '#db6d28',
	red: '#f85149',
	pink: '#db61a2'
} as const;

/** The tui theme the prompts and screens draw with: one accent (blue) and status colours. */
export const theme: Theme = {
	...defaultTheme,
	primary: { fg: GH.blue, bold: true },
	success: { fg: GH.green, bold: true },
	destructive: { fg: GH.red, bold: true },
	muted: { fg: GH.muted },
	highlight: { bg: GH.accent, fg: '#ffffff' },
	selected: { fg: GH.blue, bold: true },
	border: { fg: GH.border },
	heading: { fg: GH.bright, bold: true },
	link: { fg: GH.blue, underline: true },
	code: { fg: GH.purple },
	match: { fg: GH.gold, bold: true }
};

/** Surfaces for full-screen views. */
export const surface: Record<'background' | 'raised' | 'overlay', StyleInput> = {
	background: { bg: GH.canvas, fg: GH.fg },
	raised: { bg: GH.raised, fg: GH.fg },
	overlay: { bg: GH.overlay, fg: GH.bright }
};

export interface TypeMeta {
	/** Emoji badge. */
	icon: string;
	/** Three-letter badge for terminals without Unicode. */
	ascii: string;
	/** Short human label. */
	label: string;
	color: Hex;
}

const TYPE_META: Record<string, TypeMeta> = {
	SPEAKING: { icon: '🎤', ascii: 'SPK', label: 'Speaking', color: GH.purple },
	BLOGPOST: { icon: '📝', ascii: 'BLG', label: 'Blog post', color: GH.blue },
	ARTICLE_PUBLICATION: { icon: '📰', ascii: 'ART', label: 'Article', color: GH.fg },
	HACKATHON: { icon: '🏆', ascii: 'HCK', label: 'Hackathon', color: GH.orange },
	OPEN_SOURCE_PROJECT: { icon: '📦', ascii: 'OSS', label: 'Open source', color: GH.green },
	VIDEO: { icon: '📺', ascii: 'VID', label: 'Video', color: GH.red },
	PODCAST: { icon: '🎧', ascii: 'POD', label: 'Podcast', color: GH.pink },
	EVENT_ORGANIZATION: { icon: '🎪', ascii: 'EVT', label: 'Event', color: GH.yellow },
	OTHER: { icon: '✨', ascii: 'OTH', label: 'Other', color: GH.muted },
	// Legacy types still come back from GET.
	VIDEO_PODCAST: { icon: '🎬', ascii: 'V/P', label: 'Video/podcast*', color: GH.yellow },
	FORUM: { icon: '💬', ascii: 'FRM', label: 'Forum*', color: GH.yellow }
};

export const typeMeta = (type: string): TypeMeta =>
	TYPE_META[type] ?? { icon: '•', ascii: '???', label: type || 'Unknown', color: GH.muted };

/** Characters with ASCII fallbacks. */
export const glyph = (unicode: boolean) => ({
	star: unicode ? '★' : '*',
	starOutline: unicode ? '☆' : '+',
	sparkles: unicode ? ['·', '✦', '✧', '✶', '★', '✷', '⋆'] : ['.', '+', '*', 'x', '*', '+', '.'],
	check: unicode ? '✔' : 'v',
	cross: unicode ? '✖' : 'x',
	dot: unicode ? '·' : '-',
	pointer: unicode ? '›' : '>',
	lock: unicode ? '🔒' : '[p]',
	bar: unicode ? '█' : '#',
	barEmpty: unicode ? '░' : '.',
	spinner: unicode ? ['✶', '✸', '✹', '✺', '✹', '✷'] : ['-', '\\', '|', '/']
});

const rgb = (value: string) => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));

/** Mix two #rrggbb colours: 0 is `from`, 1 is `to`. */
export const mix = (from: string, to: string, amount: number): Hex => {
	const a = rgb(from);
	const b = rgb(to);
	const t = Math.min(1, Math.max(0, amount));
	return `#${a
		.map((v, i) =>
			Math.round(v + (b[i] - v) * t)
				.toString(16)
				.padStart(2, '0')
		)
		.join('')}`;
};
