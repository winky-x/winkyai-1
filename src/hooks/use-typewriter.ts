import { useState, useEffect } from 'react';

export function useTypewriter(text: string | null, isComplete: boolean, speed = 20) {
  const [displayText, setDisplayText] = useState('');

  useEffect(() => {
    if (!text) {
        setDisplayText('');
        return;
    }
    
    if (isComplete) {
      setDisplayText(text);
      return;
    }

    let i = 0;
    const intervalId = setInterval(() => {
      if (i < text.length) {
        setDisplayText(prev => prev + text.charAt(i));
        i++;
      } else {
        clearInterval(intervalId);
      }
    }, speed);

    return () => clearInterval(intervalId);
  }, [text, isComplete, speed]);

  useEffect(() => {
      // When the full text is available but not yet complete,
      // update the display text to catch up.
      if (text && !isComplete) {
          setDisplayText(text);
      }
  }, [text]);

  return displayText;
}
