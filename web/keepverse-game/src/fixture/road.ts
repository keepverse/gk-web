import type { RoadReport, RoadsView } from '#port';
import recorded from './road.json';

const { camp, met, way } = recorded as unknown as Record<'camp' | 'met' | 'way', RoadsView>;

/** One road of a real game: somebody stands on it, is slipped past, and the next day the band is there. */
export class ToyRoad {
  #at: RoadsView = camp;
  view(): RoadsView { return this.#at; }
  /** What an order would bring; the road stays as it is. */
  foresee(order: 'take' | 'on' | 'go' | 'back' | 'rest' | 'slip' | 'fight'): RoadReport {
    const said = (days: number, why: RoadReport['why'], road: RoadsView | null, place: RoadReport['place'] = 'road'): RoadReport => ({ place, days, why, who: null, road });
    if (order === 'take') return said(0, 'met', met);
    if (order === 'slip') return said(1, 'day', way);
    if (order === 'on' || order === 'go') return said(1, 'arrived', camp, 'camp');
    if (order === 'fight') return said(0, 'fight', null, 'battle');
    return said(order === 'rest' ? 1 : 0, 'day', this.#at);
  }
  walk(order: Parameters<ToyRoad['foresee']>[0]): RoadReport { const report = this.foresee(order); if (report.road) this.#at = report.road; return report; }
}
