import type { InputBits } from "../sim/input";

/** What one browser tells the other about its side of a match, up to sixty times a second. */
export interface StepPacket {
  /** Which match it is about, so a late packet from the last one does no harm. */
  match: number;
  /** The step that comes next at the sender. */
  now: number;
  /** The last step whose input the sender has from us, together with all before it. */
  heard: number;
  /** How far the sender is ahead of the last packet it got, in steps. */
  lead: number;
  /** A step both have settled, and the sender's checksum of the match after it. */
  checkStep: number;
  checkSum: number;
  /** The input we may still be missing, step by step, starting with `first`. */
  first: number;
  inputs: readonly InputBits[];
}

const HEADER = 27;
const BYTES_EACH = 3;
/** Far more than two browsers ever run apart. */
const MOST_INPUTS = 120;

export function pack({
  match,
  now,
  heard,
  lead,
  checkStep,
  checkSum,
  first,
  inputs,
}: StepPacket): ArrayBuffer {
  const count = Math.min(inputs.length, MOST_INPUTS);
  const view = new DataView(new ArrayBuffer(HEADER + count * BYTES_EACH));
  view.setUint8(0, match & 0xff);
  view.setUint32(1, now);
  view.setInt32(5, heard);
  view.setInt16(9, Math.max(-32768, Math.min(32767, Math.round(lead * 64))));
  view.setInt32(11, checkStep);
  view.setUint32(15, checkSum);
  view.setUint32(19, first);
  view.setUint32(23, count);
  for (let i = 0; i < count; i++) {
    view.setUint8(HEADER + i * BYTES_EACH, (inputs[i] >> 16) & 0xff);
    view.setUint16(HEADER + 1 + i * BYTES_EACH, inputs[i] & 0xffff);
  }
  return view.buffer as ArrayBuffer;
}

/** Returns `null` for anything that isn't a packet. */
export function unpack(data: ArrayBuffer): StepPacket | null {
  if (data.byteLength < HEADER) return null;
  const view = new DataView(data);
  const count = view.getUint32(23);
  if (count > MOST_INPUTS || data.byteLength !== HEADER + count * BYTES_EACH) return null;
  const inputs: InputBits[] = [];
  for (let i = 0; i < count; i++) {
    const at = HEADER + i * BYTES_EACH;
    inputs.push((view.getUint8(at) << 16) | view.getUint16(at + 1));
  }
  return {
    match: view.getUint8(0),
    now: view.getUint32(1),
    heard: view.getInt32(5),
    lead: view.getInt16(9) / 64,
    checkStep: view.getInt32(11),
    checkSum: view.getUint32(15),
    first: view.getUint32(19),
    inputs,
  };
}
