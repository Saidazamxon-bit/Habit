import { deliver, queue } from './_lib/device.js';

/** Called only by Vercel Queues (see experimentalTriggers in vercel.json). */
export const POST = queue.handleCallback(deliver, {
  retry: (_error, { deliveryCount }) => (deliveryCount >= 6 ? { acknowledge: true } : { afterSeconds: 15 * 2 ** deliveryCount }),
});
