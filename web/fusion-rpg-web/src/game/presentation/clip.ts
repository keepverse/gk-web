/** Engine-neutral clip request. Boards name a source, asset, and group; they do not load textures. */
export type ClipRequest = {
  source: string;
  assetId: string;
  group?: number;
  loop?: boolean;
};

export function clipKey(request: ClipRequest): string {
  return `${request.source}:${request.assetId}:${request.group ?? 0}`;
}

export function clipPlayPath(request: ClipRequest): string {
  const group = request.group ?? 0;
  return `/assets/${encodeURIComponent(request.source)}/animations/${encodeURIComponent(request.assetId)}/groups/${group}/play`;
}

export function clipFramePath(request: ClipRequest, frame: number): string {
  const group = request.group ?? 0;
  return `/assets/${encodeURIComponent(request.source)}/animations/${encodeURIComponent(request.assetId)}/groups/${group}/frames/${frame}.png`;
}

export function clipApngPath(request: ClipRequest): string {
  const group = request.group ?? 0;
  return `/assets/${encodeURIComponent(request.source)}/animations/${encodeURIComponent(request.assetId)}/groups/${group}/play.apng`;
}
