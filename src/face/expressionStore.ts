import { useSyncExternalStore } from 'react';
import { NEUTRAL_FRAME, type ExpressionFrame } from '../contracts';

type Listener = (frame: ExpressionFrame) => void;

export function createExpressionStore() {
  let current = NEUTRAL_FRAME;
  let lastTracked: ExpressionFrame | undefined;
  const listeners = new Set<Listener>();
  return {
    getSnapshot: () => current,
    getLastTracked: () => lastTracked,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    publish(frame: ExpressionFrame) {
      if (current === frame) return;
      current = frame;
      if (!frame.t) lastTracked = undefined;
      else if (frame.faceFound) lastTracked = frame;
      listeners.forEach(listener => listener(frame));
    },
  };
}

export type ExpressionSource = Pick<ReturnType<typeof createExpressionStore>, 'getSnapshot' | 'getLastTracked' | 'subscribe'>;

const neutral = () => NEUTRAL_FRAME;
const noSubscription = () => () => {};

export function useExpressionFrame(source: ExpressionSource, enabled = true) {
  return useSyncExternalStore(
    enabled ? source.subscribe : noSubscription,
    enabled ? source.getSnapshot : neutral,
    neutral,
  );
}
