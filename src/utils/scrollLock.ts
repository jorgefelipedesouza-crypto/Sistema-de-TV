import { useEffect } from 'react';

let activeLockCount = 0;

function applyScrollLockState(locked: boolean) {
  const mainScroller = document.querySelector('[data-main-scroll]') as HTMLElement | null;

  if (locked) {
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    if (mainScroller) {
      mainScroller.style.overflowY = 'hidden';
    }
  } else {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
    if (mainScroller) {
      mainScroller.style.overflowY = '';
    }
  }
}

/**
 * Hook com contagem de referências para travar a rolagem do fundo enquanto
 * um ou mais modais estiverem abertos, garantindo desbloqueio seguro ao fechar.
 */
export function useScrollLock(isLocked: boolean) {
  useEffect(() => {
    if (!isLocked) return;

    activeLockCount += 1;
    if (activeLockCount === 1) {
      applyScrollLockState(true);
    }

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        applyScrollLockState(false);
      }
    };
  }, [isLocked]);
}
