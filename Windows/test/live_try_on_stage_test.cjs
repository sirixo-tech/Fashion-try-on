const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(
  path.join(__dirname, '../assets/live_try_on/stage.html'),
  'utf8',
);
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];

function stage({ black = false, recording = false, recordingFails = false, padded = false, partial = false } = {}) {
  const messages = [];
  const intervals = new Set();
  const clock = { now: 0 };
  let frameCallback;
  let snapshotDraws = 0;
  const pixels = new Uint8ClampedArray(48 * 48 * 4);
  if (!black) {
    for (let y = partial ? 12 : 0; y < (partial ? 36 : 48); y++) {
      for (let x = padded ? 16 : 12; x < (padded ? 32 : 36); x++) {
        pixels[(y * 48 + x) * 4] = 100;
      }
    }
  }
  const cameraVideo = {
    hidden: false, srcObject: null, videoWidth: 300, videoHeight: 400,
    style: {},
    play: async () => {},
  };
  const resultVideo = {
    hidden: true,
    srcObject: null,
    videoWidth: 240,
    videoHeight: 400,
    style: {},
    play: async () => {},
    requestVideoFrameCallback(callback) { frameCallback = callback; return 1; },
    cancelVideoFrameCallback() { frameCallback = null; },
  };
  const lastFrame = {
    width: 0,
    height: 0,
    hidden: true,
    style: {},
    getContext: () => ({ drawImage: () => { snapshotDraws++; } }),
  };
  const playbackVideo = {
    hidden: true, style: {}, paused: true, readyState: 0, currentTime: 0, duration: NaN,
    canPlayType: () => 'probably',
    pause() { this.paused = true; this.onpause?.(); },
    async play() { this.paused = false; this.onplay?.(); },
    removeAttribute() { this.src = ''; },
    load() { if (this.src) { this.readyState = 2; this.onloadeddata?.(); } },
  };
  const track = {
    readyState: 'live',
    getSettings: () => ({ width: 240, height: 400 }),
    addEventListener: () => {},
  };
  const remoteStream = { getVideoTracks: () => [track] };
  const cameraStream = {
    getTracks: () => [{ stop: () => {} }],
  };
  const elements = {
    camera: cameraVideo,
    result: resultVideo,
    playback: playbackVideo,
    'last-frame': lastFrame,
    stage: { clientWidth: padded ? 420 : 600, clientHeight: padded ? 933 : 900 },
  };
  const revoked = [];
  let recordedStream;
  class Recorder {
    static isTypeSupported = () => true;
    constructor(stream, options) { recordedStream = stream; this.mimeType = options.mimeType; this.state = 'inactive'; }
    start() { if (recordingFails) throw new Error('encoder unavailable'); this.state = 'recording'; }
    addEventListener(type, callback) { if (type === 'stop') this.onstop = callback; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob(['processed video']) });
      this.onstop?.();
    }
  }
  const context = {
    document: {
      getElementById: (id) => elements[id],
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          drawImage: () => {},
          getImageData: () => ({ data: pixels }),
        }),
      }),
    },
    navigator: { mediaDevices: {
      enumerateDevices: async () => [],
      getUserMedia: async () => cameraStream,
    } },
    SelfxLive: { postMessage: (value) => messages.push(JSON.parse(value)) },
    Date: class extends Date { static now() { return clock.now; } },
    setInterval: (callback) => { intervals.add(callback); return callback; },
    clearInterval: (callback) => intervals.delete(callback),
    setTimeout,
    clearTimeout,
    MediaRecorder: recording ? Recorder : undefined,
    Blob,
    URL: { createObjectURL: () => 'blob:recording', revokeObjectURL: (url) => revoked.push(url) },
  };
  context.window = context;
  context.addEventListener = () => {};
  vm.runInNewContext(`${script}\nwindow.__test = { startFrameMonitor };`, context);
  return {
    context, messages, intervals, clock, lastFrame, remoteStream, resultVideo,
    playbackVideo, revoked, recordedStream: () => recordedStream,
    frame: (time) => frameCallback?.(time),
    snapshotDraws: () => snapshotDraws,
  };
}

test('retains a processed frame and reports stream dimensions', async () => {
  const view = stage();
  view.context.__test.startFrameMonitor(view.remoteStream);
  view.frame(500);

  assert(view.messages.some((message) => message.type === 'live'));
  assert(view.messages.some((message) => message.event === 'first-processed-frame' &&
    message.videoWidth === 240 && message.trackWidth === 240 &&
    message.contentLeftPct === 25));
  assert.equal(view.snapshotDraws(), 1);

  await view.context.selfxLive.stop(true);
  assert.equal(view.lastFrame.hidden, false);
  assert(view.messages.some((message) => message.type === 'stopped' && message.hasResult));
  await view.context.selfxLive.openCamera();
  assert.equal(view.lastFrame.hidden, true);
  assert(view.messages.some((message) => message.type === 'cameraFrameInset' &&
    message.fraction > 0.05 && message.fraction < 0.06));
  assert(view.messages.some((message) => message.type === 'cameraReady'));
});

test('ending without a processed frame reports no result', async () => {
  const view = stage({ black: true });
  view.context.__test.startFrameMonitor(view.remoteStream);
  view.frame(500);

  await view.context.selfxLive.stop(true);
  assert.equal(view.lastFrame.hidden, true);
  assert(view.messages.some((message) => message.type === 'stopped' && !message.hasResult));
});

test('black processed video ends the session and restores a camera for retry', async () => {
  const view = stage({ black: true });
  view.context.__test.startFrameMonitor(view.remoteStream);
  view.frame(500);
  view.clock.now = 9000;
  for (const interval of [...view.intervals]) interval();
  await new Promise((resolve) => setImmediate(resolve));

  assert(!view.messages.some((message) => message.type === 'live'));
  assert(view.messages.some((message) => message.event === 'stream-stalled'));
  assert(view.messages.some((message) => message.type === 'stopped' && !message.hasResult));
  assert(view.messages.some((message) => message.type === 'cameraReady'));
});

test('confirmed embedded side padding is removed once without cropping the picture', () => {
  const view = stage({ padded: true });
  view.resultVideo.videoWidth = 1280;
  view.resultVideo.videoHeight = 720;
  view.context.__test.startFrameMonitor(view.remoteStream);
  for (const time of [500, 1000, 1500, 2000]) view.frame(time);

  const zoom = Number(view.resultVideo.style.transform.match(/scale\(([^)]+)\)/)?.[1]);
  assert(zoom > 2);
  assert(view.resultVideo.style.clipPath.includes('inset(0 '));
  assert.equal(view.messages.filter((message) => message.event === 'padding-removed').length, 1);
  view.frame(2500);
  assert.equal(view.messages.filter((message) => message.event === 'padding-removed').length, 1);
});

test('a centered subject on a dark background does not trigger padding removal', () => {
  const view = stage({ padded: true, partial: true });
  view.resultVideo.videoWidth = 1280;
  view.resultVideo.videoHeight = 720;
  view.context.__test.startFrameMonitor(view.remoteStream);
  for (const time of [500, 1000, 1500, 2000]) view.frame(time);
  assert.equal(view.resultVideo.style.transform, undefined);
  assert(view.messages.some((message) => message.event === 'padding-not-confirmed'));
});

test('records the processed stream and replays it, then clears the temporary video', async () => {
  const view = stage({ recording: true });
  let fixedDuration;
  view.context.ysFixWebmDuration = (blob, duration, callback) => {
    fixedDuration = duration;
    callback(blob);
  };
  view.clock.now = 1000;
  view.resultVideo.srcObject = view.remoteStream;
  view.context.__test.startFrameMonitor(view.remoteStream);
  view.frame(500);
  assert.equal(view.recordedStream(), view.remoteStream);

  view.clock.now = 21000;
  await view.context.selfxLive.stop(true);
  assert.equal(fixedDuration, 20000);
  assert(view.messages.some((message) => message.type === 'playbackProgress' && message.duration === 20));
  assert(view.messages.some((message) => message.type === 'stopped' && message.hasVideo));
  assert.equal(view.playbackVideo.hidden, false);
  assert.equal(view.lastFrame.hidden, true);
  await view.context.selfxLive.togglePlayback();
  assert.equal(view.playbackVideo.paused, false);
  await view.context.selfxLive.togglePlayback();
  assert.equal(view.playbackVideo.paused, true);
  view.context.selfxLive.seekTo(8);
  assert.equal(view.playbackVideo.currentTime, 8);
  await view.context.selfxLive.replay();
  assert.equal(view.playbackVideo.currentTime, 0);
  assert.equal(view.playbackVideo.paused, false);

  view.context.selfxLive.clearReplay();
  assert.equal(view.playbackVideo.hidden, true);
  assert.deepEqual(view.revoked, ['blob:recording']);
});

test('a failed encoder keeps the processed still as the result', async () => {
  const view = stage({ recording: true, recordingFails: true });
  view.resultVideo.srcObject = view.remoteStream;
  view.context.__test.startFrameMonitor(view.remoteStream);
  view.frame(500);
  await view.context.selfxLive.stop(true);
  assert.equal(view.lastFrame.hidden, false);
  assert.equal(view.playbackVideo.hidden, true);
  assert(view.messages.some((message) => message.type === 'stopped' &&
    message.hasResult && !message.hasVideo));
});
