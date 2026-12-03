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

describe('TrackingModule.startTrack', () => {
  it('sends every ReqStartTrack field', async () => {
    const { sent, tracking } = setup();
    await tracking.startTrack(10, 20, 30, 40, 1);

    expect(sent).toHaveLength(1);
    expect(sent[0].cmd).toBe(Command.TRACK_START_TRACK);
    const req = proto.track.ReqStartTrack.decode(sent[0].payload);
    expect(req).toMatchObject({ x: 10, y: 20, w: 30, h: 40, camId: 1 });
  });
});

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
