// The northern lights of the store pictures as a small WebGL shader. Their lower hem is drawn by the voice: the newest
// loudness enters in the middle and runs outwards. Without a network the sky darkens and the stars come out.
const LEVELS = 64;
const FRAGMENT = `precision highp float;
uniform vec2 size; uniform float time, offline, hem, gain; uniform float level[${LEVELS}];
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float voice(float x){float p=clamp(abs(x)*1.15,0.,1.)*${LEVELS - 2}.;float f=fract(p);int i=int(p);float a=0.,b=0.;
  for(int k=0;k<${LEVELS};k++){if(k==i)a=level[k];if(k==i+1)b=level[k];}return mix(a,b,f);}
vec3 curtain(vec2 p,float y0,float seed,float reach,vec3 hot,vec3 high){
  float x=p.x+seed;
  float line=y0+.05*sin(x*1.7+time*.10+seed)+.028*sin(x*3.9-time*.14)+.012*sin(x*9.+time*.2);
  float v=voice(p.x);
  line-=v*.16*(.6+.4*sin(x*23.+time*2.));
  float d=p.y-line;                                   // above the hem: positive
  float sway=x+.03*sin(d*5.+time*.3+seed);
  float rays=.35+.65*n1(sway*13.+time*.07);
  rays*=.45+.55*n1(sway*41.-time*.16);
  rays*=.7+.3*n1(sway*120.+time*.1);
  rays*=.45+.75*n1(sway*2.1-time*.05+seed);           // whole stretches of the curtain brighten and fade
  float tall=reach*(.55+.75*n1(sway*5.+time*.06))*(1.+v*.8);
  float up=smoothstep(-.004,.012,d);
  float body=up*exp(-max(d,0.)/tall);
  float edge=up*exp(-max(d,0.)/.045);
  float spill=(1.-up)*exp(d*9.)*.10;
  vec3 c=mix(hot,high,smoothstep(0.,.36,d/ (tall*1.2)));
  return c*(body*rays*1.25+spill)+(hot+vec3(.10,.13,.14))*edge*(.4+.75*rays)*(1.+v*1.4);
}
void main(){
  vec2 uv=gl_FragCoord.xy/size; float ratio=size.x/size.y;
  vec2 p=vec2((uv.x-.5)*max(ratio,.8),uv.y);
  vec3 sky=mix(vec3(.052,.030,.020),vec3(.020,.011,.014),smoothstep(0.,.9,uv.y));
  sky=mix(sky,vec3(.010,.008,.020),offline);
  vec3 hot=mix(vec3(1.,.56,.25),vec3(.95,.46,.42),offline);
  vec3 high=mix(vec3(.50,.155,.30),vec3(.30,.13,.58),offline);
  vec3 c=curtain(p,hem,0.,.42,hot,high)*1.15;
  c+=curtain(p,hem-.21,4.7,.17,hot*vec3(.95,.8,.8),high)*.42;
  c*=gain;
  vec2 g=gl_FragCoord.xy/(size.y/190.); vec2 cell=floor(g); float s=h2(cell);
  float star=step(mix(.9965,.982,offline),s);
  vec2 q=fract(g)-.5-.3*(vec2(h2(cell+3.),h2(cell+7.))-.5);
  star*=smoothstep(.32,.0,length(q))*(.35+.65*h2(cell+1.))*(.75+.25*sin(time*1.3+s*400.));
  star*=smoothstep(hem-.15,hem+.2,uv.y)*(1.-.6*clamp(c.r,0.,1.));
  vec3 o=sky+c+star*vec3(1.,.95,.9)*mix(.7,1.1,offline);
  o=1.-exp(-o*1.7);
  o+=(h2(gl_FragCoord.xy)-.5)/200.;                    // hides the steps between dark tones
  gl_FragColor=vec4(o,1.);
}`;

const still = matchMedia("(prefers-reduced-motion: reduce)");

export class Aurora {
  level = 0;
  offline = false;
  /** Where the hem hangs (0 bottom, 1 top) and how bright it is. */
  hem = 0.4;
  gain = 1;

  private gl: WebGLRenderingContext | null;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private levels = new Float32Array(LEVELS);
  private soft = new Float32Array(LEVELS);
  private smooth = 0;
  private dark = 0;
  private hemNow = -1;
  private gainNow = 1;
  private time = 40;
  private last = 0;
  private drawn = 0;
  private frame = 0;

  // Without a proper graphics chip the lights would slow the whole page down. After a second of stutter they get
  // coarser, after another one they end and the still picture stays. "?lights" keeps them on, for taking pictures.
  busy = false;
  private coarse = 1;
  private slow = 0;
  private keep = new URLSearchParams(location.search).has("lights");

  private spare(gap: number) {
    // one long stop, as when the browser asks for the microphone, is not stutter: frames count, not time
    this.slow = this.busy || gap < 85 ? 0 : this.slow + 1;
    if (this.slow < 12 || this.keep) return;
    this.slow = 0;
    if (this.coarse === 1) {
      this.coarse = 0.4;
      this.fit();
    } else {
      this.gl = null;
      this.canvas.classList.remove("on");
    }
  }

  constructor(private canvas: HTMLCanvasElement) {
    this.gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    const gl = this.gl;
    if (!gl) return;
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      this.gl = null; // the still picture behind the canvas stays
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
    for (const n of ["size", "time", "offline", "hem", "gain", "level"]) this.at[n] = gl.getUniformLocation(program, n);
    new ResizeObserver(() => this.fit()).observe(canvas);
    document.addEventListener("visibilitychange", () => this.wake());
    canvas.addEventListener("webglcontextlost", () => {
      this.gl = null;
      canvas.classList.remove("on");
    });
    canvas.classList.add("on");
  }

  /** Draws the next frames; call after changing anything while motion is reduced. */
  wake() {
    if (this.frame || !this.gl || document.hidden) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  private fit() {
    // curtains are soft: a moderate resolution looks the same and spares phones
    const k = this.coarse * Math.min(1, 1100 / Math.max(this.canvas.clientWidth, this.canvas.clientHeight));
    this.canvas.width = Math.round(this.canvas.clientWidth * k);
    this.canvas.height = Math.round(this.canvas.clientHeight * k);
    this.drawn = 0;
    this.wake();
  }

  private tick(now: number) {
    this.frame = 0;
    const gl = this.gl;
    if (!gl) return;
    const calm = still.matches;
    if (!calm && this.drawn) this.spare(now - this.last);
    if (!this.gl) return;
    if (now - this.drawn > 30) {
      const dt = this.drawn ? Math.min(0.1, (now - this.last) / 1000) : 0.033;
      this.last = this.drawn = now;
      const ease = calm ? 1 : 1 - Math.exp(-dt * 2.2);
      if (!calm) this.time += dt;
      if (this.hemNow < 0) this.hemNow = this.hem;
      this.hemNow += (this.hem - this.hemNow) * ease;
      this.gainNow += (this.gain - this.gainNow) * ease;
      this.dark += ((this.offline ? 1 : 0) - this.dark) * ease;
      this.smooth += ((calm ? 0 : this.level) - this.smooth) * 0.45;
      this.levels.copyWithin(1, 0);
      this.levels[0] = this.smooth;
      // rounded hills instead of jagged peaks
      for (let i = 0; i < LEVELS; i++) {
        let sum = 0;
        let parts = 0;
        for (let k = -3; k <= 3; k++) {
          const w = 4 - Math.abs(k);
          sum += w * this.levels[Math.max(0, Math.min(LEVELS - 1, i + k))];
          parts += w;
        }
        this.soft[i] = sum / parts;
      }
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.uniform2f(this.at.size, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.at.time, this.time);
      gl.uniform1f(this.at.offline, this.dark);
      gl.uniform1f(this.at.hem, this.hemNow);
      gl.uniform1f(this.at.gain, this.gainNow);
      gl.uniform1fv(this.at.level, this.soft);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!calm && !document.hidden) this.frame = requestAnimationFrame((t) => this.tick(t));
  }
}
