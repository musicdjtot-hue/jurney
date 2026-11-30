import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const CinematicFxShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBoost: { value: 0.0 },
    uSpeed: { value: 0.0 },
    uNight: { value: 0.5 },
    uLightning: { value: 0.0 },
    uSpace: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBoost;
    uniform float uSpeed;
    uniform float uNight;
    uniform float uLightning;
    uniform float uSpace;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      float edgeMask = smoothstep(0.18, 0.72, dist);

      float chroma = (uBoost * 0.0042 + uSpeed * 0.0014) * edgeMask;
      vec3 col;
      if (chroma > 0.00025) {
        vec2 dir = centered / max(dist, 0.0001) * chroma;
        col.r = texture2D(tDiffuse, vUv + dir).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, vUv - dir).b;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Subtle atmospheric / speed vignette in linear space
      float vigStrength = 0.14 + uNight * 0.08 + uBoost * 0.14 + uSpeed * 0.06 - uSpace * 0.05;
      float vig = 1.0 - smoothstep(0.38, 0.88, dist) * clamp(vigStrength, 0.08, 0.42);
      col *= vig;

      // Subtle lightning exposure boost
      col *= 1.0 + uLightning * 0.16;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class PostProcessingPipeline {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private fxPass: ShaderPass | null = null;
  private outputPass: OutputPass | null = null;
  private enabled = false;
  private width = 1280;
  private height = 720;
  private pixelRatio = 1;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    pixelRatio: number,
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.width = Math.max(64, width);
    this.height = Math.max(64, height);
    this.pixelRatio = pixelRatio;
  }

  private ensureComposer(): void {
    if (this.composer) return;
    const rt = new THREE.WebGLRenderTarget(
      Math.max(64, Math.floor(this.width * this.pixelRatio)),
      Math.max(64, Math.floor(this.height * this.pixelRatio)),
      { type: THREE.HalfFloatType },
    );
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(this.width, this.height);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(64, Math.floor(this.width * 0.5)), Math.max(64, Math.floor(this.height * 0.5))),
      0.18,
      0.35,
      1.28,
    );
    this.fxPass = new ShaderPass(CinematicFxShader);
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.fxPass);
    this.composer.addPass(this.outputPass);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.ensureComposer();
    }
  }

  public isEnabled(): boolean {
    return this.enabled && this.composer !== null;
  }

  public setSize(width: number, height: number, pixelRatio: number): void {
    this.width = Math.max(64, width);
    this.height = Math.max(64, height);
    this.pixelRatio = pixelRatio;
    if (this.composer) {
      this.composer.setPixelRatio(pixelRatio);
      this.composer.setSize(this.width, this.height);
    }
  }

  public setBloomStrength(strength: number): void {
    if (this.bloomPass) {
      this.bloomPass.strength = strength;
    }
  }

  public update(
    speedRatio: number,
    boostRatio: number,
    nightFactor: number,
    lightning: number,
    spaceFactor: number,
  ): void {
    if (!this.enabled || !this.fxPass || !this.bloomPass) return;
    const u = this.fxPass.uniforms;
    u.uSpeed.value = THREE.MathUtils.clamp(speedRatio, 0, 1);
    u.uBoost.value = THREE.MathUtils.clamp(boostRatio, 0, 1);
    u.uNight.value = THREE.MathUtils.clamp(nightFactor, 0, 1);
    u.uLightning.value = THREE.MathUtils.clamp(lightning, 0, 1);
    u.uSpace.value = THREE.MathUtils.clamp(spaceFactor, 0, 1);

    this.bloomPass.strength = 0.16 + nightFactor * 0.1 + boostRatio * 0.08 + spaceFactor * 0.08;
  }

  public render(): void {
    if (this.enabled && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    if (this.bloomPass) {
      this.bloomPass.dispose();
    }
    if (this.outputPass) {
      this.outputPass.dispose();
    }
    if (this.fxPass) {
      this.fxPass.dispose();
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
  }
}
