import { createElement, useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import { Canvas, useFrame, useThree } from "@react-three/fiber/native";
import {
  Color,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Group,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { SKIN } from "@/components/timer/TomatoSvg";
import type { TimerKind } from "@/lib/focus";

/*
 * The 3D kitchen-timer tomato (assets/models/tomato.glb, made by
 * scripts/build-tomato.mjs). Loaded only when it is on screen, draws at most 30
 * times a second while the timer runs, and not at all once it has come to rest.
 */

const FRAME_MS = 1000 / 30;
const LONGEST_STEP = 0.1;

type Model = {
  root: Group;
  body: Object3D;
  band: Object3D;
  skin: MeshStandardMaterial;
  pointer: MeshBasicMaterial;
};

async function loadModel(): Promise<Model> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro assets are required, not imported
  const asset = await Asset.fromModule(require("@/assets/models/tomato.glb")).downloadAsync();
  if (!asset.localUri) throw new Error("Tomato model has no local file");
  const data = await new File(asset.localUri).arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(data, "");

  const skin = new MeshStandardMaterial({ roughness: 0.38, metalness: 0 });
  const pointer = new MeshBasicMaterial();
  const materials = {
    skin,
    pointer,
    band: new MeshStandardMaterial({ color: "#FFF6E8", roughness: 0.6 }),
    marks: new MeshBasicMaterial({ color: "#2B2B2B" }),
    calyx: new MeshStandardMaterial({ color: "#3E7A2A", roughness: 0.65, side: DoubleSide }),
    stem: new MeshStandardMaterial({ color: "#2F5A1B", roughness: 0.7 }),
    shadow: new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false }),
  };
  scene.traverse((o) => {
    if (o instanceof Mesh && o.name in materials) o.material = materials[o.name as keyof typeof materials];
  });
  const key = new DirectionalLight("#FFFFFF", 2.1);
  key.position.set(-3, 4, 5);
  const rim = new DirectionalLight("#FFFFFF", 0.5);
  rim.position.set(4, 1, -5);
  scene.add(new HemisphereLight("#FFFFFF", "#C9A58C", 1.5), key, rim);
  const part = (name: string) => {
    const found = scene.getObjectByName(name);
    if (!found) throw new Error(`Tomato model has no ${name}`);
    return found;
  };
  return { root: scene, body: part("tomato"), band: part("band"), skin, pointer };
}

type Props = {
  kind: TimerKind;
  /** Minutes at the pointer. */
  minutes: number;
  running: boolean;
  dark: boolean;
  size: number;
  /** The first frame is on screen. */
  onReady: () => void;
  /** The model or GL failed: show the drawn tomato instead. */
  onFail: () => void;
};

export default function Tomato3D(props: Props) {
  const { size, onFail } = props;
  const [model, setModel] = useState<Model | null>(null);
  useEffect(() => {
    let live = true;
    loadModel().then(
      (m) => live && setModel(m),
      () => live && onFail(),
    );
    return () => {
      live = false;
    };
  }, [onFail]);
  return (
    // Touches belong to the drag on the face, not to the canvas.
    <View pointerEvents="none" style={{ width: size, height: size }}>
      {model ? (
        <Canvas
          flat
          frameloop="demand"
          events={undefined}
          camera={{ fov: 24, position: [0, 2.26, 6.2], near: 1, far: 20 }}
          onCreated={({ camera, gl }) => {
            camera.lookAt(0, 0.04, 0);
            // Reading shader logs back is slow on phones and only prints driver warnings.
            gl.debug.checkShaderErrors = false;
          }}
        >
          <Scene {...props} model={model} />
        </Canvas>
      ) : null}
    </View>
  );
}

function Scene({ model, kind, minutes, running, dark, onReady }: Props & { model: Model }) {
  const invalidate = useThree((s) => s.invalidate);
  const angle = -(minutes * Math.PI) / 30;
  const shown = useRef({ angle, started: false, moving: true, ready: false });

  // A new time, mode or theme always gets at least one frame.
  useEffect(() => {
    shown.current.moving = true;
    invalidate();
  }, [angle, kind, dark, running, invalidate]);

  // 30 frames a second while something moves; nothing in the background.
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const go = () => {
      clearInterval(timer);
      timer = setInterval(() => {
        if (running || shown.current.moving) invalidate();
      }, FRAME_MS);
    };
    if (AppState.currentState !== "background") go();
    const sub = AppState.addEventListener("change", (s) => (s === "active" ? go() : clearInterval(timer)));
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [running, invalidate]);

  useFrame(({ clock }, delta) => {
    const s = shown.current;
    s.moving = advance(model, s, { angle, kind, running, dark }, clock.elapsedTime, Math.min(delta, LONGEST_STEP));
    if (!s.ready) {
      s.ready = true;
      // This runs just before the first draw; the next tick has it on screen.
      setTimeout(onReady, 60);
    }
  });

  return createElement("primitive", { object: model.root });
}

/** Moves everything one step towards where it should be. True while there is more to do. */
function advance(
  model: Model,
  s: { angle: number; started: boolean },
  to: { angle: number; kind: TimerKind; running: boolean; dark: boolean },
  t: number,
  dt: number,
): boolean {
  const { body, skin } = model;
  const target = new Color(SKIN[to.kind][1]);
  if (!s.started) {
    s.started = true;
    skin.color.copy(target);
  }
  // The band spins to a new total, the skin fades to its new colour in about 300 ms.
  s.angle += (to.angle - s.angle) * (1 - Math.exp(-9 * dt));
  model.band.rotation.y = s.angle;
  skin.color.lerp(target, 1 - Math.exp(-12 * dt));
  model.pointer.color.set(to.dark ? "#FFFFFF" : "#333333");
  // A slight sway while running; upright at rest.
  const sway = to.running ? 1 : 0;
  const ease = 1 - Math.exp(-5 * dt);
  body.rotation.z += (sway * 0.022 * Math.sin(t * 1.6) - body.rotation.z) * ease;
  body.rotation.x += (sway * 0.014 * Math.sin(t * 1.1) - body.rotation.x) * ease;

  const off = Math.abs(skin.color.r - target.r) + Math.abs(skin.color.g - target.g) + Math.abs(skin.color.b - target.b);
  return Math.abs(to.angle - s.angle) > 0.0005 || off > 0.004 || Math.abs(body.rotation.z) + Math.abs(body.rotation.x) > 0.0005;
}
