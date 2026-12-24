import { useEffect, useRef } from 'react';

/** Lets a sheet's footer button call the newest version of a save function that lives in the sheet's body. */
export function useFooterSubmit(fn: () => void, register: (f: () => () => void) => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => register(() => () => ref.current()), [register]);
}
