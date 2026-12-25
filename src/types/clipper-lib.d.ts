// The part of clipper-lib 6.4.2 (Angus Johnson's Clipper, Boost licence) the
// street surfaces use. The package ships no types.
declare module 'clipper-lib' {
  export interface IntPoint { X: number; Y: number }
  export type Path = IntPoint[]
  export type Paths = Path[]
  export class PolyNode {
    Contour(): Path
    Childs(): PolyNode[]
    IsHole(): boolean
  }
  export class PolyTree extends PolyNode {
    Total(): number
  }
  export class Clipper {
    constructor(initOptions?: number)
    AddPath(path: Path, type: number, closed: boolean): boolean
    AddPaths(paths: Paths, type: number, closed: boolean): boolean
    Execute(clipType: number, solution: Paths | PolyTree, subjFill?: number, clipFill?: number): boolean
    Clear(): void
    static Area(path: Path): number
    static Orientation(path: Path): boolean
    static CleanPolygons(paths: Paths, distance?: number): Paths
    static PointInPolygon(pt: IntPoint, path: Path): number
    static readonly ioStrictlySimple: number
  }
  export class ClipperOffset {
    constructor(miterLimit?: number, arcTolerance?: number)
    AddPaths(paths: Paths, joinType: number, endType: number): void
    Execute(solution: Paths, delta: number): void
  }
  export const ClipType: { ctIntersection: number; ctUnion: number; ctDifference: number; ctXor: number }
  export const PolyType: { ptSubject: number; ptClip: number }
  export const PolyFillType: { pftEvenOdd: number; pftNonZero: number; pftPositive: number; pftNegative: number }
  export const JoinType: { jtSquare: number; jtRound: number; jtMiter: number }
  export const EndType: { etOpenSquare: number; etOpenRound: number; etOpenButt: number; etClosedLine: number; etClosedPolygon: number }
  const lib: {
    Clipper: typeof Clipper
    ClipperOffset: typeof ClipperOffset
    PolyTree: typeof PolyTree
    ClipType: typeof ClipType
    PolyType: typeof PolyType
    PolyFillType: typeof PolyFillType
    JoinType: typeof JoinType
    EndType: typeof EndType
  }
  export default lib
}
