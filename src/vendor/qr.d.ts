// Public surface used from the vendored Nayuki encoder.
interface Segment { numChars: number }
interface Level { ordinal: number }
export const tipQRCore: {
 QrSegment: {makeSegments(value:string): Segment[]; makeEci(value:number):Segment};
 QrCode: {
 Ecc: {HIGH:Level; QUARTILE:Level; MEDIUM:Level};
 encodeSegments(segments:Segment[],ecc:Level,min?:number,max?:number,mask?:number,boost?:boolean): {
 size:number;version:number;getModule(x:number,y:number):boolean;getAlignmentPatternPositions():number[]
 };
 }
}
