import { describe, it, expect } from 'vitest';
import { Command, TrackingModule, encodePayload, proto } from '../src/index.js';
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

describe('TrackingModule.trackOne', () => {
  it('sends the MOT object id', async () => {
    const { sent, tracking } = setup();
    await tracking.trackOne(7);

    expect(sent[0].cmd).toBe(Command.MOT_TRACK_ONE);
    expect(proto.track.ReqMOTTrackOne.decode(sent[0].payload).id).toBe(7);
  });

  it('sends the MOT object id for the wide camera', async () => {
    const { sent, tracking } = setup();
    await tracking.wideTrackOne(3);

    expect(sent[0].cmd).toBe(Command.MOT_WIDE_TRACK_ONE);
    expect(proto.track.ReqMOTTrackOne.decode(sent[0].payload).id).toBe(3);
  });
});
