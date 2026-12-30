/**
 * One Phaser sink for semantic VFX cues.
 * Looks up a clip binding, then plays it through ClipStage. Missing cues skip.
 * VFX never throws into the board loop.
 */
import { ClipStage, type ClipSprite } from "./ClipStage";
import { clipForCue, type CueClipCatalog, type PhaserVfxCue } from "./cue";

export class CueStage {
  constructor(
    private readonly clips: ClipStage,
    private readonly catalog: CueClipCatalog,
  ) {}

  async play(cue: PhaserVfxCue): Promise<ClipSprite | null> {
    const clip = clipForCue(this.catalog, cue.cueId);
    if (!clip) return null;
    try {
      return await this.clips.playVfx(cue.x, cue.y, { ...clip, loop: false });
    } catch {
      return null;
    }
  }
}
