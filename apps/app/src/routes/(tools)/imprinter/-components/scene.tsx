import { Decal, Environment, OrbitControls, PerspectiveCamera, useGLTF, useTexture } from "@react-three/drei";
import { Canvas, createPortal, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import type { ComponentRef, DragEvent, ErrorInfo, ReactNode } from "react";
import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import * as THREE from "three";

import { getAssetUrl } from "#/lib/server/asset";

import type { AppliedDesign, PrintAreaConfig } from "../-types";
import { getFramingDistance } from "../-utils/camera";
import { findPlacement } from "../-utils/placement";
import { getCoverUrl } from "../-utils/print";
import { type Capture, useImprinter } from "./hooks/use-imprinter";

const MODEL_NAME = "imprinter-model";
/** How far, in pixels, the pointer may move between pressing and releasing for it to still be a click. */
const CLICK_TOLERANCE = 4;

/** Prints are children of the mesh they are on, so looking for the product's surface has to skip them. */
const isPrint = (object: THREE.Object3D) => object.userData.isPrint === true;

/** A mesh's own box, without the prints on it. */
function getMeshBox(mesh: THREE.Mesh) {
  mesh.updateWorldMatrix(true, false);
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  return new THREE.Box3().copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
}

function calculateDecalTransform(
  targetMesh: THREE.Mesh,
  rayDir: [number, number, number],
  offsetPosition: THREE.Vector3,
): { position: THREE.Vector3; orientation: THREE.Euler } {
  const raycaster = new THREE.Raycaster();

  const box = getMeshBox(targetMesh);
  const meshCenter = box.getCenter(new THREE.Vector3());
  const meshSize = box.getSize(new THREE.Vector3());
  const maxDimension = Math.max(meshSize.x, meshSize.y, meshSize.z);

  // Use provided ray direction
  const rayDirection = new THREE.Vector3(rayDir[0], rayDir[1], rayDir[2]).normalize();

  const rayOrigin = meshCenter
    .clone()
    .add(rayDirection.clone().multiplyScalar(maxDimension * 2))
    .add(offsetPosition);

  raycaster.set(rayOrigin, rayDirection.clone().negate());

  const intersects = raycaster.intersectObjects(getMeshParts(targetMesh), false);

  if (intersects.length > 0) {
    const intersection = intersects[0];

    // Position/Rotation relative to the mesh (Local Space)
    const hitPointLocal = intersection.point.clone();
    intersection.object.worldToLocal(hitPointLocal);

    const normalLocal = intersection.face!.normal.clone();

    const lookAtMatrix = new THREE.Matrix4();
    const up = new THREE.Vector3(0, 1, 0);

    const target = hitPointLocal.clone().add(normalLocal);

    lookAtMatrix.lookAt(hitPointLocal, target, up);
    const orientation = new THREE.Euler().setFromRotationMatrix(lookAtMatrix);

    return { position: hitPointLocal, orientation };
  }

  // Fallback
  const fallbackPos = layerZOnBox(targetMesh, 0.05);

  return {
    position: fallbackPos,
    orientation: new THREE.Euler(0, 0, 0),
  };
}

function layerZOnBox(mesh: THREE.Mesh, offset: number) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const bbox = mesh.geometry.boundingBox || new THREE.Box3();
  const center = bbox.getCenter(new THREE.Vector3());
  return new THREE.Vector3(center.x, center.y, bbox.max.z + offset);
}

// Error boundary for Three.js components that may fail to load textures/models
class AssetErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Asset loading error:", error, info);
  }

  render() {
    if (this.state.hasError) return this.props.fallback ?? null;
    return this.props.children;
  }
}

function DesignDecal({
  design,
  targetMesh,
  printAreaConfig,
  maxAnisotropy,
  order,
}: {
  design: AppliedDesign;
  targetMesh: THREE.Mesh;
  printAreaConfig: PrintAreaConfig | undefined;
  maxAnisotropy: number;
  /** Prints on one surface overlap, so later layers must be drawn after earlier ones. */
  order: number;
}) {
  const textureUrl = getCoverUrl(design);
  if (!textureUrl) return null;

  return (
    <AssetErrorBoundary>
      <Suspense fallback={null}>
        <DecalMesh
          design={design}
          maxAnisotropy={maxAnisotropy}
          order={order}
          printAreaConfig={printAreaConfig}
          targetMesh={targetMesh}
          url={textureUrl}
        />
      </Suspense>
    </AssetErrorBoundary>
  );
}

function DecalMesh({
  design,
  url,
  targetMesh,
  printAreaConfig,
  maxAnisotropy,
  order,
}: {
  design: AppliedDesign;
  url: string;
  targetMesh: THREE.Mesh;
  printAreaConfig: PrintAreaConfig | undefined;
  maxAnisotropy: number;
  /** Prints on one surface overlap, so later layers must be drawn after earlier ones. */
  order: number;
}) {
  const texture = useTexture(url);
  const decalTexture = useMemo(() => {
    const next = texture.clone();
    next.wrapS = THREE.RepeatWrapping;
    next.repeat.set(-1, 1);
    next.offset.set(1, 0);
    next.anisotropy = maxAnisotropy;
    next.needsUpdate = true;
    return next;
  }, [texture, maxAnisotropy]);

  useEffect(() => {
    return () => {
      decalTexture.dispose();
    };
  }, [decalTexture]);

  // Get ray direction from config or use default based on area ID
  const rayDirection = useMemo<[number, number, number]>(() => {
    if (printAreaConfig?.rayDirection) {
      return printAreaConfig.rayDirection;
    }
    // Fallback based on print area ID
    switch (design.printArea) {
      case "back":
        return [0, 0, -1];
      case "left-sleeve":
        return [-1, 0, 0];
      case "right-sleeve":
        return [1, 0, 0];
      case "front":
      default:
        return [0, 0, 1];
    }
  }, [printAreaConfig, design.printArea]);

  // Configuration
  const { position, orientation } = useMemo(() => {
    const offset = new THREE.Vector3(
      design.transform.position[0],
      design.transform.position[1],
      design.transform.position[2],
    );
    return calculateDecalTransform(targetMesh, rayDirection, offset);
  }, [targetMesh, rayDirection, design.transform.position]);

  // Apply rotation offset
  const finalOrientation = useMemo(() => {
    const euler = orientation.clone();
    euler.x += design.transform.rotation[0];
    euler.y += design.transform.rotation[1];
    euler.z += design.transform.rotation[2];
    return euler;
  }, [orientation, design.transform.rotation]);

  // Scale
  const scale = useMemo<[number, number, number]>(() => {
    const size = design.transform.scale[0] * 0.5;
    // Decals are sized in the mesh's own units, which are centimeters in some models
    const mesh = targetMesh.getWorldScale(new THREE.Vector3());
    return [size / mesh.x, size / mesh.y, 0.5 / mesh.z];
  }, [design.transform.scale, targetMesh]);

  return (
    <Decal
      position={position}
      renderOrder={order}
      rotation={finalOrientation}
      scale={scale}
      userData={{ isPrint: true }}
    >
      <meshStandardMaterial
        depthTest={true}
        depthWrite={false}
        map={decalTexture}
        opacity={design.opacity}
        polygonOffset
        polygonOffsetFactor={-4}
        transparent
      />
    </Decal>
  );
}

/** Exporters split a large mesh into siblings with one name, which the loader then numbers. Returns all of them. */
function getMeshParts(mesh: THREE.Mesh): THREE.Mesh[] {
  const name: unknown = mesh.userData.name;
  const parts = mesh.parent?.children.filter(
    (child): child is THREE.Mesh =>
      child instanceof THREE.Mesh && child.userData.name === name && child.matrix.equals(mesh.matrix),
  );
  return name && parts ? parts : [mesh];
}

type MeshMap = {
  body: THREE.Mesh | null;
  leftSleeve: THREE.Mesh | null;
  rightSleeve: THREE.Mesh | null;
};

// Dynamic model loader component
function DynamicModel({ url, color, onLoad }: { url: string; color: string; onLoad: () => void }) {
  const { scene } = useGLTF(url);
  const modelRef = useRef<THREE.Group>(null);

  useEffect(() => {
    if (!scene) return;

    // Clone the scene to avoid modifying the cached version
    const clonedScene = scene.clone();

    // Apply color to all meshes
    clonedScene.traverse((child: THREE.Object3D) => {
      if (child instanceof THREE.Mesh && child.material) {
        const material = child.material as THREE.MeshStandardMaterial;
        // Clone material to avoid affecting other instances
        child.material = material.clone();
        (child.material as THREE.MeshStandardMaterial).color = new THREE.Color(color);
      }
    });

    if (modelRef.current) {
      // Clear existing children
      while (modelRef.current.children.length > 0) {
        modelRef.current.remove(modelRef.current.children[0]);
      }
      // Add cloned scene
      modelRef.current.add(clonedScene);
      onLoad();
    }
  }, [scene, color, onLoad]);

  return <group ref={modelRef} />;
}

function LoadingModel() {
  return (
    <mesh>
      <boxGeometry args={[1, 1.5, 0.5]} />
      <meshStandardMaterial color="#666666" wireframe />
    </mesh>
  );
}

function CanvasModel() {
  const {
    productColor,
    appliedDesigns,
    selectedProduct,
    availablePrintAreas,
    moveDesignTo,
    placementMode,
    selectedDesignId,
    setActivePrintArea,
  } = useImprinter();
  const { gl } = useThree();
  const modelRef = useRef<THREE.Group>(null);
  const [meshes, setMeshes] = useState<MeshMap>({ body: null, leftSleeve: null, rightSleeve: null });
  const maxAnisotropy = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  const visibleDesigns = useMemo(() => appliedDesigns.filter((design) => design.visible), [appliedDesigns]);
  const printAreaConfigMap = useMemo(
    () => new Map(availablePrintAreas.map((config) => [config.id, config])),
    [availablePrintAreas],
  );

  const modelUrl = selectedProduct?.product.modelId ? getAssetUrl(selectedProduct.product.modelId) : null;

  // Find and categorize meshes by position and material
  const handleLoad = useCallback(() => {
    if (!modelRef.current) return;

    modelRef.current.position.set(0, 0, 0);
    modelRef.current.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(modelRef.current);
    const center = box.getCenter(new THREE.Vector3());
    modelRef.current.position.sub(center);
    modelRef.current.updateMatrixWorld(true);

    let bodyMesh: THREE.Mesh | null = null;
    let leftSleeveMesh: THREE.Mesh | null = null;
    let rightSleeveMesh: THREE.Mesh | null = null;
    let maxBodyDimension = 0;

    modelRef.current.traverse((child: THREE.Object3D) => {
      if (child instanceof THREE.Mesh) {
        if (child.material) {
          const material = child.material as THREE.MeshStandardMaterial;
          material.color = new THREE.Color(productColor);

          // Categorize mesh by material name or position
          const materialName = material.name?.toLowerCase() || "";
          child.geometry.computeBoundingBox();
          const bbox = child.geometry.boundingBox;

          if (bbox) {
            const meshCenter = bbox.getCenter(new THREE.Vector3());
            child.localToWorld(meshCenter);
            const size = new THREE.Vector3();
            bbox.getSize(size);
            const dimension = size.length();

            // Check if it's a sleeve based on material name or position
            if (materialName.includes("sleeve")) {
              if (meshCenter.x < -0.1 && !leftSleeveMesh) {
                leftSleeveMesh = child;
              } else if (meshCenter.x > 0.1 && !rightSleeveMesh) {
                rightSleeveMesh = child;
              }
            } else if (dimension > maxBodyDimension) {
              maxBodyDimension = dimension;
              bodyMesh = child;
            }
          }
        }
      }
    });

    // Fallback: if no specific meshes found, use the largest as body
    if (!bodyMesh) {
      modelRef.current.traverse((child: THREE.Object3D) => {
        if (!bodyMesh && child instanceof THREE.Mesh) {
          bodyMesh = child;
        }
      });
    }

    setMeshes({
      body: bodyMesh,
      leftSleeve: leftSleeveMesh,
      rightSleeve: rightSleeveMesh,
    });
  }, [productColor]);

  useFrame(() => {
    if (modelRef.current) {
      modelRef.current.updateMatrixWorld(true);
    }
  });

  // Helper function to get the appropriate mesh for a print area
  const getMeshForPrintArea = useCallback(
    (printArea: string): THREE.Mesh | null => {
      const config = printAreaConfigMap.get(printArea);
      const model = modelRef.current;
      const named = config?.meshName && model?.getObjectByName(config.meshName);
      if (named instanceof THREE.Mesh) return named;

      // A name can belong to a group of meshes, and loaders rename some of them, so look for the surface that faces the
      // print area: within the group, or anywhere on the product
      const target = named || model;
      if (config?.rayDirection && target && meshes.body) {
        const box = new THREE.Box3().setFromObject(target);
        const direction = new THREE.Vector3(...config.rayDirection).normalize();
        const origin = box
          .getCenter(new THREE.Vector3())
          .addScaledVector(direction, box.getSize(new THREE.Vector3()).length());
        const hit = new THREE.Raycaster(origin, direction.negate())
          .intersectObject(target, true)
          .find(({ object }) => !isPrint(object));
        if (hit?.object instanceof THREE.Mesh) return hit.object;
      }

      if (printArea === "left-sleeve") return meshes.leftSleeve ?? meshes.body;
      if (printArea === "right-sleeve") return meshes.rightSleeve ?? meshes.body;
      return meshes.body;
    },
    [meshes, printAreaConfigMap],
  );

  // Group designs by their target mesh
  const designsByMesh = useMemo(() => {
    const grouped = new Map<THREE.Mesh, AppliedDesign[]>();

    visibleDesigns.forEach((design) => {
      if (!design.designData.coverId) return;

      const targetMesh = getMeshForPrintArea(design.printArea);
      if (targetMesh && targetMesh.parent) {
        const existing = grouped.get(targetMesh) || [];
        grouped.set(targetMesh, [...existing, design]);
      }
    });

    return grouped;
  }, [visibleDesigns, getMeshForPrintArea]);

  /** In free placement, a click moves the selected layer to that point of the product. */
  function handleClick(event: ThreeEvent<MouseEvent>) {
    if (placementMode !== "free" || event.delta > CLICK_TOLERANCE) return;
    event.stopPropagation();

    const design = appliedDesigns.find(({ id }) => id === selectedDesignId);
    if (!design) return toast.info("Select a layer first, then click where it should go.");
    if (design.locked) return toast.info("This layer is locked. Unlock it to move it.");

    const hit = event.intersections.find(({ object }) => !isPrint(object));
    if (!hit?.face) return;
    const surfaces = availablePrintAreas.flatMap(({ id, rayDirection }) => {
      const mesh = getMeshForPrintArea(id);
      if (!mesh || !getMeshParts(mesh).includes(hit.object as THREE.Mesh)) return [];
      return [{ id, rayDirection, center: getMeshBox(mesh).getCenter(new THREE.Vector3()) }];
    });
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const placement = findPlacement(hit.point, normal, surfaces);
    if (!placement) return toast.info("This part of the product has no print area.");

    moveDesignTo(design.id, placement.printArea, placement.position);
    setActivePrintArea(placement.printArea);
  }

  return (
    <group name={meshes.body ? MODEL_NAME : ""} onClick={handleClick} ref={modelRef}>
      {modelUrl && (
        <Suspense fallback={<LoadingModel />}>
          <DynamicModel color={productColor} onLoad={handleLoad} url={modelUrl} />
        </Suspense>
      )}

      {Array.from(designsByMesh.entries()).map(([mesh, designs]) => {
        // Double-check mesh is still attached to scene
        if (!mesh.parent) return null;

        return getMeshParts(mesh).map((part) => (
          <group key={part.uuid}>
            {createPortal(
              <>
                {designs.map((design) => (
                  <DesignDecal
                    design={design}
                    key={design.id}
                    maxAnisotropy={maxAnisotropy}
                    order={visibleDesigns.indexOf(design) + 1}
                    printAreaConfig={printAreaConfigMap.get(design.printArea)}
                    targetMesh={mesh}
                  />
                ))}
              </>,
              part,
            )}
          </group>
        ));
      })}
    </group>
  );
}

/** Frames the product, which can be any size, when it first shows and when someone resets the camera. */
function CameraControls() {
  const { framing, selectedProduct } = useImprinter();
  const { camera, scene, size } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const needsFramingRef = useRef(true);
  const aspect = size.width / size.height;

  useEffect(() => {
    needsFramingRef.current = true;
  }, [framing, selectedProduct?.product.modelId]);

  useFrame(() => {
    if (!needsFramingRef.current || !(camera instanceof THREE.PerspectiveCamera)) return;
    const model = scene.getObjectByName(MODEL_NAME);
    if (!model) return;
    const box = new THREE.Box3().setFromObject(model);
    if (box.isEmpty()) return;

    needsFramingRef.current = false;
    const dimensions = box.getSize(new THREE.Vector3());
    camera.position.set(0, 0, getFramingDistance(dimensions, camera.fov, aspect));
    controlsRef.current?.target.set(0, 0, 0);
    controlsRef.current?.update();
  });

  return <OrbitControls maxDistance={50} minDistance={0.2} ref={controlsRef} />;
}

/** Lets the rest of the imprinter take pictures of the product. */
function SceneCapture() {
  const { camera, gl, scene } = useThree();
  const { captureRef } = useImprinter();

  useEffect(() => {
    const takePicture = () => {
      gl.render(scene, camera);
      return new Promise<Blob | null>((resolve) => gl.domElement.toBlob(resolve, "image/png"));
    };

    const capture: Capture = async (size) => {
      if (!size) return takePicture();

      const originalSize = gl.getSize(new THREE.Vector2());
      const originalPixelRatio = gl.getPixelRatio();
      try {
        gl.setPixelRatio(1);
        gl.setSize(size.width, size.height, false);
        return await takePicture();
      } finally {
        gl.setPixelRatio(originalPixelRatio);
        gl.setSize(originalSize.x, originalSize.y, false);
      }
    };

    captureRef.current = capture;
    return () => {
      // Another view may have taken over already
      if (captureRef.current === capture) captureRef.current = null;
    };
  }, [camera, captureRef, gl, scene]);

  return null;
}

export function ImprinterScene() {
  const { placeFile } = useImprinter();
  const [isDragging, setIsDragging] = useState(false);

  function handleDrag(event: DragEvent, isOver: boolean) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(isOver);
  }

  function handleDrop(event: DragEvent) {
    handleDrag(event, false);
    for (const file of event.dataTransfer.files) {
      if (file.type.startsWith("image/")) void placeFile(file);
    }
  }

  return (
    <div
      className="relative size-full bg-muted"
      onDragLeave={(event) => handleDrag(event, false)}
      onDragOver={(event) => handleDrag(event, true)}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center rounded-lg border-2 border-dashed border-ring bg-ring/10">
          <p className="text-lg font-medium text-link">Drop the Image to Place It</p>
        </div>
      )}
      <Canvas gl={{ antialias: true, preserveDrawingBuffer: true }} shadows>
        <SceneCapture />
        <PerspectiveCamera fov={50} makeDefault position={[0, 0, 5]} />
        <ambientLight intensity={0.6} />
        <spotLight angle={0.3} castShadow intensity={1} penumbra={1} position={[5, 5, 5]} />
        <spotLight angle={0.3} intensity={0.5} penumbra={1} position={[-5, 5, 5]} />
        <directionalLight intensity={0.3} position={[0, 5, 0]} />
        <Environment preset="studio" />
        <Suspense fallback={null}>
          <CanvasModel />
        </Suspense>
        <CameraControls />
      </Canvas>
    </div>
  );
}
