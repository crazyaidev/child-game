import type { DyedMaterial } from "../data/outfits";

/**
 * What the dyes draw, in the renderer, so every fold of the clothes stays. Each one is a GLSL function that turns the
 * cloth's own colour `c` at a point `p` of the standing model, in metres, into the outfit's. `uPat` is the pattern
 * number from data/outfits.ts and `uA` to `uD` are its colours.
 */
export const PATTERNS: Record<DyedMaterial, string> = {
  Hoodie: /* glsl */ `
    float star5(vec2 p, float R, float r) {
      float q = 1.25663706, a = abs(mod(atan(p.x, p.y)+q*.5, q)-q*.5);
      vec2 P = length(p)*vec2(sin(a), cos(a)), O = vec2(0., R), I = r*vec2(sin(q*.5), cos(q*.5)), e = normalize(I-O);
      return dot(P-O, vec2(-e.y, e.x));
    }
    vec3 dyed(vec3 c, vec3 p) {
      float l = dot(c, vec3(.2126, .7152, .0722)), w = smoothstep(.05, .30, l), s = clamp(.30+.70*l/.0145, .62, 1.22), ax = abs(p.x), f = smoothstep(.004, .018, p.z), body = 1.-smoothstep(.098, .110, ax), arm = (ax-.09)*.646+(.50-p.y)*.763;
      vec2 z = abs(p.xy-vec2(.0505, .4485))-vec2(.026, .027);
      s = mix(max(s, .98), s, max(1.-f, smoothstep(0., .008, max(z.x, z.y))));
      vec3 o = uA*s;
      if (uPat<1.5) {
        float v = abs(p.y-(.408+ax*1.32));
        o = mix(o, uA*s*.80, f*body*(1.-smoothstep(.0105, .0125, v)));
        o = mix(o, uB*s, f*body*(1.-smoothstep(.0072, .0088, v))*step(p.y, .54));
        o = mix(o, uB*s, body*smoothstep(.321, .323, p.y)*(1.-smoothstep(.349, .351, p.y)));
      } else if (uPat<2.5) {
        float t = ax>.108?arm:.508-p.y;
        o = mix(o, uB*s, smoothstep(-.10, .10, sin(t*6.28318/.060+.6)));
      } else if (uPat<3.5) {
        vec2 q = vec2(atan(p.x, p.z)*1.75, p.y*19.);
        q.x += .5*floor(q.y);
        q = fract(q)-.5;
        o = mix(o, uD*s, (1.-smoothstep(.20, .25, length(q)))*(1.-f*body));
        float e = length(vec2(p.x/.060, (p.y-.392)/.086)), n = abs(fract(p.y/.024)-.5)*.024;
        o = mix(o, uB*s*(1.-.16*(1.-smoothstep(.0008, .0022, n))), f*(1.-smoothstep(.965, 1., e)));
      } else if (uPat<4.5) {
        float d = star5(vec2(p.x, p.y-.418), .041, .0185);
        o = mix(o, uD, f*body*(1.-smoothstep(.0028, .0042, d)));
        o = mix(o, uB, f*body*(1.-smoothstep(-.0012, .0002, d)));
        o = mix(o, uB*s, smoothstep(.316, .314, p.y));
      } else if (uPat<5.5) {
        float g = min(abs(p.y-.352), abs(arm-.052));
        o = mix(o, uB*s, 1.-smoothstep(.0012, .0030, ax<.105?abs(p.y-.352):abs(arm-.052)));
        vec2 q = abs(vec2(p.x, p.y-.415))-vec2(.040, .022);
        float b = length(max(q, 0.))+min(max(q.x, q.y), 0.);
        o = mix(o, uB*s, f*body*(1.-smoothstep(.0035, .0050, b)));
        o = mix(o, uD, f*body*(1.-smoothstep(.0005, .0018, b)));
        for (int i = 0; i<3; i++) {
          vec3 k = i==0?vec3(.80, .06, .03):i == 1?vec3(1., .50, .05):vec3(.05, .45, .28);
          o = mix(o, k, f*body*(1.-smoothstep(.0060, .0074, length(vec2(p.x+.023-.023*float(i), p.y-.415)))));
        }
        o = mix(o, uC*s, smoothstep(.312, .310, p.y));
      } else {
        float r = max(smoothstep(.327, .323, p.y), f*body*(1.-smoothstep(.0145, .0165, ax)));
        vec2 q = fract(vec2(atan(p.x, p.z)*3.4+.5*floor(p.y*46.), p.y*46.))-.5;
        vec3 k = uB*mix(1., .10, 1.-smoothstep(.10, .16, length(q*vec2(1.6, .62))));
        o = mix(o, k, r);
        float y = abs(fract((p.y-.352)/.044)-.5)*.044;
        o = mix(o, uD, f*step(p.y, .49)*step(.345, p.y)*(1.-smoothstep(.0056, .0070, length(vec2(p.x, .022-y)))));
      }
      return mix(o, uC*min(1.05, l/.62), w);
    }
  `,

  Joggers: /* glsl */ `
    vec3 dyed(vec3 c, vec3 p) {
      float l = dot(c, vec3(.2126, .7152, .0722)), s = clamp(l/.40, .55, 1.12), ax = abs(p.x);
      vec3 o = uA*s;
      if (uPat>1.5&&uPat<2.5) o = mix(o, uB*s, smoothstep(.066, .069, ax));
      if (uPat>2.5) {
        o = mix(o, uB*s, smoothstep(.146, .148, p.y)*(1.-smoothstep(.166, .168, p.y)));
        o = mix(o, uA*s*.72, 1.-smoothstep(.0012, .003, abs(p.y-.215)));
      }
      return o;
    }
  `,

  Sneakers: /* glsl */ `
    vec3 dyed(vec3 c, vec3 p) {
      float l = dot(c, vec3(.2126, .7152, .0722)), b = smoothstep(.02, .07, c.b-c.r), o = smoothstep(.28, .46, c.r-c.b);
      vec3 a = uA*clamp(l/.80, .3, 1.08);
      a = mix(a, c, o);
      return mix(a, uB*clamp(.4+l/.05, .6, 1.3), b);
    }
  `,

  Skin: /* glsl */ `
    vec3 dyed(vec3 c, vec3 p) {
      float ax = abs(p.x);
      if (ax>.15&&p.y<.45) return uPat>1.5?uB*clamp(.45+.75*c.g, .6, 1.1):c;
      if (uPat>2.5) return c;
      vec2 q = vec2(ax-.0275, p.y-.6325);
      q.y -= .16*q.x+3.2*max(q.x, 0.)*max(q.x, 0.)*3.;
      float d = length(q/vec2(.0265, .0165))-1., b = max(abs(p.y-.6345)/.0085-1., ax/.030-1.);
      float m = (1.-smoothstep(-.05, .04, min(d, b)))*smoothstep(.02, .035, p.z);
      return mix(c, uA*(.75+.5*c.g), m);
    }
  `,

  Shirt: /* glsl */ `
    float tri(vec2 p, vec2 a, vec2 b, vec2 c) {
      vec2 e = b-a, f = c-b, g = a-c;
      float s = sign(e.x*g.y-e.y*g.x);
      return min(min(s*((p.x-a.x)*e.y-(p.y-a.y)*e.x)/length(e), s*((p.x-b.x)*f.y-(p.y-b.y)*f.x)/length(f)), s*((p.x-c.x)*g.y-(p.y-c.y)*g.x)/length(g));
    }
    vec3 dyed(vec3 c, vec3 p) {
      float l = dot(c, vec3(.2126, .7152, .0722)), s = clamp(l/.76, .30, 1.10), ax = abs(p.x), f = smoothstep(-.004, .010, p.z), sa = dot(vec3(ax, p.y, p.z)-vec3(.0801, .5621, -.0118), vec3(.7517, -.6585, .0408)), slv = smoothstep(.0765, .0785, ax)*smoothstep(.0017, .0037, sa), body = 1.-slv, h = p.y+.33*p.z-.6034, col = smoothstep(-.0064, -.0050, h)*(1.-smoothstep(.045, .052, ax)), t = atan(p.x, p.z+.012);
      vec3 o = uA*s;
      if (uPat<1.5) {
        float a = abs(fract(t*4.6)-.5)/4.6*.058, b = abs(fract(p.z/.0125)-.5)*.0125;
        o = mix(o, uB*s, .85*(1.-smoothstep(.0006, .0013, mix(a, b, slv))));
        float k = ax;
        o = mix(o, uA*s, f*body*(1.-smoothstep(.0085, .0092, k)));
        o = mix(o, uB*s, f*body*(1.-smoothstep(.0006, .0012, abs(k-.0092))));
        float y = abs(fract((p.y-.352)/.030)-.5)*.030;
        o = mix(o, uB, f*body*step(p.y, .592)*(1.-smoothstep(.0026, .0034, length(vec2(p.x, .015-y)))));
        o = mix(o, uB*s, max(col, slv*smoothstep(.0665, .0675, sa)));
      } else if (uPat<2.5) {
        float open = .0105+max(0., p.y-.500)*.46, v = body*(1.-col)*mix(1., smoothstep(open, open+.0010, ax), f);
        vec3 w = uA*s;
        float d = min(min(abs(p.y-.392), abs(p.y-.452)), max(abs(ax-.047), .4595-p.y));
        w = mix(w, uD*s, 1.-smoothstep(.0105, .0112, d));
        w = mix(w, uC*(.55+.5*s), 1.-smoothstep(.0072, .0079, d));
        w = mix(w, uB*s, max(f*(1.-smoothstep(.0030, .0038, ax-open)), 1.-smoothstep(.0028, .0036, p.y-.3265)));
        o = mix(c, w, v);
      } else if (uPat<3.5) {
        s = clamp(.55+.55*l/.76, .4, 1.15);
        o = uA*s;
        float zip = p.x-(.010+(p.y-.33)*.05), q = .012+max(0., p.y-.512)*.52, V = f*body*step(.500, p.y);
        float lap = V*step(ax, q+.021)*step(p.y, .583+.0*ax);
        o = mix(o, uA*s*1.9, lap);
        o = mix(o, uA*.35, V*(1.-smoothstep(.0006, .0014, abs(ax-q-.021)))*step(p.y, .583));
        o = mix(o, uB*s, f*body*step(p.y, .507)*(1.-smoothstep(.0016, .0024, abs(zip)))*(.55+.45*step(.5, fract(p.y/.0044))));
        for (int i = 0; i<2; i++) {
          float g = float(i);
          vec2 a = vec2(ax-.047, p.y-(.405+.075*g));
          float e = a.y+a.x*(g<.5?.9:-.5);
          o = mix(o, uB*s, f*body*step(abs(a.x), .013)*(1.-smoothstep(.0011, .0019, abs(e))));
        }
        o = mix(o, uA*.45, body*(1.-col)*smoothstep(.572, .576, p.y)*(1.-smoothstep(.0006, .0014, abs(fract(ax/.0065)-.5)*.0065)));
        o = mix(o, uC*s, slv*(1.-smoothstep(.0045, .0053, abs(sa-.040))));
        o = mix(o, uD*s, slv*(1.-smoothstep(.0018, .0026, abs(sa-.051))));
        o = mix(o, c, max(col, V*(1.-smoothstep(q-.0008, q+.0004, ax))));
        o = mix(o, uB*s, body*(1.-smoothstep(.0022, .0030, abs(p.y-.3390)))*0.);
      } else if (uPat<4.5) {
        float side = smoothstep(.95, 1.05, abs(abs(t)-1.57)*-1.+1.57);
        o = mix(o, uC*s, body*smoothstep(.056, .058, ax)*(1.-smoothstep(.0, .004, p.y-.545)));
        vec2 e = vec2(p.x, p.y-.507);
        float d = abs(e.x)/.041+abs(e.y)/.037;
        o = mix(o, uB, f*body*(1.-smoothstep(1., 1.03, d)));
        o = mix(o, uC, f*body*(1.-smoothstep(.84, .87, d)));
        vec2 b = e/.030;
        float z = max(tri(b, vec2(.20, .86), vec2(-.40, -.10), vec2(.10, -.10)), tri(b, vec2(-.20, -.86), vec2(.40, .10), vec2(-.10, .10)));
        o = mix(o, uB*1.08, f*body*smoothstep(-.02, .03, z));
        o = mix(o, uB*s, max(col, step(p.y, .3345)));
      } else if (uPat<5.5) {
        o = mix(o, uB*s, body*(1.-smoothstep(.0011, .0022, min(abs(p.y-.440), abs(p.y-.372))))*.7);
        vec2 q = abs(vec2(p.x, p.y-.508))-vec2(.034, .020);
        float b = length(max(q, 0.))+min(max(q.x, q.y), 0.);
        o = mix(o, uB*s, f*body*(1.-smoothstep(.0038, .0050, b)));
        o = mix(o, uD, f*body*(1.-smoothstep(.0004, .0014, b)));
        for (int i = 0; i<3; i++) {
          vec3 k = i==0?vec3(.80, .06, .03):i == 1?vec3(1., .50, .05):vec3(.05, .45, .28);
          o = mix(o, k, f*body*(1.-smoothstep(.0052, .0062, length(vec2(p.x+.020-.020*float(i), p.y-.513)))));
        }
        o = mix(o, vec3(.75, .85, .95), f*body*step(ax, .026)*(1.-smoothstep(.0010, .0018, abs(p.y-.497))));
        o = mix(o, uC*s, max(step(p.y, .3375), slv*(1.-smoothstep(.0030, .0040, abs(sa-.034)))));
        o = mix(o, uB*s, col);
      } else {
        s = clamp(.45+.62*l/.76, .45, 1.12);
        o = uA*s;
        float open = .014+max(0., p.y-.430)*.20, e = ax-open;
        o = mix(o, uB*s, f*body*(1.-smoothstep(.0118, .0126, e)));
        o = mix(o, uA*.45, f*body*(1.-smoothstep(.0004, .0012, abs(e-.0122))));
        o = mix(o, c, f*body*(1.-smoothstep(-.0006, .0004, e)));
        o = mix(o, uB*s, max(step(p.y, .3365), max(col*(1.-f), slv*smoothstep(.066, .067, sa))));
        o = mix(o, uB*s, (1.-smoothstep(.0008, .0018, abs(sa-.0034)))*step(.074, ax));
      }
      return o;
    }
  `,

  Arms: /* glsl */ `
    vec3 dyed(vec3 c, vec3 p) {
      float l = dot(c, vec3(.2126, .7152, .0722)), s = clamp(.50+1.05*l, .55, 1.12), sa = dot(vec3(abs(p.x), p.y, p.z)-vec3(.0801, .5621, -.0118), vec3(.7517, -.6585, .0408));
      float to = uPat<1.5?.150:uPat>2.5&&uPat<3.5?-1.:.194;
      vec3 o = mix(uA*s, c, smoothstep(to, to+.0012, sa));
      if (uPat<1.5) o = mix(o, uB*s, (1.-smoothstep(.0020, .0028, abs(sa-to+.004))));
      if (uPat>1.5&&uPat<3.5||uPat>4.5) {
        float g = uPat>2.5&&uPat<3.5?.180:.190;
        o = mix(o, uB*s, smoothstep(g, g+.0012, sa));
        o = mix(o, uC*s, 1.-smoothstep(.0018, .0026, abs(sa-g-.0015)));
      }
      return o;
    }
  `,

  Jeans: /* glsl */ `
    vec3 dyed(vec3 c, vec3 p) {
      float l = dot(c, vec3(.2126, .7152, .0722)), s = clamp(.66+2.3*l, .62, 1.06), ax = abs(p.x);
      vec3 o = uA*s;
      if (uPat<1.5) {
        float t = atan(ax-.0415, p.z+.012), a = abs(fract(t*3.2)-.5)/3.2*.032;
        o = mix(o, uB*s, .8*(1.-smoothstep(.0006, .0013, a)));
        o = mix(o, uC*s, 1.-smoothstep(.139, .1396, p.y));
        o = mix(o, uA*s, (1.-smoothstep(.0028, .0036, abs(p.y-.128)))+(1.-smoothstep(.0028, .0036, abs(p.y-.117))));
      } else if (uPat<2.5) {
        o = mix(o, uB*s, 1.-smoothstep(.1115, .1125, p.y));
        o = mix(o, uC*s, 1.-smoothstep(.0032, .0040, abs(p.y-.1120)));
      } else if (uPat<3.5) {
        o = c;
        float d = length(vec2((ax-.0412)/.0215, (p.y-.1770)/.0265));
        o = mix(o, uA*(.7+1.6*l), smoothstep(.004, .012, p.z)*(1.-smoothstep(.97, 1.03, d)));
        o = mix(o, uC, smoothstep(.004, .012, p.z)*(1.-smoothstep(.02, .05, abs(d-.80))));
        o = mix(o, uB*s, 1.-smoothstep(.0705, .0715, p.y));
      } else {
        o = mix(o, uB*s, smoothstep(.0655, .0665, ax)*step(.0, 1.));
        o = mix(o, uC*s, (1.-smoothstep(.0030, .0038, abs(p.y-.1050)))*step(4.5, uPat));
      }
      return o;
    }
  `,

  Trainers: /* glsl */ `
    vec3 dyed(vec3 c, vec3 p) {
      float l = dot(c, vec3(.2126, .7152, .0722)), b = smoothstep(.008, .020, c.b-c.r);
      vec3 a = uA*clamp(l/.80, .3, 1.08);
      return mix(a, uB*clamp(.5+l/.03*.4, .6, 1.3), b);
    }
  `,
};
