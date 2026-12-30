import {
  type BufferGeometry,
  type Group,
  InstancedMesh,
  type Material,
  type Mesh,
  Object3D,
} from "three";

export type Triple = readonly [x: number, y: number, z: number];

export interface Disposable {
  dispose(): void;
}

/** The scale of something that is not there. */
export const HIDDEN: Triple = [0, 0, 0];

/** What the parts of the scene are made with. All of it stands on `table`. */
export const createKit = (table: Group, disposables: Disposable[]) => {
  const keep = <T extends Disposable>(item: T) => {
    disposables.push(item);
    return item;
  };
  const add = <T extends Mesh>(mesh: T, solid = true) => {
    mesh.castShadow = solid;
    mesh.receiveShadow = solid;
    mesh.frustumCulled = false;
    table.add(mesh);
    return mesh;
  };
  const crowd = (
    geometry: BufferGeometry,
    material: Material,
    count: number,
    solid = true,
  ) => add(keep(new InstancedMesh(geometry, material, count)), solid);
  return { add, crowd, keep };
};
export type Kit = ReturnType<typeof createKit>;

const place = new Object3D();
/** Puts one of a crowd in its place. */
export const put = (
  mesh: InstancedMesh,
  index: number,
  position: Triple,
  scale: Triple,
  turn: Triple = [0, 0, 0],
) => {
  place.position.set(...position);
  place.scale.set(...scale);
  place.rotation.set(...turn);
  place.updateMatrix();
  mesh.setMatrixAt(index, place.matrix);
  mesh.instanceMatrix.needsUpdate = true;
};
