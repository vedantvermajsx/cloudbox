// CLIP resizes whatever it is given down to 224×224 with a centre crop, so decoding a full-resolution
// photo first is wasted work — and for a large image it is the decode, not the model, that spikes memory.
export const CLIP_SIZE = 224;
