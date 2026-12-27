(() => {
  const seen = new Set();

  function reportVideo(src) {
    if (!src || seen.has(src)) return;
    seen.add(src);
    browser.runtime.sendNativeMessage('foxstreamNative', {
      type: 'VIDEO_DETECTED',
      url: src,
      title: document.title,
      pageUrl: location.href,
    });
  }

  function scan() {
    document.querySelectorAll('video').forEach((video) => {
      if (video.currentSrc) reportVideo(video.currentSrc);
      video.querySelectorAll('source').forEach((s) => reportVideo(s.src));
    });
  }

  const observer = new MutationObserver(scan);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  scan();
})();
