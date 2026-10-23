// Inspect generated real-WXML/WXSS browser approximations at an exact viewport.
// Native WeChat swiper/scroll-view/page-meta behavior still needs a device scan.
// CHROME_BIN=... node inspect-interaction-layout.cjs DIR WIDTH HEIGHT [FONT]
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const [directory, widthText = '393', heightText = '852', font] = process.argv.slice(2);
if (!directory || !process.env.CHROME_BIN) throw Error('DIR and CHROME_BIN required');
const width = Number(widthText), height = Number(heightText);
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, headless: true,
    args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  try {
  const reports = [];
  async function open(name) {
    await page.goto('file://' + path.resolve(directory, name + '.html'));
    if (font) await page.addStyleTag({ content: '@font-face{font-family:ReviewCJK;src:url(file://' + path.resolve(font) + ')}body{font-family:ReviewCJK,sans-serif!important}' });
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width, name + ': horizontal overflow');
  }
  for (const name of ['01-home', '12-home-ma', '13-home-electric']) {
    await open(name);
    const result = await page.evaluate(() => {
      const box = element => { const r = element.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
      return { group: box(document.querySelector('.r6-series')), capsule: box(document.querySelector('#review-native-capsule')),
        entries: Array.from(document.querySelectorAll('.series-entry')).map(el => ({ ...box(el), caption: el.querySelector('.series-caption').textContent, captionWidth: el.querySelector('.series-caption').scrollWidth })),
        visiblePages: Array.from(document.querySelectorAll('.series-page')).filter(el => getComputedStyle(el).display !== 'none').length };
    });
    assert.ok(result.group.right <= result.capsule.left - 9, name + ': series overlaps capsule');
    assert.equal(result.visiblePages, 1, name + ': static renderer selected wrong page');
    assert.deepEqual(result.entries.map(x => x.caption), ['单缸注塑机', '双缸注塑机', '电动机']);
    for (const entry of result.entries) {
      assert.ok(entry.width >= 44 && entry.height >= 44, name + ': touch slot too small');
      assert.ok(entry.captionWidth <= entry.width + .5, name + ': caption clipped');
    }
    reports.push({ name, ...result });
  }
  for (const name of ['06-industry', '21-industry-last', '22-industry-specs']) {
    await open(name);
    const result = await page.evaluate(() => {
      const frame = document.querySelector('.r6-application-photo'), image = frame.querySelector('.current');
      const scroller = document.querySelector('.r6-application-scroll');
      const box = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom }; };
      scroller.scrollTop = 0;
      const photo = box(frame), before = { photo, body: scrollY, choices: box(scroller) };
      scroller.scrollTop = scroller.scrollHeight;
      const scale = Math.min(image.clientWidth / image.naturalWidth, image.clientHeight / image.naturalHeight);
      return { before, after: { photo: box(frame), body: scrollY, choices: box(scroller) },
        photoFit: getComputedStyle(image).objectFit, renderedWidth: image.naturalWidth * scale, renderedHeight: image.naturalHeight * scale,
        naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
        scrollTop: scroller.scrollTop, scrollHeight: scroller.scrollHeight,
        choiceCount: scroller.querySelectorAll('.r6-industry').length,
        lastOptionBottom: box(scroller.querySelectorAll('.r6-industry')[5]).bottom,
        lastSpecBottom: scroller.querySelector('.r6-technical-note') ? box(scroller.querySelector('.r6-technical-note')).bottom : null,
        actionTop: document.querySelector('.r6-action-area').getBoundingClientRect().top,
        headerBottom: document.querySelector('.r6-header').getBoundingClientRect().bottom,
        pageOverflow: getComputedStyle(document.body).overflowY };
    });
    assert.equal(result.choiceCount, 6, name + ': missing application choices');
    assert.ok(result.naturalWidth > 0 && result.naturalHeight > 0, name + ': image not loaded');
    assert.equal(result.photoFit, 'contain', name + ': main image is cropped');
    assert.ok(result.renderedWidth <= result.before.photo.width + 1 && result.renderedHeight <= result.before.photo.height + 1);
    assert.ok(result.before.photo.y >= result.headerBottom && result.before.photo.bottom <= height);
    assert.ok(result.before.choices.y >= result.before.photo.bottom && result.before.choices.height >= 100, name + ': choices squeezed out');
    assert.ok(result.before.choices.bottom <= result.actionTop, name + ': choices hidden by CTA');
    assert.deepEqual(result.before.photo, result.after.photo, name + ': image moved with options');
    assert.equal(result.before.body, result.after.body, name + ': body moved with options');
    assert.equal(result.pageOverflow, 'hidden', name + ': missing page-meta lock mapping');
    if (name === '22-industry-specs') assert.ok(result.lastSpecBottom <= result.after.choices.bottom + 1, name + ': last technical parameter unreachable');
    else assert.ok(result.lastOptionBottom <= result.after.choices.bottom + 1, name + ': last choice unreachable');
    if (height <= 700 || name === '22-industry-specs') assert.ok(result.scrollTop > 0, name + ': choices cannot scroll');
    reports.push({ name, ...result });
  }
  await open('20-config-saved');
  const before = await page.evaluate(() => ({ y: scrollY, overflow: getComputedStyle(document.body).overflowY }));
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.wheel(0, 450);
  await page.waitForTimeout(50);
  assert.equal(await page.evaluate(() => scrollY), before.y, 'saved modal: backdrop moved on wheel');
  assert.equal(before.overflow, 'hidden', 'saved modal: root not locked');
  const trace = await page.evaluate(() => {
    // Restore production timing only for this deterministic stroke sample.
    const freeze = document.querySelector('style');
    freeze.textContent = freeze.textContent.replace(/\*\{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important\}/, '');
    const short = document.querySelector('.r6-check-stroke.short>div'), long = document.querySelector('.r6-check-stroke.long>div');
    document.body.offsetWidth;
    const animations = [short, long].map(el => el.getAnimations()[0]);
    if (animations.some(a => !a)) throw Error('Missing production stroke animations');
    for (const animation of animations) animation.pause();
    return [0, 260, 520, 760].map(time => {
      for (const animation of animations) animation.currentTime = time;
      return { time, short: new DOMMatrixReadOnly(getComputedStyle(short).transform).a, long: new DOMMatrixReadOnly(getComputedStyle(long).transform).a };
    });
  });
  assert.equal(trace[0].short, 0); assert.equal(trace[0].long, 0);
  assert.ok(trace[1].short > 0 && trace[1].short < 1 && trace[1].long === 0, 'check: short stroke must draw first');
  assert.equal(trace[2].short, 1); assert.ok(trace[2].long > 0 && trace[2].long < 1, 'check: long stroke must follow');
  assert.equal(trace[3].short, 1); assert.equal(trace[3].long, 1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reduced = await page.evaluate(() => Array.from(document.querySelectorAll('.r6-check-stroke>div')).map(el => ({ animation: getComputedStyle(el).animationName, scale: new DOMMatrixReadOnly(getComputedStyle(el).transform).a })));
  for (const stroke of reduced) { assert.equal(stroke.animation, 'none'); assert.equal(stroke.scale, 1); }
  reports.push({ name: '20-config-saved', backdrop: before, trace, systemReducedMotion: reduced });
  fs.writeFileSync(path.join(directory, 'interaction-layout-report.json'), JSON.stringify({ viewport: { width, height }, scope: 'browser approximation; native device untested', reports }, null, 2) + '\n');
  console.log('PASS exact-viewport layout, independent choice scrolling, browser modal lock, staged production check strokes', width, height);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
