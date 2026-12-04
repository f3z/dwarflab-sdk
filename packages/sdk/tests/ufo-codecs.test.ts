import { describe, it, expect } from 'vitest';
import { Command, TrackingModule, decodeResponse, encodePayload, proto } from '../src/index.js';
import type { DwarfClient } from '../src/index.js';

/** Stub client that records the command and encodes params like the transport does. */
function setup() {
  const sent: { cmd: number; payload: Uint8Array }[] = [];
  const client = {
    sendCommand(cmd: number, params: Record<string, unknown> = {}) {
      sent.push({ cmd, payload: encodePayload(cmd, params) });
      return Promise.resolve(null);
    },
  } as unknown as DwarfClient;
  return { sent, tracking: new TrackingModule(client) };
}

describe('UFO tracking codecs', () => {
  it('setUfoHandAutoMode sends the mode', async () => {
    const { sent, tracking } = setup();
    await tracking.setUfoHandAutoMode(1);

    expect(sent[0].cmd).toBe(Command.UFO_HAND_AUTO_MODE);
    expect(proto.track.ReqUFOAutoHandMode.decode(sent[0].payload).mode).toBe(1);
  });

  it('start and stop send an empty payload', async () => {
    const { sent, tracking } = setup();
    await tracking.startUfoTrack();
    await tracking.stopUfoTrack();

    expect(sent.map((s) => [s.cmd, s.payload.length])).toEqual([
      [Command.UFOTRACK_MODE_START, 0],
      [Command.UFOTRACK_MODE_STOP, 0],
    ]);
  });

  it('decodes the replies as ComResponse, so error codes are visible', () => {
    const data = proto.base.ComResponse.encode(proto.base.ComResponse.create({ code: -14905 })).finish();
    for (const cmd of [Command.UFOTRACK_MODE_START, Command.UFOTRACK_MODE_STOP, Command.UFO_HAND_AUTO_MODE]) {
      expect((decodeResponse(cmd, data) as { code: number }).code).toBe(-14905);
    }
  });
});
