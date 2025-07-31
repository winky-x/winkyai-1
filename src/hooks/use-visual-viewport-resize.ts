import { useState, useEffect } from 'react';

const useVisualViewportResize = () => {
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  useEffect(() => {
    // This hook should only run on the client side, and in browsers that support visualViewport.
    if (typeof window === 'undefined' || !window.visualViewport) {
      return;
    }

    const handleResize = () => {
      // Set the height from the visual viewport
      setViewportHeight(window.visualViewport!.height);
    };
    
    // Set the initial height
    handleResize();

    window.visualViewport.addEventListener('resize', handleResize);

    return () => {
      window.visualViewport!.removeEventListener('resize', handleResize);
    };
  }, []);

  return viewportHeight;
};

export default useVisualViewportResize;
