import { Command } from '../protocol/commands.js';
import type { DwarfClient } from '../client.js';

export class TrackingModule {
  constructor(private readonly client: DwarfClient) {}

  /**
   * Start tracking the object inside the given bounding box.
   * @param x left edge of the box in preview pixels
   * @param y top edge of the box in preview pixels
   * @param w box width
   * @param h box height
   * @param camId camera to track with (see ReqStartTrack.cam_id)
   */
  startTrack(x: number, y: number, w: number, h: number, camId: number): Promise<unknown> {
    return this.client.sendCommand(Command.TRACK_START_TRACK, { x, y, w, h, camId });
  }

  stopTrack(): Promise<unknown> {
    return this.client.sendCommand(Command.TRACK_STOP_TRACK);
  }

  startSentryMode(params?: Record<string, unknown>): Promise<unknown> {
    return this.client.sendCommand(Command.SENTRY_MODE_START, params);
  }

  stopSentryMode(): Promise<unknown> {
    return this.client.sendCommand(Command.SENTRY_MODE_STOP);
  }

  startMot(params?: Record<string, unknown>): Promise<unknown> {
    return this.client.sendCommand(Command.MOT_START, params);
  }

  /** Track a single object of a multi-object-tracking set, by its object id. */
  trackOne(id: number): Promise<unknown> {
    return this.client.sendCommand(Command.MOT_TRACK_ONE, { id });
  }

  startUfoTrack(): Promise<unknown> {
    return this.client.sendCommand(Command.UFOTRACK_MODE_START);
  }

  stopUfoTrack(): Promise<unknown> {
    return this.client.sendCommand(Command.UFOTRACK_MODE_STOP);
  }

  /** Wide-camera variant of {@link trackOne}. */
  wideTrackOne(id: number): Promise<unknown> {
    return this.client.sendCommand(Command.MOT_WIDE_TRACK_ONE, { id });
  }

  switchMainPreview(cameraType: number): Promise<unknown> {
    return this.client.sendCommand(Command.SWITCH_MAIN_PREVIEW, { cameraType });
  }

  setUfoHandAutoMode(mode: number): Promise<unknown> {
    return this.client.sendCommand(Command.UFO_HAND_AUTO_MODE, { mode });
  }

  selectSentryScene(scene: number): Promise<unknown> {
    return this.client.sendCommand(Command.SENTRY_SCENE_SELECT, { scene });
  }

  startTrackClick(x: number, y: number): Promise<unknown> {
    return this.client.sendCommand(Command.TRACK_START_CLICK, { x, y });
  }
}
