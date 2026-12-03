import { describe, it, expect } from 'vitest';
import { Command, NOTIFICATION_CMD_TO_EVENT, decodeResponse, proto } from '../src/index.js';

const { notify } = proto;
const single = { x: 100, y: 200, w: 30, h: 40, id: 5 };

describe('tracking notification decoders', () => {
  it.each([
    ['NOTIFY_TRACK_RESULT', Command.NOTIFY_TRACK_RESULT],
    ['NOTIFY_SENTRY_MODE_TRACK_RESULT', Command.NOTIFY_SENTRY_MODE_TRACK_RESULT],
    ['NOTIFY_WIDE_TRACK_RESULT', Command.NOTIFY_WIDE_TRACK_RESULT],
  ])('decodes %s as a TrackResult', (_name, cmd) => {
    const bytes = notify.TrackResult.encode(single).finish();
    expect(decodeResponse(cmd, bytes)).toMatchObject(single);
  });

  it.each([
    ['NOTIFY_MULTI_TRACK_RESULT', Command.NOTIFY_MULTI_TRACK_RESULT],
    ['NOTIFY_WIDE_MULTI_TRACK_RESULT', Command.NOTIFY_WIDE_MULTI_TRACK_RESULT],
  ])('decodes %s as a MultiTrackResult', (_name, cmd) => {
    const second = { x: 1, y: 2, w: 3, h: 4, id: 6 };
    const bytes = notify.MultiTrackResult.encode({ results: [single, second] }).finish();
    const decoded = decodeResponse(cmd, bytes) as { results: unknown[] };
    expect(decoded.results).toHaveLength(2);
    expect(decoded.results[0]).toMatchObject(single);
    expect(decoded.results[1]).toMatchObject(second);
  });

  it('exposes each tracking notification as an emitter event', () => {
    for (const cmd of [
      Command.NOTIFY_TRACK_RESULT,
      Command.NOTIFY_SENTRY_MODE_TRACK_RESULT,
      Command.NOTIFY_MULTI_TRACK_RESULT,
      Command.NOTIFY_WIDE_MULTI_TRACK_RESULT,
      Command.NOTIFY_WIDE_TRACK_RESULT,
    ]) {
      expect(NOTIFICATION_CMD_TO_EVENT[cmd]).toBeDefined();
    }
  });
});
