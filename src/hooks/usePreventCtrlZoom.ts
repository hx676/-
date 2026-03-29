import { useEffect } from 'react';

export const usePreventCtrlZoom = () => {
  useEffect(() => {
    const preventCtrlZoom = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      try {
        if (e.cancelable) {
          e.preventDefault();
          e.stopPropagation();
        }
      } catch (err) {
        /* ignore */
      }
    };

    const opts = { passive: false, capture: true };
    window.addEventListener('wheel', preventCtrlZoom, opts);
    document.addEventListener('wheel', preventCtrlZoom, opts);
    window.addEventListener('mousewheel', preventCtrlZoom, opts);
    document.addEventListener('mousewheel', preventCtrlZoom, opts);

    return () => {
      window.removeEventListener('wheel', preventCtrlZoom, opts);
      document.removeEventListener('wheel', preventCtrlZoom, opts);
      window.removeEventListener('mousewheel', preventCtrlZoom, opts);
      document.removeEventListener('mousewheel', preventCtrlZoom, opts);
    };
  }, []);
};
