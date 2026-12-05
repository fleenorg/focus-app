let loadPromise: Promise<void> | null = null;

export function loadYoutubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("YouTube player is only available in the browser."));
  }
  if (window.YT?.Player) {
    return Promise.resolve();
  }
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise<void>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    if (existing) {
      const startedAt = Date.now();
      const waitForExistingApi = window.setInterval(() => {
        if (window.YT?.Player) {
          window.clearInterval(waitForExistingApi);
          resolve();
          return;
        }
        if (Date.now() - startedAt > 10_000) {
          window.clearInterval(waitForExistingApi);
          loadPromise = null;
          reject(new Error("The YouTube player took too long to start."));
        }
      }, 50);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      loadPromise = null;
      reject(new Error("Could not load the YouTube player. Check your network connection."));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}
