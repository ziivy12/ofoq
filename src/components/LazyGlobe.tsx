import { lazy, Suspense, type ComponentProps } from 'react';
import type { Globe3D as Globe3DType } from './Globe3D';

// Three.js is heavy: load the globe in its own chunk so the page renders instantly.
const Globe3DImpl = lazy(() => import('./Globe3D').then((m) => ({ default: m.Globe3D })));

export function Globe3D(props: ComponentProps<typeof Globe3DType>) {
  return (
    <Suspense
      fallback={
        <div className="h-full w-full flex items-center justify-center" aria-hidden="true">
          <div className="aspect-square h-[78%] max-h-full rounded-full bg-gradient-to-br from-brand-50 to-brand-100 animate-pulse" />
        </div>
      }
    >
      <Globe3DImpl {...props} />
    </Suspense>
  );
}
