import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';

/**
 * Studio lighting built from local light cards, so nothing is fetched from a third party.
 * The whole rig follows the camera: every side of the body is lit as well as the front.
 */
export function StudioLight() {
  const rig = useRef(null);
  const scene = useThree((s) => s.scene);
  useFrame(({ camera }) => {
    rig.current.quaternion.copy(camera.quaternion);
    scene.environmentRotation.setFromQuaternion(camera.quaternion);
  });
  return (
    <>
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#0b1220']} />
        <Lightformer form="rect" intensity={2.6} color="#fff4e6" position={[-3, 4, 4]} scale={[4, 5, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.9} color="#dce9ff" position={[4, 1, 3]} scale={[3, 5, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#7cc4f5" position={[3, 3, -5]} scale={[5, 4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.2} color="#8f9cf5" position={[-5, 1, -3]} scale={[3, 5, 1]} target={[0, 0, 0]} />
      </Environment>
      <group ref={rig}>
        <directionalLight position={[-2.2, 3.2, 3.4]} intensity={2.1} color="#fff1e0" />
        <directionalLight position={[2.6, 1.2, 2]} intensity={0.45} color="#cfe0ff" />
        <directionalLight position={[1.2, 2.4, -3]} intensity={1.1} color="#8ecbff" />
      </group>
    </>
  );
}
