/**
 * What commands call for the fun parts. Each one checks `rich` (see `canAnimate`) and does
 * nothing extra when it is false, so plain runs print exactly what they printed before.
 */
import { banner } from '../utils/banner.js';
import { supportsUnicode } from './motion.js';
import { starDepth } from './star.js';
import { play } from './play.js';
import { burstScene, introScene, showerScene } from './scenes.js';
import { renderCard, type CardInput } from './card.js';

const columns = () => process.stdout.columns ?? 80;

/** The animated GitHub Stars intro, or the static banner. */
export const showIntro = async (rich: boolean) => {
	if (!rich) {
		banner();
		return;
	}
	const unicode = supportsUnicode();
	await play(introScene(columns(), unicode, starDepth(process.env, unicode)));
};

/** A star burst (one contribution) or a star shower (a whole batch) around a success message. */
export const celebrate = async (message: string, kind: 'burst' | 'shower', rich: boolean) => {
	if (!rich) return;
	const unicode = supportsUnicode();
	await play(
		kind === 'burst'
			? burstScene(message, unicode, starDepth(process.env, unicode), columns())
			: showerScene(message, unicode)
	);
};

/** Print the preview card of a contribution. */
export const showCard = (card: CardInput, rich: boolean) => {
	if (!rich) return;
	const width = Math.min(72, columns() - 2);
	console.log('');
	for (const line of renderCard(card, width, supportsUnicode())) console.log(line);
	console.log('');
};
