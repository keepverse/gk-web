import type { ContentId, Place } from './index.ts';
import type { LevelView, StoresView, ThingView } from './band.ts';

/** A place the camp can stand at. `land`: there is open land around it, and a board in the camp; without, it is a stronghold.
 *  `closed`: why nobody knows a road there yet. `kitchen`: up to how many percent of their fill the hungry are fed there. */
export interface PlaceKnown { id: string; name: string; text: string; land: boolean; closed: string | null; been: boolean; kitchen: number; peddler: boolean }
/** A road between two places. `water`: there is water beside it every night. `finds`: percent of a day's food that is found beside it. */
export interface RoadKnown { id: string; kind: ContentId; name: string; text: string; from: string; to: string; days: number; ground: ContentId; water: boolean; finds: number }

/** Who is said to roam a road. `day`: on which day of the way they would stand before the band; null when they are gone before. `until`: the last day they are there. */
export interface RoamersView { title: string; level: number; who: readonly { kind: ContentId; name: string; bodies: number }[]; carry: readonly ThingView[]; day: number | null; until: number }

/** What a way would make of the band. `arrives`: they get there; otherwise they are turned back, on day `turned`, and `days` is when they are where they began.
 *  `level`: the heaviest that anybody bears on the way. `tired`: the day on which `who` is first tired. `limps`: from that day they go half as far.
 *  `return`: so many days they could go this way and still come back. `lost`: who would not live to see it. */
export interface AheadView { days: number; arrives: boolean; stores: StoresView; level: LevelView; tired: number | null; who: string | null; limps: number | null; turned: number | null; return: number; lost: readonly string[] }

export type RoadOrder = 'road.take' | 'road.on' | 'road.back' | 'road.rest' | 'road.slip' | 'road.fight';
/** Something they may do now. `to`: the place at the end of it. `days`: how far that is, as long as nobody limps. `no`: why it cannot be done. */
export interface ChoiceView { order: RoadOrder; road: string; to: string | null; days: number; no: string | null; ahead: AheadView | null; roamers: RoamersView | null }

/** How far along a road the band is: `gone` days behind them and `left` ahead. `worn`: half of them have nothing left, so they only go where it is nearest.
 *  `met`: who stands before them now. */
export interface WayView { road: string; from: string; to: string; gone: number; left: number; limps: boolean; worn: boolean; met: RoamersView | null }

/** `at`: where the camp stands, or stood last. `roads`: all that anybody knows. `words`: what the grounds of these roads are called. `way`: null in camp. */
export interface RoadsView { day: number; at: PlaceKnown; places: readonly PlaceKnown[]; roads: readonly RoadKnown[]; words: Readonly<Record<ContentId, string>>; way: WayView | null; choices: readonly ChoiceView[]; stores: StoresView }

/** What came of an order on the road. `why` ended the days that went by; `who` is somebody it is about. `road` is null while there is a fight. */
export interface RoadReport { place: Place; days: number; why: 'arrived' | 'tired' | 'worn' | 'food' | 'water' | 'over' | 'met' | 'fight' | 'day'; who: string | null; road: RoadsView | null }

type Walk = { give: null; preview: RoadReport; result: RoadReport };
declare module './index.ts' {
  interface Views { road: RoadsView }
  interface Commands {
    /** Strikes the camp and walks the first day. */
    'road.take': { give: { road: string }; preview: AheadView; result: RoadReport };
    'road.on': Walk;
    /** Walks until they are there or something is new. */
    'road.go': Walk;
    'road.back': Walk;
    'road.rest': Walk;
    /** Past whoever stands in the way. */
    'road.slip': Walk;
    'road.fight': Walk;
  }
}
