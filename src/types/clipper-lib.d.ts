// The part of clipper-lib 6.4 we use (the package ships no types).
declare module 'clipper-lib' {
  export interface IntPoint { X: number; Y: number }
  export type Path = IntPoint[]
  export type Paths = Path[]
  export interface PolyNode { Contour(): Path; Childs(): PolyNode[]; IsHole(): boolean }
  export class PolyTree implements PolyNode {
    Contour(): Path
    Childs(): PolyNode[]
    IsHole(): boolean
  }
  export class ExPolygon { outer: Path; holes: Paths }
  export class Clipper {
    constructor(initOptions?: number)
    PreserveCollinear: boolean
    AddPath(path: Path, type: number, closed: boolean): boolean
    AddPaths(paths: Paths, type: number, closed: boolean): boolean
    Execute(op: number, solution: Paths | PolyTree, subjFill?: number, clipFill?: number): boolean
    Clear(): void
    static Area(path: Path): number
    static Orientation(path: Path): boolean
    static CleanPolygons(paths: Paths, distance?: number): Paths
    static SimplifyPolygons(paths: Paths, fill?: number): Paths
  }
  export class ClipperOffset {
    constructor(miterLimit?: number, arcTolerance?: number)
    AddPath(path: Path, joinType: number, endType: number): void
    AddPaths(paths: Paths, joinType: number, endType: number): void
    Execute(solution: Paths | PolyTree, delta: number): void
    Clear(): void
  }
  export const ClipType: { ctIntersection: number; ctUnion: number; ctDifference: number; ctXor: number }
  export const PolyType: { ptSubject: number; ptClip: number }
  export const PolyFillType: { pftEvenOdd: number; pftNonZero: number; pftPositive: number; pftNegative: number }
  export const JoinType: { jtSquare: number; jtRound: number; jtMiter: number }
  export const EndType: { etOpenSquare: number; etOpenRound: number; etOpenButt: number; etClosedLine: number; etClosedPolygon: number }
  export const JS: {
    PolyTreeToExPolygons(tree: PolyTree): ExPolygon[]
    AreaOfPolygon(path: Path, scale?: number): number
  }
  const ClipperLib: {
    Clipper: typeof Clipper; ClipperOffset: typeof ClipperOffset; PolyTree: typeof PolyTree
    ClipType: typeof ClipType; PolyType: typeof PolyType; PolyFillType: typeof PolyFillType
    JoinType: typeof JoinType; EndType: typeof EndType; JS: typeof JS
  }
  export default ClipperLib
}
