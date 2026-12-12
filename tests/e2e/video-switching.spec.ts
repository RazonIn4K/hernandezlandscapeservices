import { expect, test } from './fixtures';

for (const base of ['/videos/', '/es/videos/']) {
  test(`${base} switching while a video is loading frees its connection`, async ({ page }) => {
    // Keep the responses pending so even a fast local server behaves like a slow phone.
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const requests: string[] = [];
    await page.route('**/*.mp4', async (route) => {
      requests.push(route.request().url());
      await gate;
      await route.abort();
    });
    try {
      await page.goto(base);
      const cards = page.locator('.video-grid .video-card');
      // Avoid codec-based source selection on CI builds without an H.264 decoder.
      const urls = await cards.locator('video').evaluateAll((nodes: HTMLVideoElement[]) =>
        nodes.slice(0, 2).map((v) => {
          v.muted = true;
          const source = v.querySelector('source')!;
          source.removeAttribute('type');
          v.src = source.src;
          return v.src;
        }));
      const first = cards.first();
      const second = cards.nth(1);
      await first.locator('.library-play').click();
      await expect.poll(() => requests).toEqual([urls[0]]);
      await second.locator('.library-play').click();
      await expect(second).toHaveClass(/is-playing/);
      await expect(first).not.toHaveClass(/is-playing/);
      await expect(first.locator('video')).toHaveJSProperty('paused', true);
      await expect(first.locator('.library-play')).toBeVisible();
      await expect.poll(() => first.locator('video').evaluate((v: HTMLVideoElement) =>
        v.networkState !== v.NETWORK_LOADING)).toBe(true);
      await expect.poll(() => requests).toEqual(urls);
      await first.locator('.library-play').press('Enter');
      await expect.poll(() => requests).toEqual([...urls, urls[0]]);
      await expect(first.locator('video')).toHaveJSProperty('controls', true);
      await expect(first.locator('video')).toBeFocused();
      await expect(second.locator('.library-play')).toBeVisible();
    } finally {
      release();
    }
  });
}

test('returning to a partly loaded video preserves position, speed and captions', async ({ page }) => {
  await page.goto('/videos/');
  const first = page.locator('#video-6354');
  const video = first.locator('video');
  test.skip(!await video.evaluate((v: HTMLVideoElement) =>
    v.canPlayType('video/mp4; codecs="avc1.42E01E"')), 'Requires H.264 playback.');
  await page.locator('.video-card video').evaluateAll((videos: HTMLVideoElement[]) => {
    for (const item of videos) item.muted = true;
  });
  await first.locator('.library-play').click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  await video.evaluate((v: HTMLVideoElement) => {
    v.pause();
    v.currentTime = 3;
    v.playbackRate = 1.25;
    v.textTracks[0].mode = 'disabled';
    v.textTracks[1].mode = 'showing';
    // WebKit can buffer the entire clip before the first frame on localhost.
    Object.defineProperty(v, 'buffered', { value: { length: 0 } });
  });
  await expect(video).toHaveJSProperty('seeking', false);
  await page.locator('#video-6355 .library-play').click();
  await expect(first.locator('.library-play')).toBeVisible();
  await expect(video).toHaveJSProperty('readyState', 0);
  await first.locator('.library-play').click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(3);
  await expect(video).toHaveJSProperty('controls', true);
  await expect(video).toHaveJSProperty('playbackRate', 1.25);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) =>
    v.textTracks[1].mode)).toBe('showing');
  await expect(page.locator('.video-card.is-playing')).toHaveCount(1);
  await expect(first).toHaveClass(/is-playing/);
});
