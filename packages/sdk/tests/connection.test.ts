import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOSE_CODE_DEVICE_OCCUPIED, DwarfClient } from '../src/index.js';

/** Just enough WebSocket for the transport: the test plays the device. */
class FakeWebSocket {
  static instances: FakeWebSocket[] = [];
  binaryType = '';
  readyState = 0;
  onopen: ((ev: unknown) => void) | null = null;
  onclose: ((ev: unknown) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  sent: unknown[] = [];
  pings = 0;
  closes: { code?: number; reason?: string }[] = [];
  terminated = 0;

  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this);
  }
  send(data: unknown): void {
    this.sent.push(data);
  }
  ping(): void {
    this.pings += 1;
  }
  close(code?: number, reason?: string): void {
    this.closes.push({ code, reason });
  }
  terminate(): void {
    this.terminated += 1;
  }

  // the device's side
  open(): void {
    this.readyState = 1;
    this.onopen?.({});
  }
  receiveText(text: string): void {
    this.onmessage?.({ data: text });
  }
  serverClose(code: number, reason = ''): void {
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }
}

/** A socket like a browser's: no ping frames. */
class BrowserLikeWebSocket extends FakeWebSocket {
  declare ping: undefined;
}
Object.defineProperty(BrowserLikeWebSocket.prototype, 'ping', { value: undefined });

const last = (): FakeWebSocket => FakeWebSocket.instances[FakeWebSocket.instances.length - 1];

async function connected(options: { keepAliveIntervalMs?: number; reconnect?: boolean; WebSocket?: unknown } = {}) {
  const client = new DwarfClient({ host: 'h', reconnect: false, WebSocket: FakeWebSocket, ...options });
  const p = client.connect();
  last().open();
  await p;
  return { client, ws: last() };
}

beforeEach(() => {
  FakeWebSocket.instances = [];
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('DwarfClient.onConnectionChange', () => {
  it('reports the link coming up and going down, with the close code and reason', async () => {
    const client = new DwarfClient({ host: 'h', reconnect: false, WebSocket: FakeWebSocket });
    const events: [boolean, number, string][] = [];
    client.onConnectionChange((up, info) => events.push([up, info.code, info.reason]));

    const p = client.connect();
    last().open();
    await p;
    expect(events).toEqual([[true, 0, '']]);
    expect(client.connected).toBe(true);

    last().serverClose(CLOSE_CODE_DEVICE_OCCUPIED, 'DEVICE_OCCUPIED');
    expect(events).toEqual([
      [true, 0, ''],
      [false, 4409, 'DEVICE_OCCUPIED'],
    ]);
    expect(client.connected).toBe(false);
  });

  it('carries the close code 4409 of a device that is in use by another client', async () => {
    const client = new DwarfClient({ host: 'h', reconnect: false, WebSocket: FakeWebSocket });
    const down = vi.fn();
    client.onConnectionChange((up, info) => !up && down(info));
    const p = client.connect();
    last().open();
    await p;
    last().serverClose(4409, 'DEVICE_OCCUPIED');
    expect(down).toHaveBeenCalledOnce();
    expect(down).toHaveBeenCalledWith({ code: 4409, reason: 'DEVICE_OCCUPIED' });
  });

  it('returns an unsubscribe function and survives a throwing listener', async () => {
    const client = new DwarfClient({ host: 'h', reconnect: false, WebSocket: FakeWebSocket });
    const a = vi.fn();
    const b = vi.fn();
    client.onConnectionChange(() => {
      throw new Error('boom');
    });
    const offA = client.onConnectionChange(a);
    client.onConnectionChange(b);
    offA();
    const p = client.connect();
    last().open();
    await p;
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledWith(true, { code: 0, reason: '' });
  });

  it('reports a close without a code as 1006 and fires nothing for a deliberate disconnect()', async () => {
    const { client, ws } = await connected();
    const events: [boolean, number][] = [];
    client.onConnectionChange((up, info) => events.push([up, info.code]));
    ws.onclose?.({});
    expect(events).toEqual([[false, 1006]]);

    const second = await connected();
    const quiet = vi.fn();
    second.client.onConnectionChange(quiet);
    second.client.disconnect();
    second.ws.onclose?.({ code: 1000, reason: '' }); // handlers are detached: nothing comes of it
    expect(quiet).not.toHaveBeenCalled();
  });

  it('rejects connect() when the socket closes before it opens, and reports no disconnect for it', async () => {
    const client = new DwarfClient({ host: 'h', reconnect: false, WebSocket: FakeWebSocket });
    const events = vi.fn();
    client.onConnectionChange(events);
    const p = client.connect();
    last().serverClose(4409, 'DEVICE_OCCUPIED');
    await expect(p).rejects.toThrow(/4409/);
    expect(events).not.toHaveBeenCalled();
  });

  it('fails the pending requests with the close code in the message', async () => {
    const { client, ws } = await connected();
    const pending = client.sendCommand(10000, {});
    const settled = expect(pending).rejects.toThrow(/code 4409/);
    ws.serverClose(4409, 'DEVICE_OCCUPIED');
    await settled;
  });

  it('reports each reconnect when reconnect is on', async () => {
    const client = new DwarfClient({ host: 'h', reconnect: true, reconnectDelay: 100, WebSocket: FakeWebSocket });
    const events: boolean[] = [];
    client.onConnectionChange((up) => events.push(up));
    const p = client.connect();
    last().open();
    await p;
    last().serverClose(1006);
    expect(FakeWebSocket.instances).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(100);
    expect(FakeWebSocket.instances).toHaveLength(2);
    last().open();
    expect(events).toEqual([true, false, true]);
  });
});

describe('keep-alive (keepAliveIntervalMs)', () => {
  it('is off by default: nothing is sent and a silent link is never declared dead', async () => {
    const { client, ws } = await connected();
    const events = vi.fn();
    client.onConnectionChange(events);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(ws.sent).toEqual([]);
    expect(ws.pings).toBe(0);
    expect(client.connected).toBe(true);
    expect(events).not.toHaveBeenCalled();
  });

  it('sends a ping frame and the text "ping" every interval', async () => {
    const { ws } = await connected({ keepAliveIntervalMs: 5000 });
    expect(ws.sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(ws.pings).toBe(1);
    expect(ws.sent).toEqual(['ping']);
    ws.receiveText('pong');
    await vi.advanceTimersByTimeAsync(5000);
    expect(ws.pings).toBe(2);
    expect(ws.sent).toEqual(['ping', 'ping']);
  });

  it('sends only the text ping when the socket has no ping frames (a browser)', async () => {
    const { ws } = await connected({ keepAliveIntervalMs: 5000, WebSocket: BrowserLikeWebSocket });
    await vi.advanceTimersByTimeAsync(5000);
    expect(ws.pings).toBe(0);
    expect(ws.sent).toEqual(['ping']);
  });

  it('declares the link dead after 3 intervals of silence: closes the socket, reports it once', async () => {
    const { client, ws } = await connected({ keepAliveIntervalMs: 5000 });
    const down: { code: number; reason: string }[] = [];
    client.onConnectionChange((up, info) => !up && down.push(info));

    await vi.advanceTimersByTimeAsync(14_000);
    expect(client.connected).toBe(true);
    expect(down).toEqual([]);

    await vi.advanceTimersByTimeAsync(1_000); // 15 s without a message
    expect(client.connected).toBe(false);
    expect(down).toHaveLength(1);
    expect(down[0].code).toBe(1006);
    expect(down[0].reason).toMatch(/keep-alive/);
    expect(ws.terminated).toBe(1);

    await vi.advanceTimersByTimeAsync(60_000);
    expect(down).toHaveLength(1);
    expect(ws.pings).toBeLessThanOrEqual(3); // no more pings once dead
  });

  it('closes with close() when the socket cannot terminate()', async () => {
    const { ws } = await connected({ keepAliveIntervalMs: 1000 });
    (ws as { terminate?: unknown }).terminate = undefined;
    await vi.advanceTimersByTimeAsync(3000);
    expect(ws.closes).toHaveLength(1);
  });

  it('any message, not just "pong", keeps the link alive', async () => {
    const { client, ws } = await connected({ keepAliveIntervalMs: 5000 });
    for (let i = 0; i < 20; i++) {
      await vi.advanceTimersByTimeAsync(10_000);
      ws.receiveText('notification-ish');
    }
    expect(client.connected).toBe(true);
  });

  it('notices a silent link within a second of the deadline even with a long interval', async () => {
    const { client } = await connected({ keepAliveIntervalMs: 60_000 });
    await vi.advanceTimersByTimeAsync(179_000);
    expect(client.connected).toBe(true);
    await vi.advanceTimersByTimeAsync(1_500);
    expect(client.connected).toBe(false);
  });

  it('reconnects after a keep-alive timeout when reconnect is on', async () => {
    const { client } = await connected({ keepAliveIntervalMs: 1000, reconnect: true });
    const events: boolean[] = [];
    client.onConnectionChange((up) => events.push(up));
    await vi.advanceTimersByTimeAsync(3000);
    expect(events).toEqual([false]);
    await vi.advanceTimersByTimeAsync(1000); // reconnectDelay default
    expect(FakeWebSocket.instances).toHaveLength(2);
    last().open();
    expect(events).toEqual([false, true]);
    client.disconnect();
  });

  it('stops pinging after disconnect()', async () => {
    const { client, ws } = await connected({ keepAliveIntervalMs: 1000 });
    client.disconnect();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(ws.pings).toBe(0);
    expect(ws.sent).toEqual([]);
  });

  it('ignores a zero, negative or non-finite interval (keep-alive stays off)', async () => {
    for (const v of [0, -5, Number.NaN]) {
      const { ws, client } = await connected({ keepAliveIntervalMs: v });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(ws.sent).toEqual([]);
      expect(client.connected).toBe(true);
    }
  });
});
